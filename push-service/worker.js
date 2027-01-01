import {buildPushPayload} from '@block65/webcrypto-web-push'

const origin='https://patrickfischerksa.github.io'
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, OPTIONS, POST','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store'}
const reply=(status,data={})=>Response.json(data,{status,headers:cors})
function format(zone){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
}
export function local(now,zone){
 const parts=Object.fromEntries(format(zone).formatToParts(now).map(p=>[p.type,p.value]))
 return {day:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute}
}
// Convert wall-clock time to an instant, correcting for tomorrow's UTC offset.
export function next(now,r){
 const {day,time}=local(now,r.zone)
 const tomorrow=time>=r.time||r.done===day||r.sent===day||r.mute===day
 const target=Date.parse(day+'T'+r.time+':00Z')+(tomorrow?86400000:0)
 let instant=target
 for(let n=0;n<3;n++){
  const here=local(instant,r.zone)
  const diff=target-Date.parse(here.day+'T'+here.time+':00Z')
  if(!diff||n===2&&diff<0)break
  instant+=diff
 }
 return Math.max(now+1000,instant)
}
export function allowed(sub){
 try{
  const u=new URL(sub.endpoint)
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&
   ['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com'].includes(u.hostname)&&
   u.pathname.length>10&&/^[\w-]{87}$/.test(sub.keys.p256dh)&&/^[\w-]{22}$/.test(sub.keys.auth)
 }catch{return false}
}
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname
  if(path==='/key'&&req.method==='GET')return reply(200,{key:env.PUBLIC_KEY})
  if(req.headers.get('Origin')!==origin)return reply(403)
  if(req.method==='OPTIONS')return reply(200)
  if(req.method!=='POST'||!['/sync','/delete','/test','/status'].includes(path)||req.headers.get('content-type')!=='application/json')return reply(400)
  if(Number(req.headers.get('content-length')||Infinity)>4096)return reply(413)
  let data
  try{
   data=await req.json()
   if(!allowed(data.sub))return reply(400)
   if(path==='/sync'){
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time)||typeof data.zone!=='string')return reply(400)
    format(data.zone)
   }
  }catch{return reply(400)}
  // The unguessable subscription endpoint identifies one independent alarm.
  const device=env.DEVICES.get(env.DEVICES.idFromName(data.sub.endpoint))
  return device.fetch('https://device'+path,{method:'POST',body:JSON.stringify(data)})
 }
}
export class Device{
 constructor(ctx,env){this.store=ctx.storage;this.env=env;this.ctx=ctx}
 async fetch(req){
  const {sub,time,zone,done,mute,repair}=await req.json()
  return this.ctx.blockConcurrencyWhile(async()=>{
   const old=await this.store.get('record')
   if(old&&old.sub.keys.auth!==sub.keys.auth)return reply(403)
   if(new URL(req.url).pathname==='/delete'){
    await this.store.deleteAlarm()
    await this.store.deleteAll()
    return reply(200,{deleted:true})
   }
   // A short-lived marker prevents a stale client from restoring a dead endpoint.
   if(!old&&await this.store.get('invalidUntil')>Date.now())return reply(410)
   if(new URL(req.url).pathname==='/status'){
    if(!old||old.sub.keys.p256dh!==sub.keys.p256dh)return reply(409)
    return reply(200,{at:old.testRequested?old.testRequested+30000:null,state:old.testState||'unknown'})
   }
   if(new URL(req.url).pathname==='/test'){
    if(!old||old.sub.keys.p256dh!==sub.keys.p256dh)return reply(409)
    const now=Date.now()
    if(old.testAt&&old.testAt>now)return reply(200,{at:old.testAt})
    const earliest=(old.testRequested||0)+60000
    if(now<earliest&&repair!==true)return reply(429)
    old.testState='scheduled'
    // Delay a repair test until the normal cooldown ends, even with a closed tab.
    old.testRequested=Math.max(now,earliest)
    old.testAt=old.testRequested+30000
    old.dailyAt??=await this.store.getAlarm()??next(now,old)
    await this.schedule(old)
    return reply(200,{at:old.testAt})
   }
   const now=Date.now(),{day}=local(now,zone)
   const r={...old,sub,time,zone,updated:now,sent:old?.sent||'',done:done===day?day:old?.done||'',mute:mute===day?day:old?.mute||''}
   const retry=r.retryDay===day&&time===old.time&&zone===old.zone&&![r.done,r.mute,r.sent].includes(day)
   if(!retry){delete r.retryDay;delete r.attempts}
   r.dailyAt=retry?Math.max(now+1000,old.dailyAt):next(now,r)
   await this.schedule(r)
   return reply(200,{next:r.dailyAt})
  })
 }
 // A device has one alarm. Keep both deadlines so neither replaces the other.
 async schedule(record){
  await this.store.put('record',record)
  await this.store.setAlarm(Math.min(record.dailyAt,record.testAt??Infinity))
 }
 async deliver(r,data,topic,ttl){
  const vapid={subject:origin+'/francais-examen-oral/',publicKey:this.env.PUBLIC_KEY,privateKey:this.env.PRIVATE_KEY}
  const payload=await buildPushPayload({data,options:{ttl,topic,urgency:topic==='francais-test'?'high':'normal'}},r.sub,vapid)
  const current=await this.store.get('record')
  if(!current||current.sub.keys.auth!==r.sub.keys.auth)return
  if(data.kind!=='test'&&(current.updated!==r.updated||[current.done,current.mute,current.sent].includes(data.day)))return
  return fetch(r.sub.endpoint,{...payload,redirect:'error'})
 }
 async alarm(){
  const r=await this.store.get('record')
  if(!r){if(await this.store.get('invalidUntil')<=Date.now())await this.store.deleteAll();return}
  const now=Date.now(),{day,time}=local(now,r.zone)
  if(now-r.updated>90*86400000)return this.store.deleteAll()
  if(r.testAt&&r.testAt<=now){
   // Consume the one-shot request before sending. A failed test must not
   // cancel tomorrow's reminder or result in repeated test messages.
   const at=r.testAt,expires=at+180000
   r.testState=now<expires?'sending':'expired'
   delete r.testAt
   r.dailyAt??=next(now,r)
   await this.schedule(r)
   if(now>=expires)return
   let state='failed'
   try{
    const response=await this.deliver(r,{kind:'test',at,expires},'francais-test',180)
    if(!response)return
    const code=response.status
    state=response.ok?'accepted':[404,410].includes(code)?'invalid':
     code===429?'limited':[401,403].includes(code)?'credentials':code>=500?'unavailable':'rejected'
   }catch{state='failed'}
   await this.ctx.blockConcurrencyWhile(async()=>{
    const latest=await this.store.get('record')
    if(!latest||latest.testRequested!==r.testRequested)return
    latest.testState=state
    await this.store.put('record',latest)
   })
   return
  }
  if((r.dailyAt&&now<r.dailyAt)||time<r.time||[r.done,r.sent,r.mute].includes(day)){
   if(!r.dailyAt||r.dailyAt<=now)r.dailyAt=next(now,r)
   return this.schedule(r)
  }
  let response
  try{response=await this.deliver(r,{day,expires:now+600000},'francais-daily',600)}
  catch{response={status:503}}
  if(!response)return
  const latest=await this.store.get('record')
  if(!latest||latest.updated!==r.updated)return
  if([404,410].includes(response.status)){
   await this.store.deleteAll()
   const until=now+86400000
   await this.store.put('invalidUntil',until)
   return this.store.setAlarm(until)
  }
  const attempts=latest.retryDay===day?latest.attempts:0
  delete latest.retryDay
  delete latest.attempts
  if((response.status>=500||response.status===429)&&attempts<2){
   const wait=response.headers?.get('Retry-After')
   const delay=wait?(Number(wait)*1000||Date.parse(wait)-now):0
   const retryAt=now+Math.max(attempts?300000:60000,delay||0)
   if(retryAt<=now+600000&&local(retryAt,r.zone).day===day){
    latest.dailyAt=retryAt
    latest.retryDay=day
    latest.attempts=attempts+1
    return this.schedule(latest)
   }
  }
  if(response.ok)latest.sent=day
  latest.dailyAt=next(Date.now(),latest)
  await this.schedule(latest)
 }
}
