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
  if(req.method!=='POST'||!['/sync','/delete'].includes(path)||req.headers.get('content-type')!=='application/json')return reply(400)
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
  const {sub,time,zone,done,mute}=await req.json()
  return this.ctx.blockConcurrencyWhile(async()=>{
   const old=await this.store.get('record')
   if(old&&old.sub.keys.auth!==sub.keys.auth)return reply(403)
   if(new URL(req.url).pathname==='/delete'){
    await this.store.deleteAlarm()
    await this.store.deleteAll()
    return reply(200,{deleted:true})
   }
   const now=Date.now(),{day}=local(now,zone)
   const r={sub,time,zone,updated:now,sent:old?.sent||'',done:done===day?day:old?.done||'',mute:mute===day?day:old?.mute||''}
   const alarm=next(now,r)
   await this.store.put('record',r)
   await this.store.setAlarm(alarm)
   return reply(200,{next:alarm})
  })
 }
 async alarm(){
  const r=await this.store.get('record')
  if(!r)return
  const now=Date.now(),{day,time}=local(now,r.zone)
  if(now-r.updated>90*86400000)return this.store.deleteAll()
  if(time<r.time||[r.done,r.sent,r.mute].includes(day))return this.store.setAlarm(next(now,r))
  const vapid={subject:origin+'/francais-examen-oral/',publicKey:this.env.PUBLIC_KEY,privateKey:this.env.PRIVATE_KEY}
  const payload=await buildPushPayload({data:{day,expires:now+600000},options:{ttl:600,topic:'francais-daily',urgency:'normal'}},r.sub,vapid)
  const current=await this.store.get('record')
  if(!current||current.updated!==r.updated||current.done===day||current.mute===day)return
  const response=await fetch(r.sub.endpoint,{...payload,redirect:'error'})
  const latest=await this.store.get('record')
  if(!latest||latest.updated!==r.updated)return
  if([404,410].includes(response.status))return this.store.deleteAll()
  if(!response.ok&&(response.status>=500||response.status===429))throw Error('Push service temporarily unavailable')
  if(response.ok){latest.sent=day;await this.store.put('record',latest)}
  await this.store.setAlarm(next(Date.now(),latest))
 }
}
