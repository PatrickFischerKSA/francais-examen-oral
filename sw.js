const tag='francais-examen-oral-daily'
const app=new URL('./',self.location.href)
const stateURL=new URL('reminder-state',app)
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('push',event=>event.waitUntil((async()=>{
 const data=event.data?.json()
 const now=new Date()
 const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
 if(!data||data.day!==today||Date.now()>data.expires)return
 const cache=await caches.open(tag)
 const response=await cache.match(stateURL)
 const state=response&&await response.json()
 if(!state?.active||state.done===today||state.mute===today||state.shown===today)return
 await self.registration.showNotification('Français · On y va ?',{
  body:'Dein 5-Minuten-Training ist noch offen. Übe jetzt für deine Serie.',
  icon:new URL('icon-192.png',app).href,tag,lang:'de',renotify:false
 })
 await cache.put(stateURL,Response.json({...state,shown:today}))
})()))
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
  const url=app.href+'#training'
  const tabs=await self.clients.matchAll({type:'window'})
  const tab=tabs.find(c=>c.url.split('#')[0]===app.href)
  if(!tab)return self.clients.openWindow(url)
  await tab.focus()
  tab.postMessage('open-daily-training')
 })())
})
