importScripts('./maintenance.js')
const tag='francais-examen-oral-daily'
const app=new URL('./',self.location.href)
const stateURL=new URL('reminder-state',app)
async function receipt(at,state){
 if(!Number.isFinite(at))return
 try{
  const cache=await caches.open(tag)
  const url=new URL('last-test-receipt',app)
  const old=await cache.match(url)
  if(old&&(await old.json()).at>at)return
  await cache.put(url,Response.json({at,state}))
  for(const tab of await self.clients.matchAll({type:'window'}))tab.postMessage('push-diagnosis')
 }catch{} // Storing a receipt must never prevent display.
}
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('push',event=>event.waitUntil((async()=>{
 const data=event.data?.json()
 const now=new Date()
 const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
 if(!data||!Number.isFinite(data.expires))return
 const test=data.kind==='test'
 if(Date.now()>data.expires)return test?receipt(data.at,'expired'):undefined
 const cache=await caches.open(tag)
 const response=await cache.match(stateURL)
 const state=response&&await response.json()
 if(!state?.active)return test?receipt(data.at,'inactive'):undefined
 if(test){
  try{
   await self.registration.showNotification('Français · Testbenachrichtigung',{
    body:'Ça marche ! Dein Smartphone empfängt die Push-Mitteilungen.',
    icon:new URL('icon-192.png',app).href,tag:tag+'-test',lang:'de',renotify:true,data:{at:data.at}
   })
  }catch{return receipt(data.at,'displayError')}
  return receipt(data.at,'display')
 }
 if(data.day!==today||state.done===today||state.mute===today||state.shown===today)return
 await self.registration.showNotification('Français · On y va ?',{
  body:'Dein 5-Minuten-Training ist noch offen. Übe jetzt für deine Serie.',
  icon:new URL('icon-192.png',app).href,tag,lang:'de',renotify:false
 })
 await cache.put(stateURL,Response.json({...state,shown:today}))
})()))
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
  const test=event.notification.tag===tag+'-test'
  if(test)await receipt(event.notification.data?.at,'opened')
  const url=app.href+(test?'#erinnerung':'#training')
  const tabs=await self.clients.matchAll({type:'window'})
  const tab=tabs.find(c=>c.url.split('#')[0]===app.href)
  if(!tab)return self.clients.openWindow(url)
  await tab.focus()
  tab.postMessage(test?'open-reminder':'open-daily-training')
 })())
})

// Best effort only. The browser decides when a closed app may run.
async function checkBackground(){
 const {exclusive,inspect,request,applicationKey}=pushMaintenance
 return exclusive(async()=>{
  const cache=await caches.open(tag)
  const read=async()=> (await cache.match(stateURL))?.json()
  const state=await read()
  if(!state?.active||!state.updated||Date.now()-state.updated>90*86400000)return
  if(Notification.permission!=='granted')return
  const key=await applicationKey()
  const {live,original}=await inspect(self.registration,key)
  const sub=live.toJSON()
  const latest=await read()
  if(!latest?.active||latest.updated!==state.updated)return
  const {time,done,mute}=latest
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
  await request('/sync',{time,zone,done,mute,sub})
  const stale=new Map([state.sub,original].filter(Boolean).map(x=>[x.endpoint,x]))
  stale.delete(sub.endpoint)
  for(const old of stale.values())await request('/delete',{sub:old}).catch(()=>{})
  const current=await read()
  if(current?.active&&current.updated===state.updated)
   await cache.put(stateURL,Response.json({...current,sub,zone}))
  for(const tab of await self.clients.matchAll({type:'window'}))tab.postMessage('push-refreshed')
 })
}
self.addEventListener('pushsubscriptionchange',event=>event.waitUntil(checkBackground()))
self.addEventListener('periodicsync',event=>{
 if(event.tag===tag+'-check')event.waitUntil(checkBackground())
})
self.addEventListener('sync',event=>{
 if(event.tag===tag+'-retry')event.waitUntil(checkBackground())
})
