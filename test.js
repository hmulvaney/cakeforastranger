import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import vm from 'node:vm'
import app from './dist/server/index.js'
const read=f=>fs.readFileSync(f,'utf8')
const db=new DatabaseSync(':memory:')
for(const {tag} of JSON.parse(read('drizzle/meta/_journal.json')).entries)db.exec(read('drizzle/'+tag+'.sql'))
const env={DB:{prepare(sql){let q=db.prepare(sql);return {bind(...args){return {
 run(){return {meta:q.run(...args)}},all(){return {results:q.all(...args)}},first(){return q.get(...args)||null},execute(){return q.columns().length?this.all():this.run()}
}}}},batch(queries){db.exec('BEGIN');try{const out=queries.map(q=>q.execute());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}}}
const origin='https://test.local'
async function call(id,data){
 const r=await app.fetch(new Request(origin+'/bakery',{method:data?'POST':'GET',body:data&&JSON.stringify(data),headers:{origin,'oai-authenticated-user-id':id,'content-type':'application/json'}}),env)
 assert.notEqual(r.status,503,'query failed: '+data?.action)
 return r.json()
}
const share=(id,win,place='')=>call(id,{action:'share',win,place})
const match=async(id,skip='')=>(await call(id,{action:'match',id:skip})).match
const cake={flavor:6,trim:true,msg:'woo!',color:2,items:[[0,120,80]]}
test('three strangers, two consecutive rounds, two locations and private notes',async()=>{
 const win='i did it!'
 assert.ok((await share('a','please email me @example.com')).error)
 assert.ok((await share('a',win,'123 main street')).error)
 assert.ok((await share('a',win,'US-California')).ok)
 assert.equal(await match('a'),null)
 const prompt=await match('b')
 assert.deepEqual(Object.keys(prompt).sort(),['id','origin','win'])
 assert.equal(prompt.origin,'US-California')
 const {id}=prompt
 assert.deepEqual(await match('b'),prompt)
 assert.equal(await match('c'),null)
 const send={action:'send',id,cake:{...cake,color:11,shape:2,icingPos:[115,103]},note:'Great job. Proud of you!',place:'JP',win:'i washed the pan'}
 assert.ok((await call('a',send)).error)
 assert.ok((await call('b',{...send,cake:{...cake,flavor:200}})).error)
 assert.ok((await call('b',{...send,cake:{...cake,color:12}})).error)
 assert.ok((await call('b',{...send,cake:{...cake,shape:4}})).error)
 for(const bad of [-1,5,1.4,null])assert.ok((await call('b',{...send,cake:{...cake,items:[[2,120,80,bad]]}})).error)
 for(const icingPos of [null,[100],[100,1],[90,72.5],[200,94],['88',95],[100,99,99]]){
  assert.ok((await call('b',{...send,cake:{...cake,icingPos}})).error)
 }
 assert.ok((await call('c',send)).error)
 assert.ok((await call('b',{...send,note:'http://example.com'})).error)
 assert.deepEqual(await call('b',send),{ok:true,shared:true})
 assert.ok((await call('b',send)).error)
 assert.deepEqual(await call('c'),{mine:[],gift:false,waiting:true,resume:false})
 const delivered=(await call('a')).mine[0]
 assert.deepEqual(JSON.parse(delivered.cake),send.cake)
 assert.equal(delivered.note,send.note);assert.equal(delivered.sender_place,'JP')
 assert.equal((await call('b')).mine.length,2)
 const other=await match('c')
 assert.equal(other.origin,'JP');assert.equal(other.win,send.win)
 assert.ok((await call('c',{action:'send',id:other.id,cake,place:'GB'})).ok)
 assert.ok((await call('b')).mine.some(m=>m.mine&&m.sender_place==='GB'))
 assert.ok((await call('c',{action:'thank',id})).error)
 assert.ok((await call('a',{action:'thank',id})).ok)
 assert.equal((await call('b')).mine.find(m=>m.id===id).thanked,1)
 assert.ok((await call('a',{action:'report',id})).ok)
 assert.equal((await call('a')).mine.length,0)
 await share('c','i won!')
 const another=await match('b')
 assert.equal(another.win,'i won!')
 assert.ok((await call('b',{action:'send',id:another.id,cake})).ok)
})
test('typed cities reach the right stranger and private locations stay blank',async()=>{
 db.exec('DELETE FROM orders')
 for(const v of ['~123 Main St','~name@example.com','~see.example','~https://a.com','~'+ 'A'.repeat(41),'~','~dm me'])
  assert.ok((await share('city-a','Made it!',v)).error)
 assert.ok((await share('city-a','Made it!','~São Paulo, Brazil')).ok)
 const order=await match('city-b')
 assert.equal(order.origin,'~São Paulo, Brazil')
 assert.ok((await call('city-b',{action:'send',id:order.id,cake,place:'~東京'})).ok)
 assert.equal((await call('city-a')).mine[0].sender_place,'~東京')
 assert.ok((await share('city-a','Another win')).ok)
 assert.equal((await match('city-b')).origin,'')
})
test('empty queue, gift for one other guest only',async()=>{
 assert.equal(await match('a'),null)
 const result=await call('a',{action:'send',cake,place:'US',note:'Have some cake',win:'finished my first 5k'})
 assert.ok(result.shared)
 assert.equal((await call('a')).gift,false)
 assert.ok((await call('a',{action:'claim'})).error)
 assert.equal((await call('b')).gift,true)
 assert.equal((await call('b',{action:'claim'})).gift.note,'Have some cake')
 assert.ok((await call('c',{action:'claim'})).error)
})
test('releasing, reporting, expiring a reservation and rejecting stale submissions',async()=>{
 const first=await match('b')
 await share('c','second')
 const second=await match('b',first.id)
 assert.notEqual(second.id,first.id)
 assert.ok((await call('b',{action:'report',id:second.id})).ok)
 assert.equal((await match('d')).id,first.id)
 db.exec("UPDATE orders SET hold_until=0 WHERE held_by='user:d'")
 assert.equal((await match('e')).id,first.id)
 assert.ok((await call('d',{action:'send',id:first.id,cake,win:'stale'})).error)
 assert.deepEqual((await call('d')).mine,[])
 assert.ok((await call('e',{action:'send',id:first.id,cake})).ok)
})
test('favicon is self-contained and served with the Worker',async()=>{
 const page=await (await app.fetch(new Request(origin),env)).text()
 assert.match(page,/<link rel="icon" type="image\/svg\+xml" href="\/favicon.svg">/)
 const res=await app.fetch(new Request(origin+'/favicon.svg'),{})
 assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/image\/svg\+xml/)
 assert.match(await res.text(),/<svg[^>]*viewBox="0 0 32 32"/)
 assert.match(read('outputs/Cake-Studio.html'),/href="data:image\/svg\+xml,/)
})
test('Worker serves Caveat and any installed OpenAI Sans weights',async()=>{
 const page=await (await app.fetch(new Request(origin),env)).text()
 assert.match(page,/"OpenAI Sans",Arial,sans-serif/)
 for(const weight of ['Regular','Semibold','Bold']){
 const name='OpenAISans-'+weight+'.woff2'
 const res=await app.fetch(new Request(origin+'/fonts/'+name),{})
 if(!fs.existsSync('bakery/fonts/'+name)){assert.equal(res.status,404);assert.ok(!page.includes('/fonts/'+name));continue}
 assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'font/woff2')
 const bytes=new Uint8Array(await res.arrayBuffer());assert.equal(new TextDecoder().decode(bytes.slice(0,4)),'wOF2')
 }
 assert.equal((await app.fetch(new Request(origin+'/fonts/missing.woff2'),{})).status,404)
 const caveat=await app.fetch(new Request(origin+'/fonts/Caveat-Bold.ttf'),{});assert.equal(caveat.status,200);assert.equal(caveat.headers.get('content-type'),'font/ttf');assert.ok((await caveat.arrayBuffer()).byteLength>10000)
 assert.match(await (await app.fetch(new Request(origin+'/fonts/Caveat-OFL.txt'),{})).text(),/SIL OPEN FONT LICENSE/)
 assert.match(read('outputs/Cake-Studio.html'),/data:font\/ttf;base64,/)
})
test('active reservation renews; expired reservation cannot send or report',async()=>{
 db.exec('DELETE FROM orders')
 assert.ok((await share('lease-owner','a tiny win')).ok)
 const {id}=await match('lease-baker')
 db.prepare('UPDATE orders SET hold_until=? WHERE id=?').run(Date.now()+1000,id)
 assert.equal((await call('lease-baker',{action:'renew',id})).renewed,true)
 assert.ok(db.prepare('SELECT hold_until FROM orders WHERE id=?').get(id).hold_until>Date.now()+10*60000)
 db.prepare('UPDATE orders SET hold_until=0 WHERE id=?').run(id)
 assert.equal((await call('lease-baker',{action:'renew',id})).renewed,false)
 assert.ok((await call('lease-baker',{action:'send',id,cake})).error)
 assert.ok((await call('lease-baker',{action:'report',id})).error)
 assert.equal((await match('new-baker')).id,id)
 assert.ok((await call('new-baker',{action:'send',id,cake})).ok)
})
test('guests use an HTTP-only cookie, external submissions blocked',async()=>{
 const guest=await app.fetch(new Request(origin+'/bakery'),env)
 const cookie=guest.headers.get('set-cookie')
 assert.ok(cookie.includes('HttpOnly'))
 const post=host=>app.fetch(new Request(origin+'/bakery',{method:'POST',headers:{origin:host,'content-type':'application/json',cookie:cookie.split(';')[0]},body:JSON.stringify({action:'share',win:'landed!'})}),env)
 assert.equal((await post('https://other.test')).status,403)
 assert.equal((await post(origin)).status,200)
 const inbox=await app.fetch(new Request(origin+'/bakery',{headers:{cookie:cookie.split(';')[0]}}),env)
 assert.equal((await inbox.json()).mine[0].win,'landed!')
})
test('all game controls initialize and work offline',async()=>{
 const page=read('outputs/Cake-Studio.html')
 assert.match(page,/Celebrate a stranger’s win[.]/)
 assert.doesNotMatch(page,/little win/i)
 const code=page.split('<script>')[1].split('</script>')[0]
 const ctx=new Proxy({measureText(s){return {width:s.length*5}},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)}}},{get(t,k){return t[k]??(()=>{})}})
 class El{
 constructor(){this.style={setProperty(){}};this.classList={toggle(){},add(){}};this.dataset={};this.children=[];this.lastChild={}}
 after(){}getContext(){return ctx}setAttribute(){}toDataURL(){}insertBefore(el,b){this.children.splice(this.children.indexOf(b),0,el)}replaceChildren(...c){this.children=c}append(...c){this.children.push(...c)}prepend(){}showModal(){this.open=true}close(){this.open=false}remove(){}focus(){}getBoundingClientRect(){return {left:0,top:0,width:this.width/4,height:this.height/4}}}
 const els=Object.fromEntries([...page.matchAll(/ id="(.*?)"/g)].map(m=>[m[1],new El()]))
 const tabs=[...page.matchAll(/data-tab="(.*?)"/g)].map(([,tab])=>Object.assign(new El(),{dataset:{tab}}))
 assert.deepEqual(tabs.map(t=>t.dataset.tab),['shape','frosting','toppings','icing'])
 const document={getElementById:id=>els[id],body:new El(),createElement:()=>new El(),querySelectorAll:s=>s==='nav button'?tabs:[]}
 Object.assign(els.cake,{width:960,height:800})
 vm.runInNewContext(code+"\n"+`
 assert.equal(d.items.length,0);assert.equal(d.msg,'');assert.equal(d.trim,false);assert.deepEqual(decodeTicket(encodeTicket('hello 🎂',d)).design,d);assert.equal(decodeTicket(encodeTicket('🎉')).win,'🎉');assert.throws(()=>decodeTicket('hello'))
 const picker=locationPicker(true),[,city,browse,options,problem]=picker.children
 city.value='  São  Paulo, Brazil  ';city.oninput();assert.ok(picker.commit())
 assert.equal(placeText(picker.value),'São Paulo, Brazil')
 assert.equal(locationPicker().children[1].value,'')
 assert.equal(locationPicker(true).children[1].value,city.value)
 assert.equal(placeText(decodeTicket(encodeTicket('yay',d,'',picker.value)).origin),'São Paulo, Brazil')
 city.value="Cote d'Ivoire";assert.ok(picker.read());assert.equal(picker.value,'CI')
 assert.equal(place,'')
 city.value='123 Main Street';assert.equal(picker.commit(),false);assert.equal(problem.hidden,false)
 city.value='';city.oninput();options.children[0].onclick()
 assert.ok(picker.commit());assert.equal(picker.value,'')
 assert.equal(tab,'shape')
 assert.equal($('tray').children[0].children.map(b=>b.textContent).join(),shapeNames.join())
 $('tray').children[0].children[0].onclick()
 assert.equal(stack.length,0)
 tabs[2].onclick()
 assert.equal(toppings.length,12)
 assert.equal($('tray').children[0].children.length,12)
 function checkSpacing(shape,items){
  for(const [i,item] of items.entries()){
   assert.ok(shapeInside(shape,item[1],item[2]))
   for(const other of items.slice(0,i))assert.ok(!overlaps(boundsOf(item),boundsOf(other)))
  }
 }
 for(let shape=0;shape<4;shape++){
  for(let i=0;i<12;i++){
   const design={...initial(),shape},pieces=borderPieces(design,i)
   assert.equal(pieces.length,12)
   checkSpacing(shape,pieces)
   for(let to=0;to<4;to++){
    const mapped=reshapeItems({shape,items:pieces},to)
    checkSpacing(to,mapped)
    assert.equal(mapped.length,12)
    assert.equal(borderPieces({shape:to,items:mapped},i).length,0)
    assert.deepEqual(reshapeItems({shape:to,items:mapped},shape),pieces)
   }
   assert.equal(borderPieces({...design,items:pieces},i).length,0)
   const existing=pieces[0]
   assert.equal(borderPieces({...design,items:[existing]},i).length,pieces.length-1)
  }
 }
 addBorder();assert.equal(d.items.length,12)
 for(let from=0;from<4;from++){
  for(let to=0;to<4;to++){
   const fixed=[3,120,89]
   const base={...initial(),shape:from,items:[fixed]}
   const border=borderPieces(base,0)
   const source={...base,items:[fixed,...border]}
   const changed=reshapeItems(source,to)
   assert.deepEqual(changed,[fixed,...borderPieces({...base,shape:to},0)])
   const edited={...source,items:source.items.slice(0,-1)}
   assert.deepEqual(reshapeItems(edited,to),changed.slice(0,-1))
   const swapped={...source,items:source.items.map((v,k)=>k===3?[5,v[1],v[2],3]:v)}
   const mapped=reshapeItems(swapped,to)
   assert.equal(mapped[3][0],5);assert.equal(mapped[3][3],3)
   assert.deepEqual(mapped[3].slice(1,3),changed[3].slice(1,3))
  }
 }
 // A centered row should stay centered, even when the square compresses its spacing.
 const row=[85,103,120,137,155].map(x=>[0,x,101])
 for(const shape of [1,2,3]){
  const moved=reshapeItems({shape:0,items:row},shape)
  assert.equal(moved[2][1],120)
  assert.ok(moved.every(([,x,y],i)=>x+moved[4-i][1]===240&&Math.abs(y-moved[4-i][2])<=1))
  assert.deepEqual(reshapeItems({shape,items:moved},0),row)
 }
 const heart={shape:1,items:reshapeItems({shape:0,items:[[0,119,68]]},1)}
 const back=reshapeItems({...heart,items:[...heart.items,...borderPieces(heart,0)]},0)
 assert.deepEqual(back[0],[0,119,68])
 assert.ok(back.slice(1).every(([,x,y])=>Math.hypot(x-119,y-68)>9))
 const berries=[[0,68,122],[0,98,133],[0,129,137],[0,161,129],[0,179,109]]
 let fruit={shape:0,items:berries}
 for(const target of [2,1,3,2,0]){
  fruit={shape:target,items:reshapeItems(fruit,target)}
  for(const [,x,y] of fruit.items){
   assert.ok(shapeInside(target,x,y))
   const front=cakeEdges[target][x][1]
   assert.ok(y>=front&&y<=front+30)
  }
 }
 assert.deepEqual(fruit.items,berries)
 // Crowded switching must preserve every item and leave each center selectable.
 for(let from=0;from<4;from++){
  const items=[]
  for(let x=58;x<=186;x+=16)for(let y=63;y<=151;y+=16)if(shapeInside(from,x,y))items.push([0,x,y])
  for(let shape=0;shape<4;shape++){
   // This many full-size berries already overlap on the source cake.
   // Reject an impossible fit intact, but allow the same count of smaller fruit.
   const snapshot=JSON.stringify(items)
   if(shape!==from)assert.equal(reshapeItems({items,shape:from},shape),null)
   assert.equal(JSON.stringify(items),snapshot)
   const small=items.map(([,x,y])=>[7,x,y,0])
   const moved=reshapeItems({items:small,shape:from},shape)
   checkSpacing(shape,moved)
   assert.equal(new Set(moved.map(item=>item.slice(1,3).join())).size,items.length)
   assert.ok(moved.every(([,x,y])=>shapeInside(shape,x,y)))
   assert.deepEqual(reshapeItems({items:moved,shape},from),small)
  }
 }
 // Reproduce three hand-piped dollops on a square before pressing Add border.
 const cream=toppings.indexOf('Cream')
 const piped=[[cream,93,112],[cream,120,112],[cream,146,112]]
 const auto=borderPieces({...initial(),shape:3,flavor:6,items:piped},cream)
 assert.equal(auto.length,9)
 assert.ok(auto.every(([id,,,size])=>id===cream&&sizeScale[size]===1))
 assert.equal(borderPieces({shape:3,items:piped.concat(auto)},cream).length,0)
 let mixed={shape:3,items:piped.concat(auto)}
 for(const shape of [2,0,1,2,1,3]){
  mixed={shape,items:reshapeItems(mixed,shape)}
  checkSpacing(shape,mixed.items)
  assert.equal(mixed.items.length,12)
  assert.equal(borderPieces(mixed,cream).length,0)
 }
 assert.deepEqual(mixed.items,piped.concat(auto))
 // Border, legacy small pieces and manually resized toppings must all be
 // stamped with nearest-neighbor sampling, never fractional fillRect calls.
 const target=canvas(960,800)
 use(target)
 const previousDraw=g.drawImage
 let stamped=0
 g.drawImage=function(){assert.equal(this.imageSmoothingEnabled,false);stamped++}
 for(let id=0;id<toppings.length;id++)for(let size=0;size<5;size++)drawTopping([id,120,90,size])
 assert.equal(stamped,60)
 g.drawImage=previousDraw
 const afterBorder=stack.length;addBorder();assert.equal(stack.length,afterBorder)
 editAt(3);removeItem();assert.equal(d.items.length,11)
 $('undo').onclick();assert.equal(d.items.length,12)
 $('undo').onclick();assert.equal(d.items.length,0)
 assert.equal($('clear').disabled,true)
 for(let i=0;i<12;i++){$('tray').children[0].children[i].onclick();cake.onclick({clientX:84+i%4*22,clientY:80+Math.floor(i/4)*18})}
 assert.equal(d.items.length,12)
 $('undo').onclick();assert.equal(d.items.length,11)
 $('redo').onclick();assert.equal(d.items.length,12)
 cake.onclick({clientX:84,clientY:80})
 assert.equal(selected,0);assert.equal(d.items.length,12)
 cake.onclick({clientX:120,clientY:133});assert.deepEqual(d.items[0],[0,120,133])
 resizeItem(1);assert.deepEqual(d.items[0],[0,120,133,3])
 assert.deepEqual(decodeTicket(encodeTicket('test',d)).design,d)
 $('tray').children[2].children[0].onclick();$('tray').children[0].children[5].onclick()
 assert.deepEqual(d.items[0],[5,120,133,3]);assert.equal(d.items[1][0],1)
 copyItem();assert.equal(selected,12);assert.equal(d.items.length,13)
 assert.notDeepEqual(d.items[0],d.items[12]);assert.equal(d.items[12][3],3)
 removeItem();assert.equal(d.items.length,12)
 $('undo').onclick();assert.equal(d.items.length,13);$('redo').onclick();assert.equal(d.items.length,12)
 const ev=(x,y)=>({pointerType:'touch',clientX:x,clientY:y,button:0,pointerId:1})
 tabs[0].onclick();cake.onclick(ev(20,20));assert.equal(tab,'shape')
 cake.onpointerdown(ev(120,133));cake.onpointerup(ev(130,132));cake.onclick(ev(130,132))
 assert.deepEqual(d.items[0],[5,130,132,3]);$('undo').onclick()
 cake.onpointerdown(ev(120,133));cake.onpointermove(ev(141,135));tabs[0].onclick()
 cake.onpointerup(ev(141,135));cake.onclick(ev(141,135))
 assert.equal(tab,'shape');assert.equal(gesture,null);assert.equal(cursor.hidden,true)
 assert.deepEqual(d.items[0],[5,120,133,3])
 const before=stack.length
 cake.onpointerdown(ev(120,133));cake.onpointermove(ev(130,132))
 cake.onpointerup(ev(140,132));cake.onclick(ev(140,132))
 assert.equal(selected,0);assert.deepEqual(d.items[0],[5,140,132,3]);assert.equal(stack.length,before+1)
 cake.onpointerdown(ev(140,132));cake.onpointermove(ev(127,125));cake.onpointerup(ev(10,10));cake.onclick(ev(10,10))
 assert.deepEqual(d.items[0],[5,140,132,3]);assert.equal(stack.length,before+1)
 cake.onpointerdown(ev(140,132));cake.onpointermove(ev(100,130));cake.onpointercancel(ev(100,130))
 assert.deepEqual(d.items[0],[5,140,132,3])
 const key=k=>cake.onkeydown({key:k,preventDefault(){}})
 key('ArrowLeft');assert.equal(d.items[0][1],139)
 key('Delete');assert.equal(d.items.length,11);assert.equal(d.items[0][0],1)
 $('undo').onclick();assert.equal(d.items.length,12)
 change({items:[...d.items,d.items[0]]});assert.equal(hitTopping([139,132]),12)
 editAt(12);key(']');assert.equal(selected,0);key('[');assert.equal(selected,12);removeItem()
 tabs[1].onclick();$('tray').children[0].children[4].onclick();assert.equal(d.flavor,4);assert.equal(activeTheme,4)
 tabs[0].onclick();assert.equal($('tray').children[0].children.length,4)
 for(let i=0;i<4;i++){ $('tray').children[0].children[i].onclick();assert.equal(d.shape,i);assert.equal(d.items.length,12);assert.ok(d.items.every(([,x,y])=>shapeInside(i,x,y)));assert.equal(decodeTicket(encodeTicket('win',d)).design.shape,i) }
 $('undo').onclick();assert.equal(d.shape,2);$('redo').onclick();assert.equal(d.shape,3)
 change({shape:0,items:[[0,184,91]]})
 change({shape:2,items:reshapeItems(d,2)})
 editAt(0);resizeItem(1);finishEdit()
 assert.deepEqual(reshapeItems(d,0),[[0,184,91,3]])
 let old={flavor:1,trim:false,msg:'hi',color:0,items:[]};assert.deepEqual(decodeTicket(encodeTicket('win',old)).design,old)
 tabs[3].onclick()
 const words=$('tray').children[1],undoCount=stack.length
 words.value='so proud';words.oninput();words.value='so proud of you today';words.oninput()
 assert.equal(words.value,'so proud of you'+String.fromCharCode(10)+'today')
 words.value='so proud of you'+String.fromCharCode(10,10)+'today';words.oninput()
 assert.equal(words.value,d.msg)
 assert.ok(d.msg.endsWith('today'))
 words.value=['Congratulations','Birthday','so proud of you','today'].join(String.fromCharCode(10))
 words.selectionStart=25;words.oninput()
 assert.ok(words.value.endsWith('today'))
 assert.equal(icingLines('w'.repeat(14)+'🇺🇸'),'w'.repeat(14)+String.fromCharCode(10)+'🇺🇸')
 assert.equal(boundary('😀'.repeat(35),35),34)
 assert.equal(stack.length,undoCount+1)
 $('undo').onclick();assert.equal(d.msg,'');$('redo').onclick();assert.equal(d.msg,words.value)
 assert.equal(icingLines('a'.repeat(15)+'🎂').split(String.fromCharCode(10))[1],'🎂')
 assert.ok(icingLines('a'.repeat(42)).split(String.fromCharCode(10)).every(t=>t.length<=16))
 assert.equal(icingLines('great'+String.fromCharCode(10)+'job!'),'great'+String.fromCharCode(10)+'job!')
 tabs[3].onclick();let input=$('tray').children[1];input.value='you did it';input.oninput();assert.equal(d.msg,input.value);assert.equal(inks.length,12);assert.equal(glaze.length,12);assert.equal($('tray').children[2].children.length,12);
 const chosen=new Set()
 for(const chip of $('tray').children[2].children){
  chip.onclick()
  assert.equal(chip.style.background,inks[d.color])
  assert.ok(chip.style.background.includes('rgb('+glaze[d.color][1]+')'))
  assert.equal($('tray').children[3].textContent,inkNames[d.color]+' icing')
  assert.equal($('tray').children[1],input)
  chosen.add(d.color)
 }
 assert.equal(chosen.size,12)
 // Grab off-center and move both rows without disturbing toppings.
 change({shape:0,items:[],msg:'you'+String.fromCharCode(10)+'did it'})
 // Icing mode owns the tap, even over an existing topping.
 change({items:[[0,150,110]]})
 cake.onpointerdown(ev(150,110));cake.onpointerup(ev(150,110));cake.onclick(ev(150,110))
 assert.equal(tab,'icing');assert.equal(selected,-1);assert.deepEqual(d.icingPos,[150,110])
 change({items:[],icingPos:null})
 const moves=stack.length
 cake.onpointerdown(ev(122,79));cake.onpointermove(ev(109,92));cake.onpointermove(ev(96,101))
 assert.equal(stack.length,moves)
 cake.onpointerup(ev(96,101));cake.onclick(ev(96,101))
 assert.deepEqual(d.icingPos,[94,108]);assert.equal(stack.length,moves+1)
 assert.deepEqual(decodeTicket(encodeTicket('great',d)).design,d)
 $('undo').onclick();assert.equal(d.icingPos,undefined)
 $('redo').onclick();assert.deepEqual(d.icingPos,[94,108])
 cake.onpointerdown(ev(94,101));cake.onpointermove(ev(129,112));cake.onpointercancel(ev(129,112))
 assert.deepEqual(d.icingPos,[94,108])
 key('ArrowLeft');assert.deepEqual(d.icingPos,[93,108])
 cake.onpointerdown(ev(141,96));cake.onclick(ev(141,96));assert.deepEqual(d.icingPos,[141,96])
 $('tray').children[0].children[1].onclick();assert.equal(d.icingPos,undefined)
 for(let shape=0;shape<4;shape++){
  change({shape})
  for(const p of [[0,0],[240,0],[120,200],[50,140],[188,150]]){
   moveIcing(p)
   assert.ok(inside([icingFrame.x,icingFrame.y]))
   assert.deepEqual(fitIcing(icingFrame,[icingFrame.x,icingFrame.y]),[icingFrame.x,icingFrame.y])
  }
 }
 $('clear').onclick();assert.equal(d.icingPos,undefined);assert.ok(!icingFrame)
 $('undo').onclick();assert.ok(d.icingPos)
 $('send').onclick();bodyEl.children[4].onclick();assert.equal(scrap.length,1)
 $('clear').onclick();assert.equal(d.items.length,0)
 $('share').onclick();let f=bodyEl.children[0].children[0];f.value='i made a cake';f.oninput();bodyEl.children[5].onclick();assert.equal(current.win,f.value)
 `,{document,tabs,assert,TextEncoder,TextDecoder,btoa,atob,location:{protocol:'file:'},setTimeout(){},clearTimeout(){},console})
})

test("hosted front end against the Worker: round trip and immediate replay",async()=>{

 db.exec('DELETE FROM orders')
 const page=await (await app.fetch(new Request(origin),env)).text()
 assert.doesNotMatch(page,/Leave out names, links and contact details[.]|Two lines, up to 16 characters each[.]|Your note goes with the cake[.]/)
 assert.match(page,/Celebrate a stranger’s win[.]/)
 assert.doesNotMatch(page,/little win/i)
 const code=page.split('<script>')[1].split('</script>')[0]
 const deviceStorage=new Map(),requests=[]
 function player(who){
 const map=deviceStorage.get(who)||new Map();deviceStorage.set(who,map)
 const localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
 const ctx=new Proxy({measureText(s){return {width:s.length*5}},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)}}},{get(t,k){return t[k]??(()=>{})}})
 class El{
 constructor(){this.style={setProperty(){}};this.classList={toggle(){},add(){}};this.dataset={};this.children=[];this.lastChild={}}
 querySelector(){return new El()}after(){}getContext(){return ctx}setAttribute(){}toDataURL(){}insertBefore(el,b){this.children.splice(this.children.indexOf(b),0,el)}replaceChildren(...c){this.children=c}append(...c){this.children.push(...c)}prepend(){}showModal(){this.open=true}close(){this.open=false}remove(){}focus(){}getBoundingClientRect(){return {left:0,top:0,width:this.width/4,height:this.height/4}}}
 const els=Object.fromEntries([...page.matchAll(/ id="(.*?)"/g)].map(m=>[m[1],new El()]))
 const tabs=[...page.matchAll(/data-tab="(.*?)"/g)].map(([,tab])=>Object.assign(new El(),{dataset:{tab}}))
 assert.deepEqual(tabs.map(t=>t.dataset.tab),['shape','frosting','toppings','icing'])
 const document={getElementById:id=>els[id],body:new El(),createElement:()=>new El(),querySelectorAll:s=>s==='nav button'?tabs:[]}
 Object.assign(els.cake,{width:960,height:800})

 const context=vm.createContext({document,tabs,assert,crypto,localStorage,TextEncoder,TextDecoder,btoa,atob,AbortSignal,Response,setTimeout(fn,delay){if(fn.name==='refresh'){context.poll=fn;context.delay=delay}},setInterval(){},clearTimeout(){},console,fetch:async(path,options)=>{
  requests.push([who,options.body?JSON.parse(options.body).action:'read'])
  return app.fetch(new Request(origin+path,{...options,headers:{...options.headers,origin,'oai-authenticated-user-id':who}}),env)
 }})
 vm.runInContext(code,context)
 return str=>vm.runInContext(str,context)
 }
 const tick=()=>new Promise(resolve=>setImmediate(resolve))
 const alex=player('alex')
 alex("share();bodyEl.children[0].children[0].value='I danced!'")
 await tick()
 assert.equal(alex('dlg.open'),true)
 assert.equal(alex('bodyEl.children[0].children[0].value'),'I danced!')
 alex('close()')
 assert.equal(alex('current.gift'),true)
 assert.equal(alex('tab'),'shape')
 assert.deepEqual(requests,[['alex','read']])
 assert.ok(alex('delay>=35000&&delay<=50000'))
 await alex('document.hidden=true;poll()')
 assert.equal(requests.length,1)
 await alex('document.hidden=false;let liveFetch=fetch;fetch=async()=>Response.json({error:"Busy"},{status:503});poll()')
 assert.ok(alex('delay>=70000&&delay<=100000'))
 await alex('fetch=liveFetch;poll()')
 assert.ok(alex('delay>=35000&&delay<=50000'))
 alex("share();let f=bodyEl.children[0].children[0];f.value='i ran!';f.oninput();let loc=bodyEl.children[1].children;loc[1].value='cali';loc[1].oninput();loc[3].children.find(o=>o.textContent==='California, U.S.').onclick();bodyEl.children[3].onclick()")
 await tick()
 await alex('mailbox()')
 const waitingRow=alex('bodyEl.children[0]')
 let bea=player('bea');await tick()
 assert.equal(bea('current.win'),'i ran!')
 await bea('poll()')
 assert.equal(requests.at(-1)[1],'read')
 await bea('renewAfter=0;poll()')
 assert.equal(requests.at(-1)[1],'renew')
 await bea('poll()')
 assert.equal(requests.at(-1)[1],'read')
 assert.equal(bea("$('who').textContent"),'From California, U.S.')
 bea('change({flavor:4,shape:1,msg:"great!",items:[[0,120,80,3],[2,100,90]]})')
 bea("moveIcing([109,105])")
 const original=bea('JSON.stringify(d.items)')
 bea("change({shape:2,items:reshapeItems(d,2)})")
 bea=player('bea');await tick()
 assert.equal(bea('d.shape'),2)
 bea("change({shape:1,items:reshapeItems(d,1)})")
 assert.equal(bea('JSON.stringify(d.items)'),original)
 bea=player('bea');await tick()
 assert.equal(bea('d.icingPos.join()'),'109,105')
 assert.equal(bea('tab'),'toppings');assert.equal(bea('d.flavor'),4);assert.equal(bea('d.shape'),1);assert.equal(bea('d.items[0][3]'),3);assert.equal(bea('d.msg'),'great!');assert.equal(bea('dirty'),true)
 bea("share();const abandoned=bodyEl.children[0].children[0];abandoned.value='do not post';abandoned.oninput();close()")
 bea("$('send').onclick()")
 assert.equal(bea('bodyEl.children[3].children[0].value'),'')
 assert.equal(bea('bodyEl.children[0].children[1].children[1].textContent'),'i ran!')
 bea("bodyEl.children[1].children[0].value='Nice!';bodyEl.children[1].children[0].oninput();bodyEl.children[5].children[0].onclick()")
 assert.equal(bea('dlg.open'),false)
 bea("$('send').onclick();let n=bodyEl.children[1].children[0];assert.equal(n.value,'Nice!');n.value='Congratulations!';n.oninput();let w=bodyEl.children[3].children[0];w.value='i swam';w.oninput();bodyEl.children[2].children[1].value='Japan';bodyEl.children[4].onclick()")
 await tick()
 assert.equal(bea("$('heading').textContent"),'Cake delivered!')
 bea('bodyEl.children[1].onclick()');await tick()
 assert.equal(bea('current.gift'),true)
 assert.equal(JSON.parse(deviceStorage.get('bea').get('bakery:draft')),null)
 await alex('poll()')
 assert.notEqual(alex('bodyEl.children[0]'),waitingRow)
 assert.equal(alex('mail[0].note'),'Congratulations!');assert.equal(alex('JSON.parse(mail[0].cake).shape'),1);assert.equal(alex('JSON.parse(mail[0].cake).items[0][3]'),3)
 assert.equal(alex('mail[0].sender_place'),'JP')
 assert.equal(alex('JSON.parse(mail[0].cake).icingPos.join()'),'109,105')
 assert.equal(alex("$('arrived').hidden"),false)
 await alex('mailbox()')
 assert.equal(alex("bodyEl.children[0].children[0].children[0].className==='cake-thumb'"),false)
 assert.equal(alex('fresh(mail[0])'),true)
 alex("let frameFn,reduceMotion=false;globalThis.requestAnimationFrame=f=>{frameFn=f;return 1};globalThis.cancelAnimationFrame=()=>{frameFn=null};globalThis.matchMedia=()=>({matches:reduceMotion})")
 alex("$('arrived').onclick()")
 assert.equal(alex('bodyEl.children[0].className'),'reveal')
 assert.equal(alex('bodyEl.children[0].children[1].hidden'),false)
 alex('frameFn(0);frameFn(500);frameFn(1000);frameFn(2500)')
 assert.equal(alex('bodyEl.children[0].children[1].hidden'),true)
 alex('bodyEl.children[0].children[2].onclick()')
 assert.equal(alex('typeof frameFn'),'function')
 alex('reduceMotion=true;view(mail[0])')
 assert.equal(alex('frameFn'),null)
 assert.equal(alex('bodyEl.children[0].className'),'card')
 assert.equal(alex("$('heading').textContent"),'A cake for you!')
 alex("bodyEl.children.find(el=>el.textContent==='Send a thank-you slice').onclick()")
 await tick()
 await bea('check()')
 assert.equal(bea("$('arrived').textContent"),'A stranger sent you a slice!')
 bea("$('arrived').onclick()")
 assert.equal(bea("$('heading').textContent"),'A slice for you!')
 assert.equal(bea("$('arrived').hidden"),true)
 await alex('mailbox()')
 assert.equal(alex("bodyEl.children[0].children[0].children[0].className"),'cake-thumb')
 await bea('mailbox()')
 assert.equal(bea("bodyEl.children[0].children[0].children[0].className==='cake-thumb'"),false)
 assert.equal(bea("bodyEl.children[2].children[0].children[0].className"),'cake-thumb')
 const carl=player('carl');await tick()
 assert.equal(carl('current.win'),'i swam')
 // A win can disappear between review and send. Save this cake locally.
 carl("change({msg:'nice swim!' });$('send').onclick();let note=bodyEl.children[1].children[0];note.value='well done';note.oninput()")
 await call('bea',{action:'remove',id:carl('current.id')})
 carl('bodyEl.children[4].onclick()');await tick()
 assert.equal(carl('current.expired'),true)
 assert.equal(carl('bodyEl.children[4].textContent'),'Save cake')
 carl('bodyEl.children[4].onclick()')
 assert.equal(carl('scrap[0].note'),'well done')
 assert.equal(carl('JSON.parse(scrap[0].cake).msg'),'nice swim!')
 assert.equal((await call('carl')).mine.length,0)
 // Two players see the same surprise. Only the first can unwrap it.
 await call('bea',{action:'send',cake})
 const dana=player('dana');await tick()
 await dana('mailbox()')
 assert.equal(dana("bodyEl.children.some(el=>el.textContent==='Your cake box is empty.')"),false)
 dana('openGift()')
 assert.ok((await call('alex',{action:'claim'})).gift)
 dana('bodyEl.children[2].onclick()');await tick()
 assert.equal(dana('hasGift'),false)
 assert.equal(dana("$('heading').textContent"),'Already opened')
 assert.equal(dana("$('arrived').hidden"),true)
 dana("close();$('send').onclick();let note=bodyEl.children[1].children[0];note.value='Still writing';note.oninput();close();changeWin()")
 assert.equal(dana("$('heading').textContent"),'Switch wins?')
 dana("close();$('send').onclick()")
 assert.equal(dana('bodyEl.children[1].children[0].value'),'Still writing')
 dana("change({msg:'keep me'})")
 await share('new-owner','i made a friend')
 const resumed=player('dana');await tick()
 assert.equal(resumed('current.gift'),true)
 assert.equal(resumed('d.msg'),'keep me')
 // Drop the response after a committed send, reopen the same form and retry.
 resumed("let realFetch=fetch;fetch=async(...args)=>{await realFetch(...args);throw Error('offline')};$('send').onclick();bodyEl.children[4].onclick()")
 await tick()
 assert.equal(resumed('pendingRequest'),false)
 assert.equal(resumed('attempts.size'),1)
 resumed("fetch=realFetch;close();$('send').onclick();bodyEl.children[4].onclick()")
 await tick()
 assert.equal(resumed("$('heading').textContent"),'Cake boxed up!')
 assert.equal((await call('dana')).mine.filter(m=>m.kind==='gift'&&!m.mine).length,1)
 assert.equal(resumed('attempts.size'),0)
 db.exec('DELETE FROM orders')
 const sender=player('lost');await tick()
 sender("change({msg:'yay'});const online=fetch;fetch=async(...args)=>{await online(...args);throw Error('offline')};$('send').onclick();let draftNote=bodyEl.children[1].children[0];draftNote.value='private note';draftNote.oninput();bodyEl.children[4].onclick()")
 await tick()
 const stored=deviceStorage.get('lost').get('bakery:draft')
 assert.ok(JSON.parse(stored).receipt)
 assert.ok(!stored.includes('private note'))
 const reload=player('lost');await tick()
 assert.equal(reload('d.msg'),'')
 assert.equal(reload('mail.filter(m=>!m.mine).length'),1)
 assert.equal(reload("store.get('draft',null)"),null)

 // An old tab cannot clear a newer draft, and independent local saves merge.
 const tabA=player('shared'),tabB=player('shared');await tick()
 tabA("change({msg:'old'});saveLocal({win:'one'},d)")
 tabB("change({msg:'new'});saveLocal({win:'two'},d)")
 tabA("reset(surprise())")
 assert.equal(tabA("store.get('draft',null).design.msg"),'new')
 assert.equal(tabB("store.get('cakes',[]).length"),2)
 tabB("disconnected(true)")
 assert.equal(tabB('d.msg'),'new')
 assert.ok(tabB('current.gift'))

 // A slow response cannot replace an already delivered cake with a waiting row.
 db.exec('DELETE FROM orders')
 await share('student','i graduated')
 const reader=player('student');await tick()
 reader("let release,realRead=fetch;fetch=async(...args)=>{const response=await realRead(...args);await new Promise(r=>release=r);return response};let delayed=check()")
 await tick()
 const pending=await match('baker')
 await call('baker',{action:'send',id:pending.id,cake})
 await reader("fetch=realRead;check()")
 await reader('release();delayed')
 assert.ok(reader('mail[0].cake'))
 assert.equal(reader("$('arrived').hidden"),false)

 // Receiving while the waiting dialog is already open.
 db.exec('DELETE FROM orders')
 await share('winner','i learned to ski')
 const watching=player('winner');await tick()
 watching('view(mail[0])')
 assert.equal(watching("$('heading').textContent"),'Waiting for a baker')
 const ski=await match('skibaker')
 await call('skibaker',{action:'send',id:ski.id,cake})
 await watching('poll()')
 assert.equal(watching("$('heading').textContent"),'A cake for you!')

 // Changing reservations in one tab expires the previous ticket in the other.
 db.exec('DELETE FROM orders')
 await share('one','first win');await share('two','second win')
 const firstTab=player('two-tabs');await tick()
 firstTab("change({msg:'cake one'});$('send').onclick();const extra=bodyEl.children[3].children[0];extra.value='I ran';extra.oninput()")
 const replacement=await match('two-tabs',firstTab('current.id'))
 assert.ok(replacement)
 await firstTab('poll()')
 assert.ok(firstTab('current.expired'))
 firstTab("bodyEl.children[4].onclick();bodyEl.children.find(b=>b.textContent==='Share my own win').onclick()")
 assert.equal(firstTab('bodyEl.children[0].children[0].value'),'I ran')
})


test('24 wins, 24 bakers, 24 thank-you slices with no crossed notes',async()=>{
 db.exec('DELETE FROM orders')
 const turns=Array.from({length:24},(_,i)=>i)
 await Promise.all(turns.map(i=>share('guest'+i,'I finished book '+i)))
 const matches=await Promise.all(turns.map(i=>match('baker'+i)))
 assert.equal(new Set(matches.map(m=>m.id)).size,24)
 assert.equal(await match('extra'),null)
 await Promise.all(matches.map(async(m,i)=>{
  const design={...cake,shape:i%4,flavor:i%8,color:i%12,icingPos:[110+i,90]}
  const sent=await call('baker'+i,{action:'send',id:m.id,cake:design,note:'Hooray! '+m.win})
  assert.ok(sent.ok)
 }))
 for(const i of turns){
  const id='guest'+i
  const {mine}=await call(id)
  assert.equal(mine.length,1)
  const [m]=mine
  const baker=matches.findIndex(order=>order.id===m.id)
  assert.equal(m.note,'Hooray! I finished book '+i)
  assert.equal(JSON.parse(m.cake).shape,baker%4)
  assert.ok((await call(id,{action:'thank',id:m.id})).ok)
  const [sent]=(await call('baker'+baker)).mine
  assert.equal(sent.id,m.id)
  assert.equal(sent.thanked,1)
 }
})

test('older waiting wins stay accessible in a busy inbox',async()=>{
 db.exec('DELETE FROM orders')
 for(let i=0;i<5;i++)await share('busy','win '+i)
 const insert=db.prepare('INSERT INTO orders(id,owner,win,created,baker,cake) VALUES(?,?,?,?,?,?)')
 for(let i=0;i<100;i++)insert.run('sent'+i,'other','yay',Date.now()+i,'user:busy',JSON.stringify(cake))
 assert.equal((await call('busy')).mine.filter(m=>m.mine&&!m.cake).length,5)
})

test('a retry confirms the original win or delivery without creating another',async()=>{
 db.exec('DELETE FROM orders')
 const win={action:'share',win:'first 5k',requestId:crypto.randomUUID()}
 for(let i=0;i<2;i++)assert.ok((await call('runner',win)).shared)
 assert.equal((await call('runner')).mine.length,1)
 const ticket=await match('frost')
 const send={action:'send',id:ticket.id,cake,win:'i biked',requestId:crypto.randomUUID()}
 for(let i=0;i<2;i++)assert.deepEqual(await call('frost',send),{ok:true,shared:true})
 assert.ok((await call('different',send)).error)
 assert.equal((await call('frost')).mine.length,2)
 const gift={...send,id:'',requestId:crypto.randomUUID()}
 const pair=await Promise.all([call('guest',gift),call('guest',gift)])
 assert.deepEqual(pair,[{ok:true,shared:true},{ok:true,shared:true}])
 assert.equal((await call('guest')).mine.length,2)
 for(let i=0;i<4;i++)await share('guest','win '+i)
 const capped={...gift,win:'sixth',requestId:crypto.randomUUID()}
 assert.deepEqual(await call('guest',capped),{ok:true,shared:false})
 await call('guest',{action:'remove',id:gift.requestId})
 assert.deepEqual(await call('guest',capped),{ok:true,shared:false})
 assert.ok(!(await call('guest')).mine.some(m=>m.win==='sixth'))
})
test('an expired reservation gets a turn before newer wins',async()=>{
 db.exec('DELETE FROM orders')
 await share('first','earlier')
 const old=await match('busy-baker')
 db.exec('UPDATE orders SET hold_until=1,created=1')
 await share('second','later')
 assert.equal((await match('next-baker')).id,old.id)
 assert.equal((await match('other-baker')).win,'later')
})
