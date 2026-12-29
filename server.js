const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',...headers}})
const problem=(error,status=400)=>json({error},status)
const range=(n,max)=>Number.isInteger(n)&&n>=0&&n<max
function valid(c){
 if(c&&c.icingPos!==undefined){
  const p=c.icingPos
  if(!Array.isArray(p)||p.length!==2||!range(p[0],191)||p[0]<50||!range(p[1],154)||p[1]<58)return false
 }
 return c&&range(c.flavor,8)&&(c.shape===undefined||range(c.shape,4))&&range(c.color,12)&&typeof c.trim==='boolean'&&safe(c.msg)&&c.msg.split('\n').length<=2&&c.msg.split('\n').every(s=>s.length<=16)&&Array.isArray(c.items)&&c.items.length<=64&&c.items.every(t=>Array.isArray(t)&&(t.length===3||t.length===4&&range(t[3],5))&&range(t[0],12)&&range(t[1],191)&&t[1]>=50&&range(t[2],154)&&t[2]>=58)
}
const minute=60000
async function handle(req,env){
 const url=new URL(req.url)
 if(url.pathname==='/favicon.svg'||url.pathname==='/favicon.ico')return new Response(favicon,{headers:{'Content-Type':'image/svg+xml; charset=utf-8','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}})
 if(url.pathname.startsWith('/fonts/')){
 const name=url.pathname.slice(7)
 if(name==='Caveat-OFL.txt')return new Response(caveatLicense,{headers:{'Content-Type':'text/plain; charset=utf-8'}})
 if(!Object.hasOwn(fontFiles,name))return problem('Not found',404)
 return new Response(Uint8Array.from(atob(fontFiles[name]),ch=>ch.charCodeAt(0)),{headers:{'Content-Type':name.endsWith('.ttf')?'font/ttf':'font/woff2','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}})
 }
 if(url.pathname==='/')return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Permissions-Policy':'geolocation=(), camera=(), microphone=()'}})
 if(url.pathname!=='/bakery')return problem('Not found',404)
 const signed=req.headers.get('oai-authenticated-user-id')
 const key=req.headers.get('cookie')?.match(/(?:^|; )__Host-bakery=([a-f0-9-]{36})(?:;|$)/)?.[1]
 const id=signed?'user:'+signed:'guest:'+(key||crypto.randomUUID())
 const db=(sql,...args)=>env.DB.prepare(sql).bind(...args)
 const now=Date.now(),expires=now+12*minute
 if(req.method==='GET'){
 // One database trip. A brand-new guest has no history or reservation.
 const fresh=!signed&&!key
 const flags=db(`SELECT
 EXISTS(SELECT 1 FROM orders WHERE kind='gift' AND owner='' AND hidden=0 AND baker<>?) AS gift,
 EXISTS(SELECT 1 FROM orders INDEXED BY ready_wins WHERE owner<>? AND hidden=0 AND baker IS NULL AND coalesce(hold_until,0)<=?) AS waiting,
 (SELECT id FROM orders WHERE held_by=? AND hold_until>? AND hidden=0 AND baker IS NULL LIMIT 1) AS resume`,id,id,now,id,now)
 const queries=[flags]
 // Separate owner and baker lookups so the planner can't scan the global queue.
 if(!fresh)queries.push(db(`SELECT id,win,origin,sender_place,note,cake,thanked,kind,mine FROM (
 SELECT id,win,origin,sender_place,note,cake,thanked,kind,1 AS mine,coalesce(sent_at,created) AS stamp
 FROM orders INDEXED BY inbox WHERE owner=? AND hidden=0
 UNION ALL
 SELECT id,win,origin,sender_place,note,cake,thanked,kind,0 AS mine,coalesce(sent_at,created) AS stamp
 FROM orders INDEXED BY sent WHERE baker=? AND hidden=0
 ) ORDER BY (mine=1 AND cake IS NULL) DESC, stamp DESC LIMIT 100`,id,id))
 const receipt=req.headers.get('X-Cake-Receipt')
 if(receipt)queries.push(db('SELECT 1 FROM orders WHERE delivery=? AND baker=?',receipt,id))
 const results=await env.DB.batch(queries)
 const state=results[0],inbox=fresh?null:results[1]
 const confirmed=receipt&&results.at(-1).results.length>0
 const {gift,waiting,resume}=state.results[0]
 return json({mine:inbox?.results||[],gift:!!gift,waiting:!!waiting,resume:!!resume,...(resume?{reservation:resume}:{}),...(confirmed?{confirmed:receipt}:{})},200,fresh?{'Set-Cookie':'__Host-bakery='+id.slice(6)+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000'}:{})
 }
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||(!key&&!signed))return problem('Reload the bakery to reconnect.',403)
 if(Number(req.headers.get('content-length')||0)>6000)return problem('Too large',413)
 const raw=await req.text()
 if(raw.length>5000)return problem('Too large',413)
 let body;try{body=JSON.parse(raw)}catch{return problem('Invalid request')}
 const {action,win='',place='',note='',cake,id:ticket=''}=body||{}
 if(!validPlace(place))return problem('Enter a city or region, up to 40 characters.')
 if(typeof ticket!=='string'||typeof win!=='string'||typeof note!=='string')return problem('Check your details and try again.')
 const bucket=Math.floor(now/minute)
 const {hits}=await db('INSERT INTO limits(actor,bucket) VALUES(?,?) ON CONFLICT(actor,bucket) DO UPDATE SET hits=hits+1 RETURNING hits',id,bucket).first()
 if(hits>36)return problem('Please try again in a minute.',429)
 if(Math.random()<.025)await db('DELETE FROM limits WHERE bucket<?',bucket-3).run()
 if(action==='match'){
 // Restore an existing reservation or atomically take the next available win.
 // Compare the oldest new win with the next expired hold. Both use ready_wins.
 const ready="FROM orders INDEXED BY ready_wins WHERE hidden=0 AND baker IS NULL AND owner<>? AND id<>?"
 const take=db(`UPDATE orders SET held_by=?,hold_until=? WHERE id=coalesce(
 (SELECT id FROM orders WHERE held_by=? AND hold_until>? AND hidden=0 AND baker IS NULL LIMIT 1),
 (SELECT id FROM (
  SELECT * FROM (SELECT id,created ${ready} AND coalesce(hold_until,0)=0 ORDER BY created LIMIT 1)
  UNION ALL
  SELECT * FROM (SELECT id,created ${ready} AND coalesce(hold_until,0)>0 AND coalesce(hold_until,0)<=?
    ORDER BY coalesce(hold_until,0),created LIMIT 1)
 ) ORDER BY created LIMIT 1))
 RETURNING id,win,origin`,id,expires,id,now,id,ticket,id,ticket,now)
 if(!ticket)return json({match:await take.first()})
 const [,match]=await env.DB.batch([
 db('UPDATE orders SET held_by=NULL,hold_until=NULL WHERE held_by=? AND id=?',id,ticket),take])
 return json({match:match.results[0]||null})
 }
 if(action==='renew'){
 const renewed=await db('UPDATE orders SET hold_until=? WHERE id=? AND held_by=? AND hold_until>? AND hidden=0 AND baker IS NULL',expires,ticket,id,now).run()
 return json({renewed:!!renewed.meta.changes})
 }
 if(action==='claim'){
 const gift=await db(`UPDATE orders SET owner=?,sent_at=? WHERE id=(SELECT id FROM orders WHERE kind='gift' AND owner='' AND hidden=0 AND baker<>? ORDER BY created LIMIT 1)
 RETURNING id,win,cake,note,sender_place,kind,thanked`,id,now,id).first()
 return gift?json({gift:{...gift,mine:1}}):problem('That cake was just opened. Try again later.',409)
 }
 if(action==='share'||action==='send'){
 if(!safe(win)||win.length>70||(action==='share'&&!win.trim()))return problem('Share a kind win under 71 characters, without links or contact details.')
 // The same form submission can be retried if the response was lost.
 const receipt=body.requestId??crypto.randomUUID()
 if(typeof receipt!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(receipt))return problem('Please reopen the form.')
 const joint=action==='send'&&!!win.trim()
 // Only a newly delivered cake may enqueue a win. Use a temporary delivery
 // marker inside the atomic batch, then replace it with the stable receipt.
 const statements=[],delivery=joint?crypto.randomUUID():receipt
 if(action==='send'){
 if(!valid(cake)||!safe(note)||note.length>160)return problem('Check your icing and note. Be kind and leave out contact details and links.')
 const {flavor,trim,msg,color,items}=cake
 const design=JSON.stringify({flavor,trim,msg,color,items,...(cake.shape===undefined?{}:{shape:cake.shape}),...(cake.icingPos?{icingPos:cake.icingPos}:{})})
 if(ticket)statements.push(db(`UPDATE orders SET delivery=?,baker=?,cake=?,note=?,sender_place=?,sent_at=?,held_by=NULL,hold_until=NULL
 WHERE id=? AND owner<>? AND held_by=? AND hold_until>? AND baker IS NULL AND hidden=0
 AND NOT EXISTS(SELECT 1 FROM orders WHERE delivery=?)`,delivery,id,design,note.trim(),place,now,ticket,id,id,now,receipt))
 else statements.push(db(`INSERT INTO orders(id,owner,win,created,baker,cake,kind,note,sender_place,sent_at,delivery)
 SELECT ?,'','A cake, just because!',?,?,?,'gift',?,?,?,? WHERE
 (SELECT COUNT(*) FROM orders INDEXED BY sent WHERE baker=? AND kind='gift' AND owner='' AND hidden=0)<10 AND NOT EXISTS(SELECT 1 FROM orders WHERE delivery=?)`,
 crypto.randomUUID(),now,id,design,note.trim(),place,now,delivery,id,receipt))
 }
 if(win.trim()){
 statements.push(db(`INSERT INTO orders(id,owner,win,created,origin) SELECT ?,?,?,?,? WHERE
 ${action==='send'?'EXISTS (SELECT 1 FROM orders WHERE delivery=?) AND ':''}(SELECT count(*) FROM orders INDEXED BY inbox WHERE owner=? AND hidden=0 AND baker IS NULL)<5 ON CONFLICT(id) DO NOTHING`,
 receipt,id,win.trim().replace(/\s+/g,' '),now,place,...(action==='send'?[delivery]:[]),id))
 }
 if(joint)statements.push(db('UPDATE orders SET delivery=? WHERE delivery=?',receipt,delivery))
 const results=await env.DB.batch(statements)
 if(!results[0].meta.changes){
  if(body.requestId){
   const shared=!!win.trim()&&!!await db('SELECT 1 FROM orders WHERE id=? AND owner=?',receipt,id).first()
   const sent=action==='send'&&await db("SELECT id,kind FROM orders WHERE delivery=? AND baker=?",receipt,id).first()
   if(action==='share'?shared:sent&&(ticket?sent.id===ticket:sent.kind==='gift'))return json({ok:true,shared})
  }
  return action==='share'?problem('You already have five wins waiting. Check My cakes.',429):problem(ticket?'That win is no longer available. Save your cake or try another stranger.':'Ten of your cakes are still waiting. Come back after someone opens one.',409)
 }
 return json({ok:true,shared:!!win.trim()&&!!results[joint?1:0].meta.changes})
 }
 let q
 if(action==='thank')q=db('UPDATE orders SET thanked=1 WHERE id=? AND owner=? AND baker IS NOT NULL AND hidden=0',ticket,id)
 else if(action==='remove')q=db('UPDATE orders SET hidden=1 WHERE id=? AND owner=? AND baker IS NULL',ticket,id)
 else if(action==='report')q=db('UPDATE orders SET hidden=2 WHERE id=? AND (owner=? OR (baker IS NULL AND held_by=? AND hold_until>?)) AND hidden=0',ticket,id,id,now)
 else return problem('Unknown action.')
 const r=await q.run()
 return r.meta.changes?json({ok:true}):problem('That win is no longer available.',409)
}
export default {async fetch(req,env){try{return await handle(req,env)}catch{return problem('The bakery is taking a break. Try again shortly.',503)}}}
