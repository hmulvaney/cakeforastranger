// A selection belongs to this editing session only. The design, undo stack,
// saved draft and postcard contain just the toppings themselves.
let selected=-1,swapping=false,gesture=null,ignoreClick=false
const centerAt=(el,x,y)=>{el.style.left=x/2.4+'%';el.style.top=y/2+'%'}
function highlight(item){
 const ring=$('selection')
 ring.hidden=!item
 if(!item)return
 const [id,x,y,size]=item,r=Math.max(9,topRadius(id,size)+2)
 centerAt(ring,x,y)
 ring.style.width=r/1.2+'%';ring.style.height=r+'%'
}
function leaveEdit(){
 if(gesture){
  ignoreClick=true
  $('mouse').style.opacity=''
  if(gesture.moved)paintAll()
 }
 selected=-1;swapping=false;gesture=null
 highlight(null);$('mouse').hidden=true;$('cake').style.cursor='crosshair'
}
function editAt(index){
 if(!d.items[index])return
 selected=index;tab='toppings';swapping=false;cursor.hidden=true
 pos=d.items[index].slice(1,3)
 highlight(d.items[index]);tray()
}
function finishEdit(){leaveEdit();tray()}
function hitTopping([x,y],touch=false){
 // Prefer the closest center. Stacked objects break ties in paint order.
 let hit=-1,best=Infinity
 const min=(touch?16:10)*240/cake.getBoundingClientRect().width
 for(let j=d.items.length-1;j>=0;j--){
  const [id,X,Y,s]=d.items[j],dist=Math.hypot(X-x,Y-y)
  if(dist<=Math.max(min,topRadius(id,s))&&dist<best){hit=j;best=dist}
 }
 return hit
}
function updateItem(item){
 const previous=d.items[selected]
 if(!previous)return
 const ref=anchors.get(previous)
 if(ref&&previous[1]===item[1]&&previous[2]===item[2]){
  anchors.set(item,{shape:ref.shape,edited:true,item:[item[0],ref.item[1],ref.item[2],...item.slice(3)]})
 }
 const items=d.items.slice();items[selected]=item
 change({items});highlight(item);pos=item.slice(1,3)
}
function moveItem(p){
 if(!inside(p)||selected<0)return
 const [id,x,y,...rest]=d.items[selected]
 if(x===p[0]&&y===p[1])return false
 updateItem([id,...p,...rest]);return true
}
function resizeItem(step){
 const [id,x,y,s=2]=d.items[selected],size=s+step
 if(size<0||size>4)return
 updateItem(size===2?[id,x,y]:[id,x,y,size]);beep(440+size*65);tray()
}
function removeItem(){
 if(selected<0)return
 const items=d.items.filter((_,i)=>i!==selected)
 leaveEdit();change({items});beep(290);tray()
}
// Use the same origin and scale as sprite(). Candles are taller than they
// are wide, and an odd-width sprite extends one pixel farther to the right.
const footprints=toppings.map((name,id)=>{
 const rows=sprites[name].split('/')
 const w=Math.max(...rows.map(r=>r.length)),h=rows.length
 const left=Math.floor(w/2),top=Math.floor(h/2)
 const bounds=name==='Sprinkles'?[6,8,4,7]:[left,w-left,top,h-top]
 return sizeScale.map(s=>bounds.map(n=>n*s*spriteScale(id)))
})
function boundsOf([id,x,y,size=2]){
 const [l,r,t,b]=footprints[id][size]
 return [x-l,x+r,y-t,y+b]
}
function overlaps([l,r,t,b],[L,R,T,B]){
 return l<R+1&&r>L-1&&t<B+1&&b>T-1
}
// Find the nearest open position, favoring the same face of the cake.
function nearby(item,shape,others){
 const [id,x,y,size=2]=item
 const [l,r,t,b]=footprints[id][size]
 const boxes=others.map(boundsOf)
 const box=[x-l,x+r,y-t,y+b]
 if(!boxes.some(other=>overlaps(box,other)))return [x,y]
 const edges=cakeEdges[shape],side=y>edges[x]?.[1]+1
 let best,score=Infinity
 for(let u=51;u<190;u++){
  if((u-x)**2>=score||!edges[u])continue
  const [rear,lip]=edges[u]
  const lo=Math.max(58,Math.ceil(rear+t*.6)),hi=Math.min(153,Math.floor(lip+35-b))
  if(!edges[Math.round(u-l*.75)]||!edges[Math.round(u+r*.75)])continue
  const blocked=boxes.filter(([L,R])=>u-l<R+1&&u+r>L-1)
  for(let v=lo;v<=hi;v++){
   const penalty=(u-x)**2+(v-y)**2+(side===(v>lip+1)?0:900)
   if(penalty>=score||blocked.some(([,,T,B])=>v-t<B+1&&v+b>T-1))continue
   best=[u,v];score=penalty
  }
 }
 return best
}
function copyItem(){
 if(selected<0||d.items.length>=64)return
 const item=d.items[selected],spot=nearby(item,d.shape??0,d.items)
 if(!spot)return toast('Make room for another topping.')
 change({items:[...d.items,[item[0],...spot,...item.slice(3)]]});beep();editAt(d.items.length-1)
}
function editPanel(area){
 const [id,,,s=2]=d.items[selected],count=d.items.length
 const header=node('div','edit-head')
 const cycle=step=>editAt((selected+step+count)%count)
 const prev=named(button('‹',()=>cycle(-1)),'Previous topping'),next=named(button('›',()=>cycle(1)),'Next topping')
 prev.disabled=next.disabled=count===1
 const name=pic(node('span','edit-name',toppings[id]),toppings[id],32)
 name.append(node('span','edit-index',(selected+1)+'/'+count))
 name.setAttribute('aria-live','polite')
 header.append(prev,name,next)
 const scale=node('div','edit-size')
 const shrink=named(button('−',()=>resizeItem(-1)),'Make smaller'),grow=named(button('+',()=>resizeItem(1)),'Make larger')
 shrink.disabled=s===0;grow.disabled=s===4
 const size=node('span','', ['Tiny','Small','Medium','Large','Extra large'][s]);size.setAttribute('aria-live','polite')
 scale.append(shrink,size,grow)
 const actions=node('div','edit-actions')
 const copy=button('Copy',copyItem);copy.disabled=count>=64
 actions.append(button('Swap',()=>{swapping=true;tray()}),copy,button('Delete',removeItem,'remove-one'),button('Done',finishEdit,'edit-done'))
 area.append(header,scale,actions)
}
function previewTopping(item){
 const [id,x,y,s]=item
 const temp=canvas(192,192);use(temp);g.scale(4,4);drawTopping([id,24,24,s])
 cursor.dataset.pick="";cursor.replaceChildren(temp);cursor.hidden=false;centerAt(cursor,x,y)
}
function updateIcingTools(){
 const hint=$('icing-hint'),center=$('center-icing')
 if(!hint||!center)return
 hint.textContent=icingFrame?'Drag text or tap the cake':'Write in icing'
 center.hidden=!icingFrame
 center.disabled=!d.icingPos
}
function hitIcing([x,y],touch=false){
 if(!icingFrame)return false
 const pad=(touch?8:4)*240/cake.getBoundingClientRect().width
 return icingFrame.layers.some(row=>Math.abs(x-icingFrame.x)<=row.rx+pad&&Math.abs(y-icingFrame.y-row.offset)<=row.ry+pad)
}
function moveIcing(point){
 const [x,y]=fitIcing(icingFrame,point)
 if(x===icingFrame.x&&y===icingFrame.y)return
 change({icingPos:x===120&&y===icingFrame.middle?null:[x,y]})
}
function previewIcing(a,p){
 if(!a.base){
  // Reuse the sculpted letters and cake while dragging. Commit only on drop.
  a.base=canvas(cake.width,cake.height)
  render(a.base,{...d,msg:''})
  cursor.hidden=true;highlight(null)
 }
 const {x,y}=a.frame
 a.dest=fitIcing(a.frame,[x+p[0]-a.p[0],y+p[1]-a.p[1]])
 const ctx=cake.getContext('2d')
 ctx.drawImage(a.base,0,0)
 drawIcing(ctx,a.frame,...a.dest)
}
function dropPoint(a,p){
 const [,x,y]=d.items[a.hit]
 return [x+p[0]-a.p[0],y+p[1]-a.p[1]]
}
function bindEditor(){
 cake.onpointerdown=e=>{
  if(e.button!==0||e.isPrimary===false||gesture)return
  ignoreClick=false
  const p=coords(e),touch=e.pointerType==='touch',hit=hitTopping(p,touch)
  const text=hitIcing(p,touch)&&(tab==='icing'||hit<0)
  if(!text&&(hit<0||tab==='icing'&&icingFrame))return
  gesture={id:e.pointerId,hit,p,x:e.clientX,y:e.clientY,moved:false,frame:text?icingFrame:null}
  cake.setPointerCapture?.(e.pointerId)
 }
 cake.onpointermove=e=>{
  const p=coords(e),a=gesture
  if(!a){if(e.pointerType==='mouse')hover(p);return}
  if(a.id!==e.pointerId)return
  const item=d.items[a.hit]
  if(!a.moved){
   if(Math.hypot(e.clientX-a.x,e.clientY-a.y)<5)return
   a.moved=true;cake.style.cursor='grabbing'
   if(a.frame)return previewIcing(a,p)
   render(cake,{...d,items:d.items.filter((_,i)=>i!==a.hit)})
   previewTopping(item)
  }
  if(a.frame)return previewIcing(a,p)
  const q=dropPoint(a,p),valid=inside(q)
  centerAt(cursor,...q);cursor.style.opacity=valid?'1':'.4'
  highlight(valid?[item[0],...q,item[3]]:null)
 }
 function end(e,cancel=false){
  const a=gesture
  if(!a||a.id!==e.pointerId)return
  if(!cancel&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>=5)a.moved=true
  gesture=null;ignoreClick=true;cursor.hidden=true;cursor.style.opacity='';cake.style.cursor='crosshair'
  if(a.frame){
   if(cancel){paintAll();highlight(d.items[selected]);return}
   leaveEdit()
   if(a.moved){
    previewIcing(a,coords(e))
    moveIcing(a.dest)
   }
   if(tab!=='icing'){tab='icing';tray()}
   return
  }
  // A fast flick can end well beyond the last pointermove.
  const drop=a.moved&&!cancel?dropPoint(a,coords(e)):null
  if(cancel||(drop&&!inside(drop))){
   paintAll();highlight(d.items[selected])
   if(!cancel)toast('Drop on the cake to move it.')
   return
  }
  if(drop){
   selected=a.hit
   if(moveItem(drop))beep(510);else paintAll()
  }
  editAt(a.hit)
 }
 cake.onpointerup=e=>end(e)
 cake.onpointercancel=cake.onlostpointercapture=e=>end(e,true)
 cake.onpointerleave=cake.onblur=()=>{if(!gesture)cursor.hidden=true}
 cake.onclick=e=>{
  if(ignoreClick){ignoreClick=false;return}
  const p=coords(e),hit=hitTopping(p)
  if(!inside(p)&&hit<0){if(selected>=0)finishEdit();return}
  if(icingFrame&&tab==='icing')return moveIcing(p)
  if(hit>=0)return editAt(hit)
  if(selected>=0)return moveItem(p)
  if(tab!=='toppings'){tab='toppings';tray();return}
  addTopping(p)
 }
 cake.onkeydown=e=>{
  if(gesture)return
  const key=e.key
  if((e.ctrlKey||e.metaKey)&&key.toLowerCase()==='z'){
   e.preventDefault();if(e.shiftKey)historyStep(ahead,stack);else historyStep(stack,ahead);return
  }
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
  if((key==='['||key===']')&&d.items.length){
   e.preventDefault();editAt(selected<0?d.items.length-1:(selected+(key==='['?-1:1)+d.items.length)%d.items.length);return
  }
  if(selected>=0){
   if(key==='Delete'||key==='Backspace'){e.preventDefault();removeItem();return}
   if(['Escape','Enter',' '].includes(key)){e.preventDefault();finishEdit();return}
  }
  const movingText=tab==='icing'&&icingFrame
  const step=e.shiftKey||(!movingText&&selected<0)?4:1
  const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[key]
  if(delta){
   e.preventDefault()
   if(movingText)return moveIcing([icingFrame.x+delta[0],icingFrame.y+delta[1]])
   const origin=selected<0?pos:d.items[selected].slice(1,3),p=origin.map((n,i)=>n+delta[i])
   if(selected>=0)moveItem(p)
   else{
    if(tab!=='toppings'){tab='toppings';tray()}
    hover(inside(p)?p:inside(pos)?pos:[120,86])
   }
  }
  if([' ','Enter'].includes(key)){
   e.preventDefault();if(movingText)return;const hit=hitTopping(pos);if(hit>=0)editAt(hit);else addTopping(pos)
  }
 }
}

// Twelve corresponding positions, clockwise from the back. Each decoration
// can be changed or removed independently without losing the rest of a border.
const borderSpots=[
 [[0,68],[25,70],[44,75],[62,89],[44,103],[25,108],[0,110]],
 [[18,71],[42,70],[60,79],[43,92],[26,99],[9,107]],
 [[0,66],[26,73],[54,82],[36,91],[36,109],[18,105],[0,105]],
 [[0,69],[26,69],[53,69],[53,87],[53,106],[26,106],[0,106]]
].map(half=>half.concat(half.filter(([x])=>x).reverse().map(([x,y])=>[-x,y]))
 .map(([x,y])=>[120+x,y]))
function borderPieces(design,id){
 const shape=design.shape??0
 const size=toppings[id]==='Cream'?2:spriteScale(id)>1||id===10?0:1
 const occupied=design.items.map(boundsOf)
 const pieces=[]
 for(const [x,y] of borderSpots[shape]){
  if(!shapeInside(shape,x,y))continue
  const piece=[id,x,y,size],box=boundsOf(piece)
  if(occupied.some(other=>overlaps(box,other)))continue
  occupied.push(box);pieces.push(piece)
 }
 return pieces
}
// Anchor each piece at its last hand-edited position. Switching repeatedly
// never feeds rounded coordinates back into the next transformation.
const anchors=new WeakMap()
function reshapeItems(design,shape){
 const from=design.shape??0
 if(shape===from)return design.items
 // Keep the order used by the editor, but reserve original positions first,
 // then the rim, then the remaining hand-placed decorations from the center out.
 const refs=design.items.map(item=>anchors.get(item)||{item,shape:from})
 const slotOf=({item:[,x,y],shape},radius)=>borderSpots[shape].findIndex(([u,v])=>Math.hypot(x-u,y-v)<=radius)
 // A hand-placed piece can fill a border gap. Keep it in that gap on
 // other shapes, restoring its precise coordinates when switching back.
 const rim=refs.filter(ref=>slotOf(ref,0)>=0).length>=6
 const plan=refs.map(ref=>{
  if(shape===ref.shape)return ref.edited?{item:ref.item.slice(),priority:1,ref}:{item:ref.item,priority:0,ref}
  const [id,x,,...size]=ref.item
  const slot=slotOf(ref,rim?8:0)
  const point=slot>=0?borderSpots[shape][slot]:remapPoint(ref.item,ref.shape,shape)
  return {item:[id,...point,...size],priority:slot>=0?1:2+Math.abs(x-120),ref}
 })
 // Give a squeezed row the full width of the side before moving any
 // individual piece onto the top. Keep its depth beneath the rim.
 const edges=cakeEdges[shape]
 const row=plan.filter(({item:[,x,y],priority})=>priority>1&&y>edges[x][1]+1).sort((a,b)=>a.item[1]-b.item[1])
 if(row.length>1&&row.some(({item},i)=>i&&overlaps(boundsOf(item),boundsOf(row[i-1].item)))){
  const inset=Math.ceil(Math.max(...row.map(({item:[id,,,s]})=>topRadius(id,s))))
  const half=edges.length-121-inset
  if(row.at(-1).item[1]-row[0].item[1]>half*1.5)row.forEach(({item},i)=>{
   const x=Math.round(120-half+2*half*i/(row.length-1))
   item[2]=Math.min(153,item[2]+edges[x][1]-edges[item[1]][1]);item[1]=x
  })
 }
 const placed=[]
 const area=({item:[id,,,s=2]})=>{
  const [l,r,t,b]=footprints[id][s]
  return (l+r)*(t+b)
 }
 // Give large decorations first choice of the remaining space.
 const order=[...plan].sort((a,b)=>a.priority>1&&b.priority>1?area(b)-area(a)||a.priority-b.priority:a.priority-b.priority)
 for(const entry of order){
  const {item,priority,ref}=entry
  if(priority){
   const point=nearby(item,shape,placed)
   if(!point)return null
   item[1]=point[0];item[2]=point[1]
   anchors.set(item,ref)
  }
  placed.push(item)
 }
 return plan.map(p=>p.item)
}
function addBorder(){
 const pieces=borderPieces(d,pick)
 if(!pieces.length)return toast('No open spots along the edge.')
 if(d.items.length+pieces.length>64)return toast('Remove a few toppings to fit the border.')
 change({items:d.items.concat(pieces)})
 beep(720);tray()
}
