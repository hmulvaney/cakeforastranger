// Caveat Bold (Impallari Type, SIL OFL) provides natural letter shapes.
// The mask is sculpted into round buttercream with a height field,
const glaze=[
 [[107,49,37],[158,86,61],[205,137,105]],
 [[139,32,69],[220,73,126],[247,147,179]],
 [[180,144,112],[247,232,199],[255,252,237]],
 [[74,45,133],[121,81,185],[183,155,229]],
 [[20,80,76],[36,142,133],[114,203,184]],
 [[130,25,43],[197,49,74],[243,119,124]],
 [[170,110,25],[235,176,44],[255,228,127]],
 [[32,83,141],[76,144,201],[166,213,244]],
 [[55,107,57],[113,174,115],[196,231,163]],
 [[164,73,45],[225,135,88],[255,200,156]],
 [[99,72,145],[168,139,206],[224,204,247]],
 [[58,35,32],[105,65,54],[164,112,91]]
]
// Use the icing's actual highlight, body and shadow on its button.
const inks=glaze.map(([dark,base,light])=>
 'radial-gradient(circle at 35% 27%,rgb('+light+') 0 12%,rgb('+base+') 38% 58%,rgb('+dark+') 92%)')
const mixColor=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const clamp01=v=>Math.max(0,Math.min(1,v))
const icingFont=s=>'700 '+s+'px "Cake Handwriting", cursive'
// Chamfer distance to the outside of the glyph. This produces a rounded
// cross-section along the stroke and smooth little domes at joins.
function icingHeight(mask,w,h,r){
 const dist=new Float32Array(w*h),z=new Float32Array(w*h)
 for(let i=0;i<dist.length;i++)dist[i]=mask[i*4+3]>=128?1e5:0
 const n=Math.SQRT2
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x
  dist[i]=Math.min(dist[i],dist[i-1]+1,dist[i-w]+1,dist[i-w-1]+n,dist[i-w+1]+n)
 }
 for(let y=h-2;y>0;y--)for(let x=w-2;x>0;x--){
  const i=y*w+x
  dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+w]+1,dist[i+w+1]+n,dist[i+w-1]+n)
 }
 for(let i=0;i<z.length;i++){
  const d=clamp01((dist[i]-.35)/r)
  z[i]=r*1.1*Math.sqrt(Math.max(0,1-(1-d)**2))
 }
 return z
}
function sculptIcing(layer,palette,size){
 const ctx=layer.getContext('2d'),w=layer.width,h=layer.height
 const image=ctx.getImageData(0,0,w,h),pixels=image.data
 const height=icingHeight(pixels,w,h,Math.max(2,size*.085))
 const [shade,body,light]=palette
 const sample=(x,y)=>x>=0&&x<w&&y>=0&&y<h?height[y*w+x]:0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,p=i*4
  if(!pixels[p+3])continue
  const nx=(sample(x-1,y)-sample(x+1,y))*.5,ny=(sample(x,y-1)-sample(x,y+1))*.5
  const len=Math.hypot(nx,ny,1)
  const diffuse=(nx*-.37+ny*-.58+.72)/len
  // Rounded frosting with a warm soft side-light, broad highlights and
  // no heavy contour stroke. Tiny color variations feel less like plastic.
  const t=clamp01((diffuse+.26)/1.15)
  let color=t<.64?mixColor(shade,body,t/.64):mixColor(body,light,(t-.64)/.36)
  const sheen=clamp01((nx*-.22+ny*-.33+.917)/len)**9*.07
  color=mixColor(color,[255,242,223],sheen)
  const grain=.9*Math.sin(x*9.11+y*17.13)
  for(let ch=0;ch<3;ch++)pixels[p+ch]=color[ch]+grain
 }
 ctx.putImageData(image,0,0)
}
function label(c,d){
 const rows=d.msg.trim().split('\n').filter(r=>r.trim())
 if(!rows.length)return
 const ctx=c.getContext('2d'),palette=glaze[d.color]||glaze[1],k=c.width/240
 const shape=d.shape??0
 // Leave room for the sides of a decorated cake, in either editing order.
 const hasBorder=d.trim||d.items.length>=4&&d.items.some(([,x,y])=>Math.abs(x-120)>=34&&y<=109)
 const maxWidth=(hasBorder?[78,66,49,84]:[108,80,58,110])[shape]*k
 const middle=(hasBorder?[89,88,89,87]:[86,89,88,87])[shape]
 const spacing=(hasBorder?[11,9,9,11]:[15,13,11,15])[shape]
 const layers=rows.map((row,index)=>{
  const text=row.trim()
  let size=k*(rows.length===1?(hasBorder?[20,16,15,19]:[25,21,18,25])[shape]:spacing)
  ctx.save();ctx.font=icingFont(size)
  const measured=ctx.measureText(text)
  if(measured.width>maxWidth)size*=maxWidth/measured.width
  ctx.restore()
  // Draw actual typeset handwriting to a small alpha mask. Thickening at
  // the round joins mimics a bag with an open round decorating tip.
  const measure=canvas(1,1).getContext('2d')
  measure.font=icingFont(size)
  const m=measure.measureText(text)
  const ascent=m.actualBoundingBoxAscent??size*.72,descent=m.actualBoundingBoxDescent??size*.18
  const left=m.actualBoundingBoxLeft||0,right=m.actualBoundingBoxRight||m.width
  const pad=Math.ceil(size*.16+3)
  const w=Math.max(1,Math.ceil(left+right+pad*2)),h=Math.max(1,Math.ceil(ascent+descent+pad*2))
  const layer=canvas(w,h),mask=layer.getContext('2d')
  mask.font=icingFont(size);mask.textAlign='left';mask.textBaseline='alphabetic'
  mask.fillStyle='#fff';mask.strokeStyle='#fff';mask.lineJoin='round';mask.lineCap='round';mask.lineWidth=Math.max(1,size*.05)
  mask.strokeText(text,pad+left,pad+ascent);mask.fillText(text,pad+left,pad+ascent)
  sculptIcing(layer,palette,size)
  const offset=(index-(rows.length-1)/2)*spacing
  return {layer,offset,size,rx:(left+right)/2/k+1,ry:(ascent+descent)/2/k+1}
 })
 const frame={layers,shape,middle,k}
 // Center and drag must agree, even where the heart dips between the lobes.
 const center=fitIcing(frame,[120,middle])
 frame.middle=center[1]
 const [x,y]=d.icingPos?fitIcing(frame,d.icingPos):center
 drawIcing(ctx,frame,x,y)
 return {...frame,x,y}
}
function drawIcing(ctx,{layers,k},x,y){
 for(const {layer,offset,size} of layers){
  ctx.save()
  ctx.imageSmoothingEnabled=true
  ctx.shadowColor='rgba(94,38,54,.36)';ctx.shadowBlur=Math.max(1.1,size*.07)
  ctx.shadowOffsetX=size*.022;ctx.shadowOffsetY=size*.067
  ctx.drawImage(layer,Math.round(x*k-layer.width/2),Math.round((y+offset)*k-layer.height/2))
  ctx.restore()
 }
}
// Each vertical slice of the cake runs from its top outline to the base.
// Keep the full width of each line inside, even at a heart or star's notch.
const icingEdges=shapePolygons.map(poly=>Array.from({length:240},(_,x)=>{
 const hits=spanAt(poly,x+.5)
 return hits.length>=2?[hits[0]+1,hits.at(-1)+35]:null
}))
function fitIcing(frame,[x,y]){
 if(!frame.ranges){
  const edges=icingEdges[frame.shape]
  frame.ranges=[]
  for(let cx=51;cx<=189;cx++){
   let lo=58,hi=153
   for(const {rx,ry,offset} of frame.layers){
    for(let i=Math.floor(cx-rx);i<=Math.ceil(cx+rx);i++){
     if(!edges[i]){hi=0;break}
     lo=Math.max(lo,edges[i][0]+ry-offset)
     hi=Math.min(hi,edges[i][1]-ry-offset)
    }
   }
   if(Math.ceil(lo)<=Math.floor(hi))frame.ranges.push([cx,Math.ceil(lo),Math.floor(hi)])
  }
 }
 let best=Infinity,result=[120,frame.middle]
 for(const [cx,lo,hi] of frame.ranges){
  const cy=Math.max(lo,Math.min(hi,Math.round(y)))
  const distance=(cx-x)**2+(cy-y)**2
  if(distance<best){best=distance;result=[cx,cy]}
 }
 return result
}
