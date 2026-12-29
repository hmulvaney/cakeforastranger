// Pixel art primitives. Coordinates describe the little virtual screen.
const ink='#663454',wine='#9c4568', white='#fffefa',shine='#fff3d3'
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
let g
function use(c){g=c.getContext('2d');g.imageSmoothingEnabled=false}
const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function oval(x,y,w,h,c){
 for(let i=-h;i<=h;i++){let r=Math.round(w*Math.sqrt(1-(i/(h+.35))**2));box(x-r,y+i,2*r+1,1,c)}
}
function line(x,y,X,Y,c,t=1){
 let n=Math.max(Math.abs(X-x),Math.abs(Y-y),1)
 for(let i=0;i<=n;i++)box(x+(X-x)*i/n,y+(Y-y)*i/n,t,t,c)
}
function pix(x,y,a,colors={},z=1){
 const pal={x:ink,w:white,h:'#fff6c3',y:'#ffce54',r:'#f43d63',d:'#c12553',l:'#ff95ae',p:'#ff72ac',b:'#ffa9cb',a:'#ffe0e6',s:'#ce6f93',g:'#83c957',v:'#488940',...colors}
 a.split('/').forEach((r,j)=>[...r].forEach((k,i)=>{if(pal[k])box(x+i*z,y+j*z,z,z,pal[k])}))
}
const sprites={
 Strawberry:'.........xx..xx/.....xx.xggxxgvx/....xggxgggggvx/.....xvggvgvvx/...xxxggvvgggxx/..xllxvxxvxvvvx/.xlwwrxrrrxddx/xlwwrrrhrrrddx/xlrrhrrrrhrddx/xlrrrrrhrrrddx/xrrrhrrrrrddx/xrhrrrrrhdddx/xrrrhrhrdddx/.xrrrrrdddx/.xrrddddxx/..xxxxxx',
 Cherries:'.........xxxxx/........xggggvx/.......xggvvvvx/......xvxvxxxx/.....xvxxv/....xvx..vx/....vx....v/..xxxx....v/.xlrrrx..xxxx/xlwwrrdxxlrrrx/xlwrrrdxlwwrrdx/xrrrrrdxlwrrrdx/.xrrddxxrrrrrdx/..xxxx..xrrddx/.........xxxx',
 Heart:'.xxxx...xxxx/xlbbpx.xlpppx/xbwwbpxbppppx/xbwbpppppprrx/xbpppppppprrx/xpppppppprrdx/.xpppppprrdx/..xpppprrdx/...xpprrdx/....xrrdx/.....xdx/......x',
 Star:'......x/.....xhx/.....xhx/....xhhyx/xxxxwhyyxxxxx/xwhhhyyyyyyyx/.xhhyyyyyyox/..xhhyyyyox/...xhyyyyx/...xhyyoyx/..xhyyooyox/..xyox.xoox/..xxx...xxx',
 Flower:'....xxxx/...xwwwwx/...xwaawx/.xxwaaaawxx/xwwaaxxaawwx/xwaaxyhxaawx/xwaaxyoxaawx/.xwaaxx aawx/..xwaaaawx/.xwwaaawwx/.xwwaxxwwx/..xxx..xxx'.replace(' ','a'),
 Candle:'.....x/....xyx/...xhyyx/...xwhyx/....xxx/.....x/...xxxxx/...xwwbx/...xwbpx/...xbpwx/...xpw wx/...xwwbx/...xwbpx/...xbpwx/...xpw wx/...xwwbx/...xxxxx'.replaceAll(' ',''),
 Bow:'.xxx.......xxx/xlbbxx...xxbbbx/xbwwbbxxxbbwwbx/xlpbbpssspb bplx/xppssxwb bxs sppx/xlbbbxbppxbbblx/.xpppxsp sxpppx/..xxxsxxx sxxx/...xppx.xppx/..xbpx...xpbx/..xppx...xppx/.xpppx...xpppx/.xxxxx...xxxxx'.replaceAll(' ',''),
 Berry:'....xx/..xxggxx/.xgvggvvx/..xvvvvx/.xuuuuuvx/xuwwuuuufx/xuwuuufufx/xuuufffffx/xuffffffkx/.xfffkkkx/..xxxxxx',
 Cream:'.......xx/......xwx/.....xwwx/....xwwwwx/...xwwwihhx/...xwwihwwx/..xwwihwwihx/.xwwihwwihwwx/.xwwhwwihwwix/xwwwiwwhwwihx/xiwihwwiwihhx/.xhhxhhxhhxx/..xxxxxxxx',
 Cookie:'....xxxxx/..xxhhhhox/.xhhkkhhoox/.xhhoooookx/xhkoookkooox/xhkoookkooqx/xhooooooqqqx/xookkoookkqx/.xokk ooqqqx/.xooooqqqqx/..xxqqqqxx/....xxxx'.replace(' ',''),
 Sprinkles:'...x......xx/..xpx....xyx/..xpx...xyx/...x....xx/......xx/.xx...xgx/.xux...xgx..xx/..xux...xx.xrx/...xx.....xrx/......xx..xx/.....xbx/....xbx/....xx',
 Bunny:'.xxx....xxx/xwwwx..xwwwx/xwbwx..xwbwx/xwbwx..xwbwx/xwbwx..xwbwx/.xwwxxxxwwx/.xwwwwwwwwx/xwwwwwwwwwwx/xwwxwwwwxwwx/xwblwxxwlbwx/xwwwwwwwwwwx/.xxwwwwwwxx/...xxxxxx',
 Mail:'.xxxxxxxxxxxxxx/xwwwwwwwwwwwwwwx/xwswwwwwwwwwwswx/xwwswwwwwwwwswwx/xwwwsrrwwrrswwwx/xwaawrrrrrrwaawx/xwaaawrrrrwaaawx/xwaasawrrwasaawx/xwasaaawwaa asawx/xwsaaaaaaaaaaswx/xwwwwwwwwwwwwwwx/.xxxxxxxxxxxxxx'.replace(' ',''),
 Bag:'........x..xx/.......xpxxpx/......xbppppx/.......xpppx/......xxxxxx/.....xwwwbxx/....xwwbbppx/...xwwbbpppx/...xwbbpppx/..xwbbpppx/..xbbppxx/.xaxxxx/.xx/xx',
 Pencil:'..........xxx/.........xbppx/........xbbprx/.......xxbprx/......xywxxx/.....xhyoxx/....xhyoxx/...xhyoox/..xhy oox/..xy oox/.xwxx x/.xhox/xkxx/xx'.replaceAll(' ',''),
 Sound:'......x/.....xx...x/....xbx.x..x/.xxxxpx..x.x/xwwbbpx..x.x/xwbbbpx..x.x/xbbpppx..x.x/.xxxxpx.x..x/....xpx...x/.....xx/......x',
 Mute:'......x/.....xx/....xbx/.xxxxpx.x...x/xwwbbpx..x.x/xwbbbpx...x/xbbpppx..x.x/.xxxxpx.x...x/....xpx/.....xx/......x',
 Undo:'....x/...xx/..xxx/.xxxxxxxxx/xxxxxxxxxxx/.xxx....xxxx/..xx.....xxx/...x.....xxx/.........xx/........xx/......xxx',
 Reset:'...xxxxxx.xx/..xxxxxxxxxx/.xxx....xxxx/.xx....xxxxx/xx....xxxxxx/xx/xx........xx/.xx......xx/.xxx....xxx/..xxxxxxxx/...xxxxxx',
 Tiny:'..xx..xx/.xppxxppx/xwpppppprx/xppppppprx/.xpppprrx/..xpprrx/...xrrx/....xx',
 Gift:'..xx.....xx/.xwbx...xwbx/.xbppx.xppbx/..xxxxxxxxx/ xwwwwpppwwwwx/xwb bbpppbbb bx/xxxxxxxxxxxxx/.xwwbpppbwwx/.xwbbpppbbbx/.xwbbpppbbbx/.xbbbp rpbbbx/.xxxxxxxxxxx'.replaceAll(' ','')
}
const toppings=Object.keys(sprites).slice(0,12)
const details={o:'#f89643',u:'#9597fc',f:'#6865ce',k:'#694055',q:'#c56640',i:'#ffdfce'}
function sprite(name,x,y,z=1,colors={}){
 const a=sprites[name],rows=a.split('/'),w=Math.max(...rows.map(r=>r.length))
 pix(Math.round(x-z*w/2),Math.round(y-z*rows.length/2),a,{...details,...colors},z)
}
function icon(name,size=30){
 const c=canvas(20,20);use(c)
 if(name==='Redo'){g.translate(20,0);g.scale(-1,1);name='Undo'}
 sprite(name,10,10)
 c.style.width=c.style.height=size+'px';c.setAttribute('aria-hidden','true')
 return c
}
function sparkle(x,y,r,c=white){
 for(let i=-r;i<=r;i++){let n=Math.round((r-Math.abs(i))**3/(r*r)*.8);box(x-n,y+i,n*2+1,1,c)}
}
function slice(x,y){
 pix(x,y,'............xxx/...........xggx/.........xxgvx/........xlrrrx/.......xlwrrrdx/......xxlrrrddxxx/....xxwwxrrddxwbx/...xwwwwwxxxxwwpx/.xxwwwwwwwwwwwwpx/xwwwwwwwwwbbbbppx/xbbbbbbbbbpppppsx/xpppppppppspssssx/xsspsspsssshhhhyx/xhhshhshhhhhyyyox/xhhhhhhyyyyyoooxx/xyyyyyyoooooxxx/.xxxxxxxxxxx',details)
}
// Hand-lettered title
const glyphs={
 A:'0011100/0111110/1110111/1100011/1111111/1111111/1100011/1100011',C:'0011110/0111111/1110011/1100000/1100000/1110011/0111111/0011110',
 a:'000000/000000/011110/000111/011111/110011/110111/011011',k:'110000/110000/110011/110110/111100/111110/110111/110011',
 e:'000000/000000/011110/110011/111111/110000/110011/011110',f:'001110/011011/011000/111110/011000/011000/011000/011000',o:'000000/000000/011110/111111/110011/110011/111111/011110',
 r:'00000/00000/11011/11111/11100/11000/11000/11000',S:'0111110/1111111/1100011/1111000/0011110/1100011/1111111/0111110',
 t:'011000/011000/111110/111110/011000/011000/011011/001110',n:'000000/000000/110110/111111/111011/110011/110011/110011',
 g:'000000/000000/011011/111111/110011/110011/111111/011111/000011/011110',' ':'000'
}
function title(c){
 let letters=[],x=0
 for(let ch of 'A Cake for a Stranger'){
 const rows=glyphs[ch].split('/');rows.forEach((row,j)=>[...row].forEach((p,i)=>{if(p==='1')letters.push([x+2*i,2*j])}));x+=rows[0].length*2+3}
 c.width=x+61;c.height=36;use(c)
 for(let [d,dy,color] of [[5,2,ink],[5,0,ink],[4,1,white],[4,0,white],[2,1,'#b43869'],[2,0,'#a12b5c'],[0,0,'']]){
 for(let [i,j] of letters){let col=color||(j>=12?'#fb5993':j>=6?'#ff77a4':'#ff9fbc')
 box(32+i-d,6+j+dy-Math.floor(d*.6),2+2*d,2+2*Math.floor(d*.6),col)
 box(32+i-Math.floor(d*.6),6+j+dy-d,2+2*Math.floor(d*.6),2+2*d,col)
 if(!d&&j<=4)box(32+i,6+j,2,1,'#ffc6d8')
 }}
 sprite('Strawberry',14,16,1);sprite('Strawberry',c.width-14,16,1)
 for(let px of [2,c.width-26]){sparkle(px+3,5,3,ink);sparkle(px+3,5,2,'#ffe45a');sparkle(px+20,24,3,ink);sparkle(px+20,24,2,'#ffe45a')}
}
const flavors=[
 ['Strawberry','#ffebeb','#ffbbd0','#ff93b7','#ec6799','#bf4c80'],
 ['Vanilla','#fffef3','#fff3cf','#ffdaab','#f0a380','#c36d76'],
 ['Chocolate','#efb080','#ba715d','#9e514a','#793c4b','#5c3246'],
 ['Blueberry','#f3e4ff','#d6bafa','#bc97ec','#996ec9','#824e9b'],
 ['Mint','#e7fff0','#9feacb','#73d8c0','#57b0aa','#427c8b'],
 ['Lemon','#fffac8','#ffe685','#ffc860','#f9a056','#d56563'],
 ['Sky','#eaf9ff','#b4e4ff','#94ccfa','#71a1dc','#626fb6'],
 ['Peach','#fff0d9','#ffc398','#ff9e82','#f87e7f','#cc5667']
]
// A different little bakery for every frosting, without changing the pink logo.
const themes=[
 // page, gingham, accent, dark accent, sky top, sky bottom
 ['#ffe5ec','#f58eae','#ed86ac','#a53362','#9fd7ff','#e4f4ff'],
 ['#fff7dc','#e7ca75','#e6bd65','#886021','#d5e7fa','#fff7dc'],
 ['#f3e1d4','#c69479','#c39882','#754638','#d9c7bb','#fff2db'],
 ['#f1e7ff','#b69adf','#b29add','#694497','#c5c2f6','#f4eaff'],
 ['#e3f7ec','#83c7ad','#89cbb3','#356f60','#a6ddd7','#ebfaf2'],
 ['#fff6c7','#ebcb59','#ebc65c','#886119','#d0e8f5','#fff7d5'],
 ['#e4f3ff','#87bce5','#8bbbe8','#3e638f','#a8d6f5','#e9f7ff'],
 ['#fff0e4','#edaa8e','#e9a087','#9b493d','#f8c9b7','#fff2de']
]
function blend(a,b,t){
 const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
 const x=rgb(a),y=rgb(b)
 return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')
}
let activeTheme=-1
function applyTheme(f){
 if(activeTheme===f)return
 activeTheme=f
 const [page,plaid,accent,deep,sky]=themes[f]
 const vars={page,plaid:plaid+'42',accent,deep,sky,panel:blend(page,'#ffffff',.62),tab:blend(page,accent,.2),bar:blend(accent,'#ffffff',.3),highlight:blend(page,'#ffffff',.5),shadow:blend(accent,deep,.2),stroke:blend(accent,deep,.18),selected:blend(accent,'#ffffff',.42),paper:blend(page,'#ffffff',.83)}
 for(const [k,v] of Object.entries(vars))document.body.style.setProperty('--'+k,v)
 pattern(f)
}
const shapeNames=['Round','Heart','Star','Square']
const shapePolygons=shapeNames.map((_,shape)=>{
 const p=[]
 if(shape===3)return [[66,63],[174,63],[181,66],[181,109],[174,112],[66,112],[59,109],[59,66]]
 const n=shape===2?10:72
 for(let i=0;i<n;i++){
  let a=i*2*Math.PI/n
  if(shape===1){
   const x=Math.sin(a)**3,y=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))
   p.push([120+69*x,86+1.67*y])
  }else if(shape===2){
   const r=i%2?.607:1
   a-=Math.PI/2
   p.push([120+73*r*Math.cos(a),88+31*r*Math.sin(a)])
  }else p.push([120+69*Math.cos(a),89+26*Math.sin(a)])
 }
 return p
})
function spanAt(poly,x){
 const hits=[]
 for(let i=0;i<poly.length;i++){
  let [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length]
  if((a<=x&&x<c)||(c<=x&&x<a))hits.push(b+(d-b)*(x-a)/(c-a))
 }
 return hits.sort((a,b)=>a-b)
}
function fillPoly(poly,color){
 const lo=Math.floor(Math.min(...poly.map(p=>p[0]))),hi=Math.ceil(Math.max(...poly.map(p=>p[0])))
 for(let x=lo;x<=hi;x++){
  const hits=spanAt(poly,x+.5)
  for(let i=0;i+1<hits.length;i+=2)box(x,Math.round(hits[i]),1,Math.max(1,Math.round(hits[i+1])-Math.round(hits[i])+1),color)
 }
}
function shapeInside(shape,x,y){
 if(x<50||x>190||y<58||y>153)return false
 if(!shape)return Math.abs(x-120)<=70&&y>=86-28*Math.sqrt(Math.max(0,1-((x-120)/70)**2))&&y<=129+24*Math.sqrt(Math.max(0,1-((x-120)/70)**2))
 const hits=spanAt(shapePolygons[shape],x+.5)
 return hits.length>1&&y>=hits[0]-2&&y<=hits.at(-1)+38
}
// For each column, keep the back and front edges of the frosted top.
const cakeEdges=shapePolygons.map(poly=>{
 const edges=[]
 for(let x=50;x<=190;x++){
  const hits=spanAt(poly,x+.5)
  if(hits.length<2)continue
  edges[x]=[Math.ceil(hits[0]),Math.floor(hits.at(-1))]
 }
 return edges
})
const sideRanges=new Map()
function sideColumns(shape,radius,limit){
 const key=shape+':'+radius
 if(sideRanges.has(key))return sideRanges.get(key)
 const edges=cakeEdges[shape],columns=[]
 for(let offset=-limit;offset<=limit;offset++){
  const cx=120+offset,lip=edges[cx][1]
  let low=lip+Math.min(radius,9),high=Math.min(153,lip+35-radius)
  for(let i=-radius;i<=radius;i++){
   const [rear,edge]=edges[cx+i]
   const rise=Math.ceil(Math.sqrt(radius*radius-i*i))
   low=Math.max(low,rear+rise)
   high=Math.min(high,edge+37-rise)
  }
  if(low>high)continue
  // Avoid centering a large berry across two different star faces.
  const corner=shape===2&&Math.abs(edges[cx-radius][1]-edges[cx+radius][1])>15
  columns.push({cx,lip,low,high,corner})
 }
 sideRanges.set(key,columns)
 return columns
}
function remapPoint([id,x,y,size],from,to){
 const edges=cakeEdges[to],radius=Math.ceil(topRadius(id,size))
 const extent=shape=>cakeEdges[shape].length-121
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
 const old=cakeEdges[from][x]||[87,87]
 const depth=y-old[1]
 // Keep the center of the cake available for piped messages.
 if(depth<=1&&Math.abs(x-120)<22&&y>=83&&y<=95)return [x,y]
 const limit=extent(to)-radius
 const dx=clamp(Math.round((x-120)*extent(to)/extent(from)),-limit,limit)
 const u=120+dx,[back,front]=edges[u]
 if(depth<=1){
  const inset=Math.min(Math.ceil(radius*.48),Math.floor((front-back)/2))
  const fraction=clamp((y-old[0])/Math.max(1,old[1]-old[0]),0,1)
  return [u,clamp(Math.round(back+fraction*(front-back)),back+inset,front-inset)]
 }
 // On the side, preserve distance below the rim. Check across the whole
 // footprint, especially where a star point steps back to the next face.
 let best,score=Infinity
 for(const {cx,lip,low,high,corner} of sideColumns(to,radius,limit)){
  const cy=clamp(lip+depth,low,high)
  const penalty=(cx-u)**2+(cy-lip-depth)**2+(corner?radius**2:0)
  if(penalty<score){best=[cx,cy];score=penalty}
 }
 return best||[u,front]
}
function shapeIcon(shape,flavor){
 const c=canvas(48,40),poly=shapePolygons[shape],f=flavors[flavor];use(c)
 const p=poly.map(([x,y])=>[24+(x-120)*.24,16+(y-87)*.4])
 fillPoly(p.map(([x,y])=>[x,y+6]),ink)
 fillPoly(p.map(([x,y])=>[x,y+4]),f[4]);fillPoly(p,ink)
 fillPoly(p.map(([x,y])=>[24+(x-24)*.88,16+(y-16)*.84]),f[2])
 c.setAttribute('aria-hidden','true');return c
}
function backdrop(f){
 const [page,plaid,accent,deep,sky,horizon]=themes[f]
 for(let y=0;y<160;y++)box(0,y,240,1,blend(sky,horizon,y/160))
 for(const [x,y,z] of [[7,73,1],[226,93,1.4],[62,33,.6],[196,22,.9],[25,123,.58],[156,57,.42]]){
  for(let j=2;j>=0;j--){
   const c=['#fffffc',blend(horizon,'#ffffff',.45),blend(sky,deep,.13)][j]
   for(const [a,b,r] of [[-22,-4,7],[-13,-8,9],[0,-12,13],[14,-7,8],[23,-3,5]])oval(x+Math.round(a*z),y+Math.round(b*z)+j*2,Math.ceil(r*z),Math.ceil(r*z),c)
   box(x-28*z,y-4*z+j*2,56*z,7*z,c)
  }
 }
 for(let [x,y,r] of [[38,91,4],[191,60,4],[24,51,3],[211,115,5],[197,129,2],[16,104,2],[54,55,2],[175,46,2],[222,47,2],[31,137,3]]){sparkle(x,y,r+1,white);sparkle(x,y,r,'#ffea8a')}
 box(0,142,240,58,blend(page,'#fffefa',.5));box(0,141,240,1,blend(plaid,deep,.25))
 for(let x=0;x<240;x+=24)box(x,142,12,58,plaid+'60')
 for(let y=142;y<200;y+=16)box(0,y,240,8,plaid+'60')
 oval(120,181,69,9,accent+'55');oval(121,181,47,6,deep+'33')
}
function stand(f){
 const [page,plaid,accent,deep]=themes[f]
 const pale=blend(accent,'#fffefa',.55),mid=blend(accent,'#fffefa',.2),dark=blend(accent,deep,.32)
 for(let [r,y,h,c] of [[40,178,8,ink],[38,178,7,dark],[38,176,6,mid],[34,175,5,page]])oval(120,y,r,h,c)
 for(let i=0;i<29;i++){
 let r=14+Math.floor((i-14)**2/16)
 box(120-r,148+i,2*r+1,1,ink);box(122-r,148+i,2*r-3,1,accent);box(122-r,148+i,r+5,1,pale);box(125-r,148+i,4,1,page)
 }
 oval(120,175,22,3,mid);oval(120,176,18,1,pale)
 for(let [r,y,h,c] of [[85,135,32,ink],[84,134,31,dark],[84,132,31,accent],[85,130,31,ink],[84,130,30,'#fffefa'],[79,130,28,pale],[73,130,26,blend(pale,'#fffefa',.56)]])oval(120,y,r,h,c)
 for(let x of [59,67,165,175])box(x,132+Math.round(31*Math.sqrt(1-((x-120)/84)**2)),4,1,white)
}
function baseCake(d){
 const [,light,top,mid,dark,edge]=flavors[d.flavor]
 stand(d.flavor)
 if(d.shape)return shapedCake(d)
 oval(120,130,73,26,blend(themes[d.flavor][2],themes[d.flavor][3],.32))
 for(let x=-69;x<=69;x++){
 const h=Math.round(25*Math.sqrt(1-(x/69)**2)),X=120+x
 let extra=Math.round(3+2*Math.cos(x*.37)+6*Math.max(0,Math.cos(x*.37))**2+3*Math.sin(x*.7))
 box(X,89,1,42+h,ink)
 if(Math.abs(x)>67)continue
 const side=x>54?edge:x>37||x< -61?dark:mid
 box(X,89,1,40+h,side)
 for(let i=0;i<2;i++){
 box(X,109+h+11*i,1,5,x>45?dark:top)
 box(X,110+h+11*i,1,1,x>45?mid:light)
 }
 box(X,93+h,1,extra+4,edge)
 box(X,91+h,1,extra+5,x>49?mid:top)
 box(X,91+h,1,extra+3,x>51?top:light)
 if(extra>8)box(X,99+h,1,1,white)
 }
 oval(120,89,69,26,ink);oval(120,89,68,25,light);oval(120,89,65,23,top)
 oval(117,88,61,21,light);oval(119,88,60,20,top)
 for(let i=-12;i<=12;i++){
 let a=i*Math.PI/24,x=120+Math.round(Math.sin(a)*68),y=128+Math.round(Math.cos(a)*25)
 oval(x,y+2,5,4,edge);oval(x,y,5,4,'#ffc7bc');oval(x-1,y-1,4,3,'#fff6de');box(x-3,y-2,3,2,white)
 }
 if(d.trim)for(let i=0;i<20;i++){
 let a=i*Math.PI/10,x=120+Math.round(Math.sin(a)*61),y=86+Math.round(Math.cos(a)*21)
 oval(x,y+6,7,2,dark);sprite('Cream',x,y,1,{x:'#bd6f71',h:'#ffbfab'})
 }
}
// Extrude the actual silhouette, including the notch of the heart and
// the star's valleys. Each screen column gets its own front edge.
function shapedCake(d){
 const [,light,top,mid,dark,edge]=flavors[d.flavor],poly=shapePolygons[d.shape]
 const front=[]
 for(let x=48;x<=192;x++){
  const hits=spanAt(poly,x+.5)
  if(hits.length<2)continue
  const back=Math.round(hits[0]),y=Math.round(hits.at(-1))
  front.push([x,y,back])
  box(x-2,back+40,5,y-back+5,blend(themes[d.flavor][1],themes[d.flavor][3],.24))
 }
 for(const [x,y,back] of front)box(x-1,back,3,y-back+40,ink)
 for(let i=0;i<front.length;i++){
  const [x,y,back]=front[i]
  const slope=(front[Math.min(front.length-1,i+4)][1]-front[Math.max(i-4,0)][1])/8
  const shade=Math.max(0,Math.min(.98,.08+(x-120)/120-slope*.65))
  const side=blend(mid,dark,shade)
  box(x,back,1,y-back+38,side)
  for(let j=0;j<2;j++){
   box(x,y+17+j*11,1,5,blend(top,mid,shade));box(x,y+17+j*11,1,1,blend(light,top,shade))
  }
  const drip=Math.round(4+2*Math.cos(x*.37)+6*Math.max(0,Math.cos(x*.37))**2+2*Math.sin(x*.72))
  box(x,y,1,drip+5,edge)
  box(x,y,1,drip+4,blend(top,mid,shade))
  box(x,y,1,drip+2,blend(light,top,shade*.8))
  if(drip>9)box(x,y+8,1,1,white)
 }
 const scale=(sx,sy)=>poly.map(([x,y])=>[120+(x-120)*sx,87+(y-87)*sy])
 fillPoly(poly,light)
 fillPoly(scale(.928,.865),top)
 const piping=scale(.875,.775)
 for(let i=0;i<piping.length;i++)line(...piping[i],...piping[(i+1)%piping.length],light)
 for(let i=0;i<poly.length;i++)line(...poly[i],...poly[(i+1)%poly.length],ink)
 const creamShade=blend(edge,'#ffc7bc',.63)
 let last
 for(const [x,y] of front){
  if(last&&Math.hypot(x-last[0],y-last[1])<5.6)continue
  last=[x,y]
  oval(x,y+39,5,4,edge);oval(x,y+37,5,4,creamShade);oval(x-1,y+36,4,3,'#fff6de');box(x-3,y+34,3,2,white)
 }
 if(d.trim){
  let total=0
  const lengths=poly.map((p,i)=>{const q=poly[(i+1)%poly.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);total+=l;return l})
  const count=[20,18,15,20][d.shape]
  for(let i=0;i<count;i++){
   let dist=i*total/count,j=0
   while(j<lengths.length-1&&dist>lengths[j])dist-=lengths[j++]
   const a=poly[j],b=poly[(j+1)%poly.length],t=dist/lengths[j]
   const x=120+(a[0]+(b[0]-a[0])*t-120)*.94,y=86+(a[1]+(b[1]-a[1])*t-87)*.94
   const z=d.shape===2?.72:.89
   oval(x,y+4,5,2,dark);stamp('Cream',Math.round(x),Math.round(y),z,edge)
  }
 }
}
const initial=()=>({flavor:0,shape:0,trim:false,msg:'',color:1,items:[]})
function paint(c,d){
 use(c);g.save();g.scale(c.width/240,c.height/200)
 g.clearRect(0,0,240,200);backdrop(d.flavor);baseCake(d)
 for(const item of d.items)drawTopping(item)
 g.restore()
}
const sizeScale=[.65,.82,1,1.22,1.48]
const spriteScale=id=>[0,1,5,6,11].includes(id)?1.45:1
const topRadius=(id,size=2)=>(id===10?10:7.5*spriteScale(id))*sizeScale[size]
// Rasterize each sprite once at native resolution. Scaling individual pixel
// rectangles by a fractional amount leaves translucent seams between them.
const stamps=new Map()
function stamp(name,x,y,z,edge=''){
 const key=name+edge
 let tile=stamps.get(key)
 if(!tile){
  const target=g
  tile=canvas(24,24);use(tile);g.translate(12,12)
  if(name==='Sprinkles'){
   for(let j=0;j<10;j++){const X=Math.cos(j*5)*j,Y=Math.sin(j*5)*j*.7;line(X,Y,X+(j%3)-1,Y+1,['#e33365','#ffc432','#6785e3','#50ad76','#fff'][j%5],2)}
  }else sprite(name,0,0,1,edge?{x:edge,h:'#ffcfb8'}:{})
  g=target;stamps.set(key,tile)
 }
 const side=24*z
 g.drawImage(tile,x-side/2,y-side/2,side,side)
}
function drawTopping([i,x,y,size=2]){
 stamp(toppings[i],x,y,sizeScale[size]*spriteScale(i))
}
const inkNames=['Cocoa','Raspberry','Vanilla cream','Grape','Teal','Cherry red','Lemon','Sky blue','Mint green','Peach','Lavender','Espresso']
function render(c,d){
 paint(c,d);return label(c,d)
}
function pattern(f=0){
 const [page,plaid,accent]=themes[f]
 let c=canvas(164,172);use(c)
 for(let [x,y] of [[16,17],[102,99]]){sparkle(x,y,4,'#fffdf7');sparkle(x+8,y-6,1,white)}
 for(let [x,y] of [[27,109],[123,34],[59,55],[81,152]]) sprite('Tiny',x,y,1,{x:blend(plaid,page,.18),p:blend(accent,page,.64),r:blend(accent,page,.3)})
 document.body.style.setProperty('--print','url('+c.toDataURL()+')')
}
