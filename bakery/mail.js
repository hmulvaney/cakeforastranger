const offline=false
const dlg=$('dialog'),bodyEl=$('body')
const close=()=>dlg.close()
$('close').onclick=close
let cakeObserver,stopReveal,viewingWin
function stopPreviews(){
 stopReveal?.()
 cakeObserver?.disconnect()
 cakeObserver=null
}
dlg.onclose=()=>{
 if(dlg.open)return
 stopPreviews()
 if(current.done)next('')
}
function modal(title,...children){
 stopPreviews();viewingWin=null
 $('heading').textContent=title;bodyEl.replaceChildren(...children)
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0;beep(560)
}
const p=t=>node('p','',t),small=t=>node('small','',t)
const action=(t,f)=>button(t,f,'primary')
const names=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['en'],{type:'region'}):null
const placeText=v=>!v?'a stranger':v.startsWith('~')?v.slice(1):v.startsWith('US-')?v.slice(3)+', U.S.':v==='US'?'United States':names?.of(v)||v
const placeKey=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[’‘]/g,"'").toLowerCase()
let places,place=store.get('place','')
if(!validPlace(place))place=''
function locationPicker(forCake=false){
 places??=['US',...states.map(s=>'US-'+s),...countries.filter(v=>v!=='US').sort((a,b)=>placeText(a).localeCompare(placeText(b)))]
  .map(code=>({code,label:placeText(code),key:placeKey(placeText(code))}))
 const wrap=node('div','place'),label=node('label','','Location (optional)'),input=node('input')
 const menu=node('div','places'),toggle=button('',()=>{input.focus();if(menu.hidden)show('');else hide()},'place-toggle')
 const error=small('')
 label.htmlFor=input.id='location'
 input.type='search';input.autocomplete='off';input.placeholder='Type or choose a location'
 input.value=forCake&&locationDraft!=null?locationDraft:place?placeText(place):''
 input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list')
 menu.id='locations';menu.setAttribute('role','listbox');menu.hidden=error.hidden=true
 input.setAttribute('aria-controls',menu.id);input.setAttribute('aria-expanded','false')
 toggle.setAttribute('aria-label','Browse locations');toggle.tabIndex=-1
 error.role='alert';error.textContent='Enter a city or region, up to 40 characters.'
 let active=-1
 function hide(){
  menu.hidden=true;active=-1
  input.setAttribute('aria-expanded','false');input.removeAttribute?.('aria-activedescendant')
 }
 function edited(){
  if(forCake){locationDraft=input.value;lastEdit=Date.now()}
  error.hidden=true
 }
 function choose(code){
  input.value=code?placeText(code):''
  edited();hide();input.blur?.()
 }
 function show(text){
  hide()
  const q=placeKey(text.trim())
  const matches=q?places.filter(p=>p.key.includes(q)):places
  if(q&&!matches.length)return
  menu.replaceChildren()
  function option(code,text){
   const row=node('div','',text)
   row.id='place-'+menu.children.length;row.setAttribute('role','option')
   row.onclick=()=>choose(code)
   menu.append(row)
  }
  if(!q)option('','Keep location private')
  for(const p of matches)option(p.code,p.label)
  menu.hidden=false;menu.scrollTop=0;input.setAttribute('aria-expanded','true')
 }
 input.onclick=()=>{if(menu.hidden)show(input.value)}
 input.oninput=()=>{edited();show(input.value)}
 input.onblur=hide
 menu.onmousedown=toggle.onmousedown=e=>e.preventDefault()
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();hide();return}
  if(e.key==='Enter'){
   e.preventDefault()
   if(active>=0)menu.children[active].click()
   else{hide();input.blur?.()}
   return
  }
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  if(menu.hidden)show('')
  const rows=menu.children
  if(active>=0)rows[active].setAttribute('aria-selected','false')
  active=active<0?(e.key==='ArrowDown'?0:rows.length-1):(active+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length
  rows[active].setAttribute('aria-selected','true');rows[active].scrollIntoView({block:'nearest'})
  input.setAttribute('aria-activedescendant',rows[active].id)
 }
 wrap.read=()=>{
  const text=input.value.trim().replace(/\s+/g,' ').normalize('NFC')
  const value=text?places.find(p=>p.key===placeKey(text))?.code||'~'+text:''
  if(!validPlace(value)){hide();error.hidden=false;input.focus();return false}
  wrap.value=value
  return true
 }
 wrap.commit=()=>{
  if(!wrap.read())return false
  place=wrap.value.startsWith('~')?'':wrap.value
  // Keep the old region preference, but never remember a typed city for another stranger.
  store.set('place',place)
  return true
 }
 wrap.append(label,input,toggle,menu,error)
 return wrap
}
function field(label,placeholder,n,value=''){
 const wrap=node('label','field',label),input=node('textarea')
 input.maxLength=n;input.rows=2;input.placeholder=placeholder;input.value=value
 wrap.append(input);return [wrap,input]
}
let mail=[],scrap=store.get('cakes',[]),hasGift=false,seen=store.get('seen',[]),offlineError='',noteDraft='',winDraft='',locationDraft
let opening,pendingRequest=false,waiting=false,renewAfter=0
const surprise=()=>({gift:true,win:'A cake, just because!'})
const eventKey=m=>m.mine&&m.cake?'cake:'+m.id:m.thanked&&!m.mine?'slice:'+m.id:''
const fresh=m=>!!eventKey(m)&&!seen.includes(eventKey(m))
function badge(){
 $('mail').querySelector('b').hidden=!hasGift&&!mail.some(fresh)
 const arrival=mail.find(m=>fresh(m)&&m.mine)||mail.find(fresh)
 $('arrived').hidden=!(arrival||hasGift)
 $('arrived').textContent=arrival?(arrival.mine?'A cake arrived for you!':'A stranger sent you a slice!'):hasGift?'Open a surprise cake':''
 $('arrived').onclick=arrival?()=>view(arrival):openGift
}
async function api(payload,receipt){
 if(offline)throw Error('The downloadable bakery works offline.')
 const r=await fetch('/bakery',{signal:AbortSignal.timeout?.(payload?15000:5000),...payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)} :{cache:'no-store',headers:receipt?{'X-Cake-Receipt':receipt}:{}}})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('The bakery is unavailable. Please try again.')
 const res=await r.json()
 if(!r.ok)throw Object.assign(Error(res.error),{status:r.status})
 return res
}
// Retry only a safe read at startup. Never replay a send or a claim.
let lastRead=0
async function check(retries=0,receipt){
 if(offline)return
 const read=++lastRead
 for(let attempt=0;attempt<=retries;attempt++){
  try{
   const r=await api(undefined,receipt)
   if(read!==lastRead)return
   mail=r.mine;hasGift=r.gift;waiting=r.waiting;offlineError='';badge()
   return r
  }catch(e){
   if(read!==lastRead)return
   offlineError=e.message
   if(attempt===retries||(e.status&&e.status<500&&e.status!==429))return
   const delay=(450+Math.random()*1050)*2**attempt
   await new Promise(resolve=>setTimeout(resolve,delay))
  }
 }
}
function expireWin(){
 current.expired=true
 showWin()
 if(dlg.open&&$('heading').textContent==='Ready to send?'){
  const prev=document.activeElement
  const field=prev?.id==='location'?'location':prev?.id==='note-draft'?'note-draft':null
  const caret=prev?.selectionStart
  $('send').onclick()
  if(field){$(field)?.focus();$(field)?.setSelectionRange(caret,caret)}
 }
 toast('This win has moved on. You can still save your cake.')
}
// Keep only an unconfirmed attempt in memory. Never retry a POST automatically.
const attempts=new Map()
async function request(btn,payload,success){
 if(pendingRequest)return
 pendingRequest=true;btn.disabled=true;$('close').disabled=true
 const err=btn.errorMessage??=small('')
 err.role='alert';err.textContent='';btn.after(err);bodyEl.inert=true
 const kind=payload.action
 try{
  if(opening)await opening
  if(kind==='send'||kind==='share'){
   const contents=JSON.stringify(payload)
   if(attempts.get(kind)?.contents!==contents)attempts.set(kind,{contents,id:crypto.randomUUID()})
   payload.requestId=attempts.get(kind).id
   if(kind==='send')saveDraft(payload.requestId)
  }
  const result=await api(payload)
  attempts.delete(kind)
  if(kind==='send')clearDraft()
  if(kind==='claim'){hasGift=false;badge()}
  await check()
  success(result)
 }
 catch(e){
  btn.disabled=false
  if(e.status&&e.status<500){attempts.delete(kind);if(kind==='send')saveDraft()}
  if(e.status===409&&payload.action==='send'&&payload.id&&payload.id===current.id){
   expireWin()
  }else if(e.status===409&&payload.action==='claim'){
   hasGift=false;badge()
   modal('Already opened',p('Someone else just opened that cake.'),action('Back to My cakes',mailbox))
  }else{err.textContent=attempts.has(kind)?'Couldn’t confirm. Retry here or check My cakes.':e.message}
 }
 finally{
  bodyEl.inert=false;pendingRequest=false;$('close').disabled=false
  if(btn.isConnected&&!btn.disabled)btn.focus()
 }
}
dlg.oncancel=e=>{if(pendingRequest)e.preventDefault()}
// Store a single unfinished cake on this device, never the private note or a submitted win.
const draftKey=w=>w.id?'win:'+w.id:w.gift?'gift':'practice:'+w.win
// A background tab may finish loading after another tab has saved a newer draft.
let revision
function clearDraft(){
 if(revision&&store.get('draft',null)?.revision===revision)store.set('draft',null)
 revision=null
}
function saveDraft(receipt){
 if(current.loading||current.done||(!dirty&&!receipt))return
 revision=Date.now()+'-'+Math.random()
 store.set('draft',{key:draftKey(current),win:current.win,design:d,receipt,revision,anchors:d.items.map(item=>anchors.get(item))})
}
function reset(win,recover=false){
 if(!current.loading)close()
 renewAfter=Date.now()+4*60000
 leaveEdit();pos=[120,86];$('studio').inert=false;current=win;d=initial();stack=[];ahead=[];dirty=false;tab='shape';pick=0;noteDraft=winDraft='';locationDraft=null;lastEdit=Date.now()
 const stored=recover?store.get('draft',null):null
 if(!recover)clearDraft()
 if(stored){
  try{
   const {design}=decodeTicket(encodeTicket(stored.win,stored.design))
   if(!design)throw Error()
   if(stored.key===draftKey(win)){
    d=design;dirty=true
    tab=d.items.length?'toppings':d.msg?'icing':'shape'
    d.items.forEach((item,i)=>{
     const ref=stored.anchors?.[i],pt=ref?.item
     if(Number.isInteger(ref?.shape)&&shapeNames[ref.shape]&&Array.isArray(pt)&&pt[0]===item[0]&&pt[3]===item[3]&&
        Number.isInteger(pt[1])&&Number.isInteger(pt[2])&&shapeInside(ref.shape,pt[1],pt[2]))anchors.set(item,ref)
    })
    revision=stored.revision;if(!revision)saveDraft();toast('Your unfinished cake is back!')
   }
   else{saveLocal({win:stored.win},design);store.set('draft',null);toast('Your previous cake is saved in My cakes.')}
  }catch{}
 }
 showWin();paintAll();tray()
}
function disconnected(recover){
 const saved=recover&&store.get('draft',null)
 if(saved?.key==='gift')reset(surprise(),true)
 else if(saved?.key?.startsWith('win:'))reset({id:saved.key.slice(4),win:saved.win},true)
 else reset({win:examples[ex=(ex+1)%examples.length]},recover)
 toast(saved?'Connection lost. Your draft is here.':'Offline. Tap shuffle to reconnect.')
}
async function next(ticket=current.id||'',recover=false){
 if(offline){reset({win:examples[ex=(ex+1)%examples.length]});return}
 current={loading:true,win:'Finding a stranger…'};showWin();if(!recover)close();$('studio').inert=true
 try{
 const r=await api({action:'match',id:ticket})
 reset(r.match||surprise(),recover)
 }catch(e){
 disconnected(recover)
 }
}
async function start(){
 if(offline){
 $('ask').textContent='Offline bakery';$('share').textContent='Make a win or open a code'
 reset({win:examples[0]},true);return
 }
 $('studio').inert=true
 const saved=store.get('draft',null)
 const read=()=>check(1,saved?.receipt)
 // Serialize the initial cookie-setting read across simultaneously opened tabs.
 try{opening=globalThis.navigator?.locks?.request('bakery-start',read).catch(read)??read()}
 catch{opening=read()}
 const state=await opening
 opening=null
 if(!state)return disconnected(true)
 if(state.confirmed&&state.confirmed===saved?.receipt){
  revision=saved.revision;clearDraft()
  toast('Your cake was sent. Find it in My cakes.')
 }
 if(!state.resume&&(!state.waiting||store.get('draft',null)?.key==='gift')){reset(surprise(),true);return}
 await next('',true)
}
const hasDraft=()=>noteDraft.trim()||winDraft.trim()||locationDraft?.trim()
function changeWin(){
 if(!dirty&&!hasDraft()&&!current.id){beep();next();return}
 const choices=[p(hasDraft()?'Your cake and draft will be cleared.':dirty?'Your current decorations will be cleared.':'Ready to bake for someone else?'),action('Another stranger',()=>next()),button('Keep decorating',close,'link')]
 if(current.id&&!current.expired){
 const flag=button('Report win',()=>request(flag,{action:'report',id:current.id},()=>next()),'link')
 choices.push(flag)
 }
 modal('Switch wins?',...choices)
}
$('next').onclick=changeWin
function share(){
 const [wrap,input]=field('Your win','i finally went to a movie alone!',70,current.done?winDraft:'')
 const location=locationPicker()
 const submit=action(offline?'Make a win code':'Share my win',()=>{
 const win=input.value.trim().replace(/\s+/g,' ')
 if(!win||!location.commit())return
 if(offline){ticket(win,null,'',location.value);return}
 request(submit,{action:'share',win,place:location.value},()=>{
 modal('Win shared!',p('Your cake will appear in My cakes.'),action('Keep baking',close))
 })
 })
 input.oninput=()=>{submit.disabled=!input.value.trim()}
 input.oninput()
 const parts=[wrap,location,small(offline?'Send your code to another player with this game. Live matching needs the hosted bakery.':'A stranger will see your win and the location you choose.'),submit]
 if(offline){
 parts.push(button('Open a code',openTicket,'link'),button('Bake for this win',()=>{if(input.value.trim())reset({win:input.value.trim(),custom:true});else input.focus()},'link'))
 }
 modal(offline?'Trade with a friend':'What are we celebrating?',...parts)
 input.focus()
}
$('share').onclick=share
function saveLocal(w,design,note='',sender_place=''){
 const c={win:w.win,cake:JSON.stringify(design),note,sender_place,local:true}
 scrap=[c,...store.get('cakes',scrap).filter(x=>x.cake!==c.cake||x.win!==c.win)].slice(0,30);store.set('cakes',scrap)
}
function confetti(){
 const shower=node('div','shower');bodyEl.append(shower)
 for(let i=0;i<24;i++){
 const a=node('span','confetti');a.style.left=Math.random()*100+'%';a.style.background=['#ffd155','#ff6c9f','#91ccee','#a08cfd'][i%4]
 shower.append(a)
 if(a.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)a.animate([{transform:'translateY(-5px)'},{transform:'translateY(500px) rotate(420deg)',opacity:0}],{duration:1100+Math.random()*700,fill:'forwards'})
 else a.remove()
 }
}
function finished(result={},place=''){
 const design=d,win=current.win,card=keepsake(win,design,place),gift=current.gift,live=!!((current.id&&!current.expired)||gift),note=noteDraft.trim()
 if(!live)saveLocal(current,d,note,place)
 let message=gift?'Your cake is ready for the next stranger.':live?'Your cake is waiting in their collection.':'Your cake is saved on this device.'
 if(result.shared){message+=' Your win is in line for another baker.';winDraft=''}
 else if(live&&winDraft.trim())message+=' Your win wasn’t added because you already have five waiting.'
 const summary=node('div')
 card.classList.add('mini')
 summary.append(card,small(message))
 const parts=[summary,action(offline?'Bake another':'Bake for another stranger',()=>next()),button('Save image',()=>download(card),'link')]
 if(offline)parts.splice(1,0,button('Get cake code',()=>ticket(win,design,note,place)))
 if(!result.shared&&(live||current.expired&&winDraft.trim()))parts.push(button('Share my own win',share,'link'))
 dirty=false;clearDraft();current={win,done:true};showWin();$('send').lastChild.textContent=offline?'Bake another':'Bake for another'
 modal(gift?'Cake boxed up!':live?'Cake delivered!':'Cake complete!',...parts)
 confetti()
}
$('send').onclick=()=>{
 if(current.done){next();return}
 const live=(current.id&&!current.expired)||current.gift;lastEdit=Date.now()
 const review=node('div','cake-review'),picture=canvas(480,400)
 render(picture,d)
 picture.setAttribute('aria-hidden','true')
 const caption=node('div')
 caption.append(small(current.gift?'For the next stranger':live?'Celebrating':'Your cake'),node('strong','',current.win))
 review.append(picture,caption)
 const [noteWrap,note]=field('Add a note (optional)','so happy for you ♡',160,noteDraft)
 note.id='note-draft'
 note.oninput=()=>{noteDraft=note.value;lastEdit=Date.now()}
 const [ownWrap,own]=field('Your win (optional)','i ran my first mile!',70,winDraft)
 own.oninput=()=>{winDraft=own.value;lastEdit=Date.now()}
 const location=locationPicker(true)
 const send=action(live?'Send cake':'Save cake',()=>{
 if(!location.commit())return
 if(!live){finished({},location.value);return}
 request(send,{action:'send',id:current.id||'',cake:d,place:location.value,note:noteDraft.trim(),win:winDraft.trim()},result=>finished(result,location.value))
 })
 const parts=[review,noteWrap,location]
 if(live)parts.push(ownWrap)
 if(current.expired)parts.push(small(winDraft.trim()?'Save this cake, then choose Share my own win to post your draft.':'This win is no longer available. Save the cake and note on this device.'))
 else if(!live)parts.push(small(offline?'Offline edition. Save this cake and share its code.':'Save this cake on this device.'))
 const links=node('div','review-links')
 links.append(button('Keep decorating',close,'link'),button('Save image',()=>{if(location.read())download(keepsake(current.win,d,location.value))},'link'))
 parts.push(send,links)
 modal(current.expired?'Save your cake?':live?'Ready to send?':'Box up your cake',...parts)
}
// Reconstruct a short reveal from the saved decorations. The finished card
// stays intact for saving, even if the player downloads mid-reveal.
function revealCard(card,design){
 if(typeof requestAnimationFrame!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches||
    !(design.items.length||card.icingSpan||design.trim))return {stage:card}
 const stage=node('div','reveal'),overlay=canvas(960,800)
 overlay.setAttribute('aria-hidden','true')
 overlay.hidden=true
 const play=()=>{
  stopReveal?.()
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){replay.hidden=true;return}
  const scene=canvas(960,800),ctx=overlay.getContext('2d')
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(card,0,0)
  paint(scene,{...design,items:[],trim:false})
  // The middle of the card contains the cake, between the caption and credit.
  const redraw=()=>ctx.drawImage(scene,0,184,960,568,0,184,960,568)
  redraw()
  overlay.hidden=false
  const count=design.items.length,first=design.trim?320:140
  const interval=Math.min(160,1050/Math.max(1,count))
  const pipe=first+count*interval+140
  let frame,start,trimmed=false,placed=0
  const finish=()=>{
   cancelAnimationFrame(frame)
   overlay.hidden=true
   stopReveal=null
  }
  stopReveal=finish
  function tick(now){
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){replay.hidden=true;finish();return}
   start??=now
   const elapsed=now-start
   if(elapsed>=pipe+(card.icingSpan?640:0)){finish();return}
   if(design.trim&&!trimmed&&elapsed>=160){
    paint(scene,{...design,items:[]});trimmed=true;redraw()
   }
   const target=Math.min(count,1+Math.floor((elapsed-first)/interval))
   if(target>placed){
    use(scene);g.save();g.scale(4,4)
    while(placed<target)drawTopping(design.items[placed++])
    g.restore()
    redraw()
   }
   if(card.icingSpan&&elapsed>pipe){
    const [x,width]=card.icingSpan,w=Math.ceil(width*(elapsed-pipe)/640)
    ctx.drawImage(card,x,184,w,568,x,184,w,568)
   }
   frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
 }
 const replay=pic(button('Replay',play,'replay'),'Reset',16)
 replay.setAttribute('aria-label','Replay cake decorating')
 stage.append(card,overlay,replay)
 return {stage,play}
}
function view(m){
 if(!m.cake){
 const cancel=button('Withdraw win',()=>request(cancel,{action:'remove',id:m.id},mailbox),'link')
 modal('Waiting for a baker',p(m.win),small('Your cake will appear here when it’s ready.'),cancel);viewingWin=m.id;return
 }
 const firstOpen=fresh(m)
 if(firstOpen){seen=[eventKey(m),...store.get('seen',seen)].slice(0,250);store.set('seen',seen);badge()}
 const design=JSON.parse(m.cake),c=keepsake(m.win,design,m.sender_place)
 const {stage,play}=revealCard(c,design),parts=[stage]
 if(m.sender_place)parts.push(small('Baked in '+placeText(m.sender_place)))
 if(m.note)parts.push(node('p','letter',m.note))
 if(offline)parts.push(button('Get cake code',()=>ticket(m.win,design,m.note,m.sender_place)))
 if(m.mine&&!m.thanked){
 const thank=action('Send a thank-you slice',()=>request(thank,{action:'thank',id:m.id},()=>view({...m,thanked:1})));parts.push(thank)
 }
 if(m.thanked){let n=canvas(22,22);use(n);slice(2,2);n.style.cssText='margin:auto;width:58px';parts.push(n,small(m.mine?'You sent a thank-you slice!':'Your stranger sent a slice back!'))}
 parts.push(button('Save image',()=>download(c)))
 if(m.mine){
 const flag=button('Report and hide cake',()=>request(flag,{action:'report',id:m.id},mailbox),'link');parts.push(flag)
 }
 parts.push(button('Back to My cakes',mailbox,'link'))
 const sliceBack=firstOpen&&!m.mine&&m.thanked
 modal(m.local?'Saved cake':m.mine?'A cake for you!':sliceBack?'A slice for you!':'Sent cake',...parts)
 if(firstOpen&&m.mine)play?.()
 if(sliceBack)confetti()
}
function openGift(){
 const open=action('Unwrap cake',()=>request(open,{action:'claim'},r=>{view(r.gift);confetti()}))
 modal('A surprise for you!',pic(node('i'),'Gift',100),p('A stranger decorated this cake for whoever opens it first.'),open)
}
// Unopened cakes stay wrapped until their recipient has seen them.
function cakePreview(m,pending){
 if(!m.cake||m.mine&&fresh(m))return null
 const thumb=canvas(196,150)
 thumb.className='cake-thumb'
 thumb.setAttribute('aria-hidden','true')
 const draw=()=>{
  try{
   const scene=canvas(240,200)
   render(scene,JSON.parse(m.cake))
   thumb.getContext('2d').drawImage(scene,22,39,196,150,0,0,196,150)
  }catch{thumb.replaceWith(icon('Gift',40))}
 }
 if(typeof IntersectionObserver==='function')pending.set(thumb,draw)
 else draw()
 return thumb
}
async function mailbox(){
 modal('My cakes',p('Opening the cake box…'))
 await (opening||check())
 if(!dlg.open||$('heading').textContent!=='My cakes')return
 renderMailbox()
}
function renderMailbox(){
 scrap=store.get('cakes',scrap)
 const parts=[]
 if(offline)parts.push(small('Offline edition · Saved on this device.'),button('Open a code',openTicket))
 else if(offlineError)parts.push(small(offlineError))
 if(hasGift)parts.push(action('Open a surprise cake',openGift))
 if(!hasGift&&!offlineError&&!mail.length&&!scrap.length)parts.push(p('Your cake box is empty.'),small(offline?'Finish a cake to save it here.':'Share a win. When someone bakes for you, open it here in this browser.'))
 const pending=new Map()
 const row=(m,text)=>{
 const b=button('',()=>view(m.local?m:mail.find(x=>x.id===m.id)||m),'order'),s=node('span','',m.win)
 s.prepend(small((fresh(m)?'New! · ':'')+text))
 const art=node('i','order-art')
 art.append(cakePreview(m,pending)||icon(m.cake?'Gift':'Mail',40))
 b.append(art,s);parts.push(b)
 }
 for(const m of mail.filter(m=>m.mine))row(m,m.cake?'From '+placeText(m.sender_place):'Waiting for a baker')
 parts.push(action(offline?'Make a win code':'Share a win',share))
 for(const m of mail.filter(m=>!m.mine))row(m,m.thanked?'A slice came back!':m.kind==='gift'?'Surprise cake':'Sent to '+placeText(m.origin))
 if(scrap.length){parts.push(small('Saved on this device'));scrap.forEach(m=>row(m,'Saved cake'))}
 modal('My cakes',...parts)
 // A collection can have 100 entries. Paint just the visible rows and the next few.
 if(pending.size){
  cakeObserver=new IntersectionObserver((entries,observer)=>{
   for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue
    observer.unobserve(target)
    pending.get(target)?.()
    pending.delete(target)
   }
  },{root:dlg,rootMargin:'120px'})
  for(const thumb of pending.keys())cakeObserver.observe(thumb)
 }
}
$('mail').onclick=mailbox
$('help').onclick=()=>modal('How to play',p('Decorate a cake for someone’s win. Add a note if you like.'),p(offline?'Use a win code to bake for a friend. They can open your cake code under My cakes. This edition has no live queue.':'No one waiting? Your cake goes to the next stranger.'),p(offline?'Practice cakes stay on this device.':'Share your own win, then check My cakes in this browser. Send a slice back as thanks.'),small('Tap any topping to edit it. Drag it or tap a new spot to move it. Use shuffle to switch or report a win.'),action('Let’s bake!',close))
start()
if(!offline){
 globalThis.addEventListener?.('storage',e=>{
  if(e.key==='bakery:seen'){seen=store.get('seen',[]);badge()}
 })
 $('share-site').hidden=false
 $('share-site').onclick=async()=>{
  const url=location.origin+'/'
  try{if(navigator.share){await navigator.share({title:'A Cake for a Stranger',text:'Celebrate a stranger’s win.',url});return}}catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);toast('Bakery link copied!')}catch{
   const link=node('input');link.value=url;link.readOnly=true;link.setAttribute('aria-label','Bakery link')
   modal('Invite a friend',p('Copy this link and send it to someone.'),link,button('Close',close,'link'));link.focus();link.select()
  }
 }
 // Scatter visible tabs over time, skip hidden pages and back off on failures.
 let failures=0
 function schedule(){
  const idle=Date.now()-lastEdit>5*60000
  const interval=(idle?90:35)+Math.random()*(idle?30:15)
  setTimeout(refresh,Math.min(240,interval*2**failures)*1000)
 }
 async function refresh(){
  try{
   if(document.hidden||pendingRequest||current.loading)return
   const round=current
   const previous=mail,hadGift=hasGift
   const state=await check()
   if(!state){failures=Math.min(3,failures+1);return}
   if(round!==current||pendingRequest)return
   if(dlg.open&&$('heading').textContent==='My cakes'&&
      (hadGift!==hasGift||previous.length!==mail.length||mail.some((m,i)=>m.id!==previous[i].id||!!m.cake!==!!previous[i].cake||m.thanked!==previous[i].thanked))){
    const scroll=dlg.scrollTop
    renderMailbox()
    dlg.scrollTop=scroll
   }
   if(dlg.open&&viewingWin){
    const arrived=mail.find(m=>m.id===viewingWin)
    if(arrived?.cake)view(arrived)
    else if(!arrived)renderMailbox()
   }
   const ticket=current.id
   if(ticket&&!current.expired){
    if(!state.resume||state.reservation&&state.reservation!==ticket)expireWin()
    else if(Date.now()>=renewAfter&&Date.now()-lastEdit<3*60000){
     const r=await api({action:'renew',id:ticket})
     if(round!==current||pendingRequest)return
     if(!r.renewed)expireWin()
     else renewAfter=Date.now()+4*60000
    }
   }
   failures=0
   if(current.gift&&!dirty&&!store.get('draft',null)&&!hasDraft()&&!dlg.open&&waiting&&!gesture&&!$('studio').contains(document.activeElement))await next('')
  }catch{failures=Math.min(3,failures+1)}finally{schedule()}
 }
 schedule()
}

function encodeTicket(win,c,note="",origin=""){
 const json=JSON.stringify([win,c?[c.flavor,c.trim,c.msg,c.color,c.items.flatMap(t=>t.slice(0,3)),...(c.icingPos||c.items.some(t=>t.length===4)?[c.shape??0,c.items.map(t=>t[3]??2),...(c.icingPos?[c.icingPos]:[])]:c.shape===undefined?[]:[c.shape])]:null,note,origin])
 return 'CAKE1-'+btoa(Array.from(new TextEncoder().encode(json),n=>String.fromCharCode(n)).join(''))
}
function decodeTicket(text){
 const s=text.trim()
 if(!s.startsWith('CAKE1-')||s.length>5000)throw Error()
 const [win,a,note="",origin=""]=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.slice(6)),x=>x.charCodeAt(0))))
 if(typeof win!=='string'||!win.trim()||win.length>70)throw Error()
 if(!validPlace(origin)||typeof note!=='string'||note.length>160)throw Error();if(!a)return {win,ticket:true,origin}
 const [flavor,trim,msg,color,flat,shape,sizes,icingPos]=a
 if(icingPos!==undefined&&(!Array.isArray(icingPos)||icingPos.length!==2||!icingPos.every(Number.isInteger)||icingPos[0]<50||icingPos[0]>190||icingPos[1]<58||icingPos[1]>153))throw Error()
 if(shape!==undefined&&(!Number.isInteger(shape)||!shapeNames[shape]))throw Error()
 if(!Number.isInteger(flavor)||!flavors[flavor]||!Number.isInteger(color)||!inks[color]||typeof trim!=='boolean'||typeof msg!=='string'||msg.length>33||msg.split('\n').length>2||!Array.isArray(flat)||flat.length>192||flat.length%3||!flat.every(Number.isInteger))throw Error()
 if(sizes!==undefined&&(!Array.isArray(sizes)||sizes.length!==flat.length/3||!sizes.every(n=>Number.isInteger(n)&&n>=0&&n<=4)))throw Error()
 const items=[]
 for(let k=0;k<flat.length;k+=3){
 const [i,x,y]=flat.slice(k,k+3)
 if(!toppings[i]||x<50||x>190||y<58||y>153)throw Error()
 const size=sizes?.[k/3]??2
 items.push(size===2?[i,x,y]:[i,x,y,size])
 }
 return {win,note,origin,design:{flavor,trim,msg,color,items,...(shape===undefined?{}:{shape}),...(icingPos?{icingPos}:{})}}
}
function ticket(win,design,note="",origin=place){
 const box=node('textarea');box.readOnly=true;box.rows=3;box.value=encodeTicket(win,design,note,origin);box.setAttribute('aria-label','Bakery code')
 const copy=action('Copy code',async()=>{
 box.focus();box.select()
 try{await navigator.clipboard.writeText(box.value);copy.textContent='Copied!'}catch{copy.textContent=document.execCommand?.('copy')?'Copied!':'Select and copy the code above'}
 })
 modal(design?'A cake to go':'Your bakery ticket',p(design?'Send this code to the person you baked for.':'Send this code to a friend so they can bake for your win.'),box,small('They can paste it into My cakes → Open a code in their copy of the game. Anyone with the code can read it.'),copy,button('Back to My cakes',mailbox,'link'))
}
function openTicket(){
 const field=node('textarea');field.placeholder='CAKE1-…';field.rows=3;field.setAttribute('aria-label','Bakery code')
 const info=small('Paste a win or cake code from another baker.')
 modal('Open a code',field,info,action('Open',()=>{
 let item
 try{item=decodeTicket(field.value)}catch{info.textContent='That code looks incomplete. Copy everything starting with CAKE1-.';return}
 if(item.design){saveLocal({win:item.win},item.design,item.note,item.origin);view(scrap[0])}
 else modal('A win to celebrate',p(item.win),small('From '+placeText(item.origin)),small('Starting a cake will clear your current decorations.'),action('Bake this cake',()=>reset(item)),button('Back to My cakes',mailbox,'link'))
 }))
 field.focus()
}
