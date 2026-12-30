const $=id=>document.getElementById(id)
const node=(tag,classes='',text='')=>Object.assign(document.createElement(tag),{className:classes,textContent:text})
function button(text,action,classes=''){const b=node('button',classes,text);b.onclick=action;return b}
function pic(b,name,n=30){b.prepend(icon(name,n));return b}
const store={get(k,f){try{return JSON.parse(localStorage.getItem('bakery:'+k))??f}catch{return f}},set(k,v){try{localStorage.setItem('bakery:'+k,JSON.stringify(v))}catch{}}}
let sound=store.get('sound',true),audioCtx
function beep(f=620,d=.08){
 if(!sound)return
 try{const a=audioCtx??=new AudioContext(),osc=a.createOscillator(),gain=a.createGain()
 osc.type='triangle';osc.frequency.value=f;osc.frequency.exponentialRampToValueAtTime(f*1.6,a.currentTime+d)
 gain.gain.value=.05;gain.gain.exponentialRampToValueAtTime(.001,a.currentTime+d)
 osc.connect(gain).connect(a.destination);osc.start();osc.stop(a.currentTime+d)}catch{}
}
function volume(){$('audio').replaceChildren(icon(sound?'Sound':'Mute'));$('audio').title=sound?'Mute sounds':'Turn on sounds';$('audio').setAttribute('aria-label',$('audio').title)}
$('audio').onclick=()=>{sound=!sound;store.set('sound',sound);volume();beep()}
const examples=['i ran my first mile without stopping!','my barista finally asked if i wanted my usual','i went to the movies alone for the first time','i kept my plant alive for a whole year!','i finally folded the laundry on my chair','i got my dream job today!!','i made a new friend in a new city','i passed my driving test on my third try!','i sent the email i was scared to send']
let current={win:'Finding a stranger…',loading:true},ex=0,d=initial(),stack=[],ahead=[],tab='shape',pick=0,dirty=false,lastEdit=Date.now()
function showWin(){
 $('who').textContent=current.done?'Finished cake':current.loading?'The bakery':current.expired?'This win is no longer available':current.gift?'For the next stranger':current.custom?'A win to celebrate':current.id||current.ticket?'From '+placeText(current.origin):'Practice round'
 $('win').classList.toggle('long',current.win.length>44||$('who').textContent.length>26)
 $('win').textContent=current.gift||current.loading?current.win:'“'+current.win+'”'
 $('send').lastChild.textContent=current.expired?'Save cake':current.id||current.gift?'Send cake':'Finish cake'
 $('send').disabled=$('next').disabled=!!current.loading
}
let icingFrame
function paintAll(){
 applyTheme(d.flavor);icingFrame=render($('cake'),d);updateIcingTools();$('clear').disabled=!d.items.length&&!d.msg&&!d.trim;$('undo').disabled=!stack.length;$('redo').disabled=!ahead.length
}
let lastTyping=0
function change(p,typing=false){
 if(current.done){current={win:current.win,custom:true};showWin()}
 const now=Date.now()
 if(!typing||!lastTyping||now-lastTyping>1200||ahead.length){
  stack.push(d);if(stack.length>80)stack.shift()
 }
 lastTyping=typing?now:0
 ahead=[];d={...d,...p}
 if(!d.msg.trim()||!d.icingPos)delete d.icingPos
 dirty=true;lastEdit=now;saveDraft();paintAll()
}
function historyStep(a,b){
 if(a.length){lastTyping=0;leaveEdit();b.push(d);d=a.pop();dirty=true;lastEdit=Date.now();saveDraft();beep(330);paintAll();tray()}
}
$('undo').onclick=()=>historyStep(stack,ahead)
$('redo').onclick=()=>historyStep(ahead,stack)
$('clear').onclick=()=>{leaveEdit();beep(370);change({items:[],msg:'',trim:false});tray()}
const pressed=(b,v)=>b.setAttribute('aria-pressed',String(v))
const named=(b,t)=>{b.title=t;b.setAttribute('aria-label',t);return b}
// Keep joined emoji and accents together at line breaks.
const graphemes=Intl.Segmenter&&new Intl.Segmenter()
function boundary(str,i){
 if(i>=str.length)return str.length
 return graphemes?graphemes.segment(str).containing(i).index:i-Number(/[\uDC00-\uDFFF]/.test(str[i]))
}
function icingLines(value){
 const cut=str=>str.slice(0,boundary(str,16))
 const lines=value.split('\n')
 if(lines.length>1)return lines.slice(0,2).map(cut).join('\n')
 if(value.length<=16)return value
 if(/^ +/.test(value)&&value.trimStart().length<=16)return value.trimStart()
 const first=cut(value)
 const space=value.lastIndexOf(' ',first.length)
 if(space>0&&value.length-space-1<=16)return value.slice(0,space)+'\n'+cut(value.slice(space+1))
 return first+'\n'+cut(value.slice(first.length))
}
function tray(){
 lastTyping=0
 const area=$('tray')
 const active=document.activeElement
 const focusLabel=active&&area.contains?.(active)&&active.matches(':focus-visible')&&active.getAttribute('aria-label')
 area.replaceChildren()
 if(focusLabel)queueMicrotask(()=>{
  if(document.activeElement!==document.body)return
  const next=Array.from(area.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===focusLabel)
  if(next&&!next.disabled)next.focus({preventScroll:true})
 })
 document.querySelectorAll('nav button').forEach(b=>{
  pressed(b,tab===b.dataset.tab)
  b.onclick=()=>{leaveEdit();beep();tab=b.dataset.tab;tray()}
 })
 const hint=node('div','hint'),tiles=node('div','tiles')
 if(tab==='toppings'){
  if(selected>=0&&!swapping)return editPanel(area)
  toppings.forEach((name,i)=>{
   const b=named(pic(button('',()=>{
    beep(490)
    if(swapping){
     const [,x,y,...rest]=d.items[selected]
     if(i!==d.items[selected][0])updateItem([i,x,y,...rest])
     swapping=false
    }else pick=i
    tray()
   }),name),name)
   pressed(b,(swapping?d.items[selected][0]:pick)===i);tiles.append(b)
  })
  area.append(tiles)
  if(swapping){
   hint.append(node('span','','Choose a replacement'),button('Cancel',()=>{swapping=false;tray()}))
  }else{
   hint.classList.add('topping-actions')
   const border=pic(button('Add border',addBorder,'border-action'),toppings[pick],25)
   border.title='Decorate the edge with '+toppings[pick].toLowerCase()
   const edit=button('Edit',()=>editAt(d.items.length-1))
   hint.append(node('span','',d.items.length?'Drag to move':'Tap to place'),border)
   if(d.items.length)hint.append(edit)
  }
  area.append(hint)
 }else if(tab==='frosting'){
  tiles.classList.add('frost')
  flavors.forEach(([name,,color],i)=>{
   const b=named(button('',()=>{if(d.flavor===i)return;beep();change({flavor:i});tray()}),name)
   const s=node('span','swatch');s.style.background=color;b.append(s);pressed(b,d.flavor===i);tiles.append(b)
  })
  let trim=pic(button(d.trim?'Remove cream border':'Add cream border',()=>{beep();change({trim:!d.trim});tray()}),'Cream',24);trim.id='trim'
  hint.textContent=flavors[d.flavor][0]+' frosting'
  area.append(tiles,hint,trim)
 }else if(tab==='shape'){
  tiles.classList.add('shapes')
  shapeNames.forEach((name,i)=>{
   const b=named(button(name,()=>{
    if((d.shape??0)===i)return
    const items=reshapeItems(d,i)
    if(!items)return toast('Too crowded for this shape. Try smaller toppings.')
    beep();change({shape:i,items});tray()
   }),name)
   b.prepend(shapeIcon(i,d.flavor));pressed(b,(d.shape??0)===i);tiles.append(b)
  })
  area.append(tiles)
 }else{
  const l=node('label','','Write in icing'),input=node('textarea')
  const tools=node('div','icing-tools')
  const reset=button('Center',()=>{change({icingPos:null});beep()},'center-icing')
  reset.id='center-icing'
  l.id='icing-hint'
  tools.append(l,reset)
  input.setAttribute('aria-label','Write in icing')
  l.htmlFor=input.id='words';input.rows=2;input.placeholder='you did it!';input.value=d.msg
  input.onblur=()=>{lastTyping=0}
  input.oninput=e=>{
   if(e?.isComposing)return
   const raw=input.value,v=icingLines(raw)
   // Refuse an insertion that would erase the end of the existing message.
   if(d.msg&&v.length<raw.length&&((input.selectionStart??raw.length)<raw.length||v.length<=d.msg.length)){
    const caret=Math.max(0,(input.selectionStart??raw.length)-(raw.length-d.msg.length))
    input.value=d.msg;input.setSelectionRange?.(caret,caret);toast('The icing is full.');return
   }
   if(v!==raw){
    const caret=input.selectionStart??raw.length
    input.value=v
    const end=Math.max(0,Math.min(v.length,caret+Math.max(0,v.length-raw.length)))
    input.setSelectionRange?.(end,end)
    if(v.length<raw.length)toast('The icing is full.')
   }
   if(v!==d.msg)change({msg:v},true)
  }
  input.oncompositionend=()=>input.oninput()
  const colors=node('div','colors')
  // Show warm and cool rows while preserving the saved palette IDs.
  const palette=[1,5,9,6,2,0,10,3,7,4,8,11]
  palette.forEach(i=>{
   let b=named(button('',()=>{
    if(d.color===i)return
    beep();change({color:i})
    Array.from(colors.children).forEach((el,j)=>pressed(el,i===palette[j]))
    selected.textContent=inkNames[i]+' icing'
   }),inkNames[i]);b.style.background=inks[i];pressed(b,d.color===i);colors.append(b)
  })
  const selected=node('div','',inkNames[d.color]+' icing')
  selected.id='icing-color'
  selected.setAttribute('aria-live','polite')
  area.append(tools,input,colors,selected)
  updateIcingTools()
 }
}
title($('logo'));volume();document.querySelectorAll('[data-pic]').forEach(el=>pic(el,el.dataset.pic))
showWin();paintAll();tray()
if(document.fonts?.load)document.fonts.load('700 24px "Cake Handwriting"').then(()=>paintAll()).catch(()=>{})
let toastTime
function toast(t){
 $('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTime);toastTime=setTimeout(()=>$('toast').hidden=true,2300)
}
const cake=$('cake'),cursor=$('mouse')
let pos=[120,86]
function coords(e){
 let b=cake.getBoundingClientRect();return [Math.round((e.clientX-b.left)*240/b.width),Math.round((e.clientY-b.top)*200/b.height)]
}
function inside([x,y]){
 return shapeInside(d.shape??0,x,y)
}
function hover(p){
 pos=p
 const hit=hitTopping(p),onText=hitIcing(p)
 cake.style.cursor=hit>=0||onText?'grab':selected>=0?'move':'crosshair'
 cursor.hidden=selected>=0||tab!=='toppings'||hit>=0||onText||!inside(p)
 if(!cursor.hidden){
  if(cursor.dataset.pick!==String(pick)){previewTopping([pick,...p]);cursor.dataset.pick=String(pick)}
  centerAt(cursor,...p)
 }
}
function addTopping(p){
 if(tab!=='toppings'){tab='toppings';tray()}
 if(!inside(p))return toast('Tap on the frosting to add a topping.')
 if(d.items.length>=64)return toast('Delete a topping to make room.')
 cursor.hidden=true;change({items:[...d.items,[pick,...p]]});if(d.items.length===1)tray();beep(420+pick*27)
 const flash=node('span','glint','✦')
 Object.assign(flash.style,{left:p[0]/2.4+'%',top:(p[1]/2-6)+'%',color:'#fff093',fontSize:'30px'})
 cake.after(flash);setTimeout(()=>flash.remove(),320)
}
bindEditor()
function keepsake(win,design,place=''){
 const c=canvas(960,800),writing=render(c,design),ctx=c.getContext('2d')
 if(writing){
  const half=Math.ceil(Math.max(...writing.layers.map(l=>l.layer.width))/2)+10
  c.icingSpan=[Math.round(writing.x*writing.k)-half,2*half]
 }
 ctx.fillStyle=ink;ctx.fillRect(61,36,838,148);ctx.fillStyle='#fffcf2';ctx.fillRect(67,42,826,132)
 ctx.fillStyle=wine;ctx.textAlign='center';ctx.font='bold 25px OpenAI Sans, Arial, sans-serif';ctx.fillText('♥   Celebrate a stranger’s win.   ♥',480,80)
 ctx.fillStyle=ink;ctx.font='bold 34px OpenAI Sans, Arial, sans-serif'
 let rows=[win];if(ctx.measureText(win).width>750){
 let n=Math.floor(win.length/2),m=win.lastIndexOf(' ',n),a=win.indexOf(' ',n)
 if(a!==-1&&a-n<n-m)m=a
 if(m<0||Math.abs(m-n)>10)m=boundary(win,n)
 rows=[win.slice(0,m),win.slice(m).trim()]}
 rows.forEach((s,i)=>ctx.fillText(s,480,rows.length===1?139:120+38*i,770))
 ctx.font='bold 21px OpenAI Sans, Arial, sans-serif';ctx.fillText(place?'Baked in '+placeText(place)+'  ♥  A Cake for a Stranger':'A Cake for a Stranger',480,785,820)
 c.className='card';c.setAttribute('aria-label','A cake celebrating '+win+(design.msg?' — '+design.msg:''));return c
}
function download(c){
 const a=node('a');a.download='cake-for-a-stranger.png';a.href=c.toDataURL('image/png');document.body.append(a);a.click();a.remove()
}
