// Run after node build.js. Never calls the network. Invokes the bundled
// Worker in one process with a disposable, serialized SQLite database.
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import app from './dist/server/index.js'

const read=path=>readFileSync(path,'utf8')
const origin='https://bakery.test'
const journal=JSON.parse(read('drizzle/meta/_journal.json'))
const count=Number(process.argv[2]||100)
assert.ok(Number.isInteger(count)&&count>=2&&count%2===0)
const db=new DatabaseSync(':memory:')
for(const {tag} of journal.entries)db.exec(read('drizzle/'+tag+'.sql'))
// Include older deliveries, so full history scans don't look cheap.
db.exec(`WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<10000)
 INSERT INTO orders(id,owner,win,created,baker,cake,sent_at)
 SELECT 'old'||x,'reader'||x,'I ran!',x,'writer'||x,'{}',x FROM n`)
let trips=0,statements=0,requests=0
const start=performance.now()
function execute(sql,args,mode){
 statements++
 const q=db.prepare(sql)
 if(mode==='first')return q.get(...args)??null
 return q.columns().length?{results:q.all(...args)}:{meta:q.run(...args)}
}
const env={DB:{
 prepare(sql){return {bind(...args){
  const query=mode=>{trips++;return execute(sql,args,mode)}
  return {first:()=>query('first'),run:()=>query(),all:()=>query(),execute:()=>execute(sql,args)}
 }}},
 batch(queries){
  trips++;db.exec('BEGIN')
  try{const results=queries.map(q=>q.execute());db.exec('COMMIT');return results}
  catch(e){db.exec('ROLLBACK');throw e}
 }
}}
const people=Array.from({length:count},(_,id)=>({id}))
async function visit(player,data,expected=200){
 requests++
 const headers={origin,'content-type':'application/json'}
 if(player.cookie)headers.cookie=player.cookie
 const r=await app.fetch(new Request(origin+'/bakery',{headers,method:data?'POST':'GET',body:data?JSON.stringify(data):undefined}),env)
 if(!player.cookie)player.cookie=r.headers.get('set-cookie').split(';')[0]
 const result=await r.json()
 assert.ok([].concat(expected).includes(r.status),JSON.stringify(result))
 return result
}
async function wave(players,fn){
 return Promise.all(players.map(fn))
}
const cake=id=>({shape:id%4,flavor:id%8,color:id%12,trim:true,msg:'nice work!',icingPos:[120,90],
 items:Array.from({length:12},(_,i)=>[i,90+i*5,90,1])})
await wave(people,async p=>{
 const state=await visit(p)
 assert.deepEqual(state.mine,[])
 assert.equal(state.waiting,false)
 assert.equal(state.resume,false)
})
assert.equal(new Set(people.map(p=>p.cookie)).size,count)
const cold={requests,trips,statements}
assert.equal(cold.trips,count)
const left=people.slice(0,count/2),right=people.slice(count/2)
async function exchange(writers,bakers){
 await wave(writers,p=>visit(p,{action:'share',win:'I finished book '+p.id}))
 const matches=await wave(bakers,async p=>{
  const {match}=await visit(p,{action:'match'})
  assert.ok(match)
  p.order=match
  return match.id
 })
 assert.equal(new Set(matches).size,writers.length)
 await wave(people,p=>visit(p))
 await wave(bakers,p=>visit(p,{action:'send',id:p.order.id,cake:cake(p.id),note:'Cheers! '+p.order.win}))
 await wave(writers,async p=>{
  const row=(await visit(p)).mine.find(m=>m.mine)
  assert.ok(row)
  assert.equal(row.note,'Cheers! I finished book '+p.id)
  assert.ok(matches.includes(row.id))
  await visit(p,{action:'thank',id:row.id})
 })
 await wave(bakers,async p=>{
  const sent=(await visit(p)).mine.find(m=>m.id===p.order.id)
  assert.equal(sent.mine,0)
  assert.deepEqual(JSON.parse(sent.cake),cake(p.id))
  assert.equal(sent.thanked,1)
 })
}
await exchange(left,right)
await exchange(right,left)
const total=db.prepare('SELECT count(*) AS n FROM orders WHERE thanked=1').get().n
assert.equal(total,count)
// All other players try to unwrap a single gift at the same time.
await visit(people[0],{action:'send',cake:cake(0)})
const claims=await wave(people.slice(1),async p=>{
 const data=await visit(p,{action:'claim'},[200,409])
 return !!data.gift
})
assert.equal(claims.filter(Boolean).length,1)
console.log({players:count,cold,delivered:total,thankYous:total,claimAttempts:count-1,giftsClaimed:1,requests,trips,statements,elapsedMs:Math.round(performance.now()-start)})
// A second wave of brand-new guests sees a full queue before anyone takes a win.
await wave(people,p=>visit(p,{action:'share',win:'I did a cartwheel '+p.id}))
const guests=people.map(()=>({}))
await wave(guests,async p=>assert.ok((await visit(p)).waiting))
const tickets=await wave(guests,async p=>{
 const {match}=await visit(p,{action:'match'})
 assert.ok(match)
 return match.id
})
assert.equal(new Set(tickets).size,count)
assert.equal((await visit({})).waiting,false)
console.log({newGuests:count,uniqueReservations:new Set(tickets).size})
db.close()
