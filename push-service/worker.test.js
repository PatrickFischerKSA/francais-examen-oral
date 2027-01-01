import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,generateKeyPairSync} from 'node:crypto'
import {Device,next,allowed} from './worker.js'

function keys(){
 const {x,y,d}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'})
 return {PUBLIC_KEY:Buffer.concat([Buffer.from([4]),Buffer.from(x,'base64url'),Buffer.from(y,'base64url')]).toString('base64url'),PRIVATE_KEY:d}
}
const r={time:'18:00',zone:'Europe/Zurich'}
test('Swiss local time, including both daylight saving switches and completed days',()=>{
 for(const [from,expected] of [['2026-03-28T19:00Z','2026-03-29T16:00Z'],['2026-10-24T19:00Z','2026-10-25T17:00Z'],['2026-10-24T11:00Z','2026-10-24T16:00Z']]){
  assert.equal(next(Date.parse(from),r),Date.parse(expected))
 }
 assert.equal(next(Date.parse('2026-10-24T09:00Z'),{...r,done:'2026-10-24'}),Date.parse('2026-10-25T17:00Z'))
})
test('only pending days are sent; payload is encrypted; duplicates are skipped',async t=>{
 const sub={endpoint:'https://web.push.apple.com/example-not-a-real-device',keys:{auth:randomBytes(16).toString('base64url'),p256dh:keys().PUBLIC_KEY}}
 assert(allowed(sub))
 const now=Date.parse('2026-03-29T16:00Z')
 const store=new Map()
 store.put=store.set
 store.setAlarm=n=>store.next=n
 const obj=new Device({storage:store},keys())
 t.mock.method(Date,'now',()=>now)
 const spy=t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(url,sub.endpoint)
  assert.equal(options.headers['content-encoding'],'aes128gcm')
  assert(options.body.byteLength>100)
  return new Response(null,{status:201})
 })
 for(const name of ['mute','sent','done']){
  store.set('record',{...r,sub,updated:now,[name]:'2026-03-29'})
  await obj.alarm()
  assert.equal(spy.mock.callCount(),0)
 }
 store.set('record',{...r,sub,updated:now})
 await obj.alarm()
 await obj.alarm()
 assert.equal(spy.mock.callCount(),1)
 assert.equal(store.next,Date.parse('2026-03-30T16:00Z'))
})

test('a delayed device test survives sync, fires after completion and leaves tomorrow unchanged',async t=>{
 const sub={endpoint:'https://web.push.apple.com/example-test-device',keys:{auth:randomBytes(16).toString('base64url'),p256dh:keys().PUBLIC_KEY}}
 let now=Date.parse('2026-03-29T16:30Z')
 const store=new Map()
 store.put=store.set
 store.setAlarm=n=>store.next=n
 store.deleteAlarm=()=>store.next=null
 store.deleteAll=()=>store.clear()
 const obj=new Device({storage:store,blockConcurrencyWhile:fn=>fn()},keys())
 t.mock.method(Date,'now',()=>now)
 const calls=[]
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(url,sub.endpoint)
  assert.equal(options.headers['content-encoding'],'aes128gcm')
  calls.push(options.headers.topic)
  return new Response(null,{status:201})
 })
 const send=path=>obj.fetch(new Request('https://device/'+path,{method:'POST',body:JSON.stringify({...r,sub,done:'2026-03-29'})}))
 assert.equal((await send('test')).status,409)
 await send('sync')
 const daily=store.next
 const at=(await (await send('test')).json()).at
 assert.equal(at,now+30000)
 now+=10000
 assert.equal((await (await send('test')).json()).at,at)
 await send('sync')
 assert.equal(store.next,at)
 await obj.alarm()
 assert.equal(calls.length,0)
 now=at
 await obj.alarm()
 assert.deepEqual(calls,['francais-test'])
 assert.equal(store.next,daily)
 assert.equal(store.get('record').sent,'')
 assert.equal((await send('test')).status,429)
 now=daily
 await obj.alarm()
 assert.deepEqual(calls,['francais-test','francais-daily'])
 await send('test')
 await send('delete')
 now+=30000
 await obj.alarm()
 assert.equal(calls.length,2)
})

test('diagnostics distinguish acceptance, expiration, provider and network errors without exposing subscriptions',async t=>{
 const sub={endpoint:'https://web.push.apple.com/example-test-device',keys:{auth:randomBytes(16).toString('base64url'),p256dh:keys().PUBLIC_KEY}}
 let now=Date.parse('2026-03-29T16:30Z'),code
 const store=new Map()
 store.put=store.set
 store.setAlarm=n=>store.next=n
 const obj=new Device({storage:store,blockConcurrencyWhile:fn=>fn()},keys())
 t.mock.method(Date,'now',()=>now)
 t.mock.method(globalThis,'fetch',async()=>{if(!code)throw Error();return new Response(null,{status:code})})
 const send=(path,subscription=sub)=>obj.fetch(new Request('https://device/'+path,{method:'POST',body:JSON.stringify({...r,sub:subscription})}))
 await send('sync')
 assert.equal((await send('status',{...sub,keys:{...sub.keys,auth:'other'}})).status,403)
 for(const [status,state] of [[201,'accepted'],[410,'invalid'],[403,'credentials'],[429,'limited'],[500,'unavailable'],[400,'rejected'],[0,'failed'],[null,'expired']]){
  code=status
  const {at}=await (await send('test')).json()
  assert.deepEqual(await (await send('status')).json(),{at,state:'scheduled'})
  now=at+(status===null?200000:0)
  await obj.alarm()
  await send('sync')
  assert.deepEqual(await (await send('status')).json(),{at,state})
  now+=61000
 }
})

test('one repair click schedules one retry after cooldown without changing daily reminders',async t=>{
 const sub={endpoint:'https://web.push.apple.com/test-repair-device',keys:{auth:randomBytes(16).toString('base64url'),p256dh:keys().PUBLIC_KEY}}
 let now=Date.parse('2026-03-29T16:30Z')
 const store=new Map()
 store.put=store.set
 store.setAlarm=n=>store.next=n
 const obj=new Device({storage:store,blockConcurrencyWhile:fn=>fn()},keys())
 t.mock.method(Date,'now',()=>now)
 const deliveries=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:201}))
 const send=(path,repair=false)=>obj.fetch(new Request('https://device/'+path,{method:'POST',body:JSON.stringify({...r,sub,repair,done:'2026-03-29'})}))
 await send('sync')
 const daily=store.next
 const first=(await (await send('test')).json()).at
 now=first
 await obj.alarm()
 assert.equal((await send('test')).status,429)
 const at=(await (await send('test',true)).json()).at
 assert.equal(at,first+60000)
 assert.equal((await (await send('test',true)).json()).at,at)
 await send('sync')
 assert.equal(store.next,at)
 now=at
 await obj.alarm()
 assert.equal(deliveries.mock.callCount(),2)
 assert.equal(store.next,daily)
 assert.equal(store.get('record').done,'2026-03-29')
})

test('daily retries survive sync, respect completion and stop after two retries',async t=>{
 const sub={endpoint:'https://web.push.apple.com/example-retry-device',keys:{auth:randomBytes(16).toString('base64url'),p256dh:keys().PUBLIC_KEY}}
 let now=Date.parse('2026-03-29T15:59Z')
 const store=new Map()
 store.put=store.set
 store.deleteAll=store.clear
 store.setAlarm=n=>store.next=n
 const obj=new Device({storage:store,blockConcurrencyWhile:fn=>fn()},keys())
 t.mock.method(Date,'now',()=>now)
 let code=503
 const calls=t.mock.method(obj,'deliver',async()=>{if(!code)throw Error();return new Response(null,{status:code})})
 const send=(path,done)=>obj.fetch(new Request('https://device/'+path,{method:'POST',body:JSON.stringify({...r,sub,done})}))
 await send('sync')
 for(const delay of [60000,300000,86400000-360000]){
  now=store.next
  await obj.alarm()
  await send('sync')
  assert.equal(store.next,now+delay)
 }
 now=store.next
 code=0
 await obj.alarm()
 assert.equal(store.next,now+60000)
 await send('sync','2026-03-30')
 assert.equal(store.next,now+86400000)
 assert.equal(calls.mock.callCount(),4)
 now=store.next
 code=410
 await obj.alarm()
 assert(!store.has('record'))
 assert.equal((await send('status')).status,410)
 assert.equal((await send('sync')).status,410)
 now=store.next
 await obj.alarm()
 assert.equal(store.size,0)
})
