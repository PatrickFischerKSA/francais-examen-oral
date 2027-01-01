const phonePush=(()=>{
 const {request,applicationKey,inspect,exclusive}=pushMaintenance
 const tag='francais-examen-oral-daily'
 const localKey=tag+'-subscription'
 const stateURL=new URL('reminder-state',location.href)
 const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const needsInstall=apple&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches)
 const supported=!needsInstall&&isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&'caches' in window
 let registration,subscription,signature='',queue=Promise.resolve(),warning=''
 function read(){
  try{return JSON.parse(localStorage.getItem(localKey))}catch{return null}
 }
 function message(text){
  warning=text
  if(text)by('reminderResult').textContent=text
 }
 async function worker(){
  if(!registration){
   await navigator.serviceWorker.register('./sw.js',{scope:'./'})
   registration=await navigator.serviceWorker.ready
  }
  return registration
 }
 async function remember(state){
  const cache=await caches.open(tag)
  const prior=await cache.match(stateURL)
  const old=prior&&await prior.json()
  await cache.put(stateURL,Response.json({...state,shown:old?.shown}))
  const {today}=streak.status()
  if(!state.active||state.done===today||state.mute===today){
   const reg=await navigator.serviceWorker.getRegistration('./')
   if(reg)for(const note of await reg.getNotifications({tag}))note.close()
  }
 }
 function send(prefs,force=false){
  const sub=read()
  if(!sub)return Promise.resolve(false)
  const {today,done}=streak.status()
  const data={time:prefs.time,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,
   done:done?today:'',mute:prefs.dismissed===today||prefs.sent===today?today:''}
  const key=JSON.stringify([today,data,sub.endpoint])
  if(!force&&signature===key)return queue
  signature=key
  queue=queue.then(async()=>{
   try{
    await remember({active:true,...data,sub,updated:Date.now()})
    await request('/sync',{...data,sub})
    message('')
    periodic(true)
    return true
   }catch{
    signature=''
    navigator.serviceWorker.getRegistration('./').then(reg=>reg?.sync?.register(tag+'-retry')).catch(()=>{})
    message('Push-Abgleich ausstehend. Die App versucht es bei aktiver Verbindung erneut.')
    return false
   }
  })
  return queue
 }
 async function enable(prefs){
  if(!supported)return false
  const permission=await Notification.requestPermission()
  if(permission!=='granted')return false
  return exclusive(async()=>{
   const reg=await worker()
   subscription=await reg.pushManager.getSubscription()
   if(!subscription){
    const raw=await applicationKey()
    subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw})
   }
   localStorage.setItem(localKey,JSON.stringify(subscription.toJSON()))
   return send(prefs,true)
  })
 }
 async function periodic(on){
  try{
   const reg=await navigator.serviceWorker.getRegistration('./')
   if(!reg?.periodicSync)return
   const name=tag+'-check'
   if(!on)return await reg.periodicSync.unregister(name)
   if(!(await reg.periodicSync.getTags()).includes(name))
    await reg.periodicSync.register(name,{minInterval:12*3600000})
  }catch{} // Optional. Browsers decide whether and when the event runs.
 }
 async function disable(){
  if(!supported)return true
  await periodic(false)
  const sub=read()
  signature=''
  await queue
  await remember({active:false})
  try{
   if(sub)await request('/delete',{sub})
   const reg=await navigator.serviceWorker.getRegistration('./')
   const live=await reg?.pushManager?.getSubscription()
   if(live){
    if(live.endpoint!==sub?.endpoint)await request('/delete',{sub:live.toJSON()})
    await live.unsubscribe()
   }
   localStorage.removeItem(localKey)
   message('')
   return true
  }catch{
   message('Abmeldung ausstehend. Bitte online nochmals speichern.')
   return false
  }
 }
 function optedIn(){
  try{
   const prefs=JSON.parse(localStorage.getItem('examen-oral-reminder-v1'))
   return prefs?.enabled&&prefs.notify
  }catch{return false}
 }
 let lastCheck=0
 async function restore(prefs,force=false){
  if(!supported||repairing||!prefs.notify||!prefs.enabled||!optedIn())return
  const info=by('pushHealth')
  if(Notification.permission!=='granted'){info.textContent='Mitteilungen sind nicht freigegeben. Prüfe die Berechtigung.';return}
  if(!navigator.onLine){if(read())await send(prefs);info.textContent='Die Prüfung startet wieder, sobald du online bist.';return}
  if(!force&&Date.now()-lastCheck<300000)return
  lastCheck=Date.now()
  const before=read()
  try{
   const result=await repair(prefs,()=>{},true)
   if(!result)return
   const fixed=!before||before.endpoint!==read()?.endpoint
   info.textContent=(fixed?'Anmeldung automatisch erneuert':'Anmeldung geprüft')+' · '+new Date().toLocaleTimeString('de-CH')
  }catch{
   if(read()&&optedIn())await send(prefs)
   info.textContent='Automatische Prüfung offen. Die App versucht es erneut. Bei Bedarf kannst du unten selbst reparieren.'
  }
 }
 async function test(repair=false){
  if(!supported||Notification.permission!=='granted')throw Error('inactive')
  const reg=await worker()
  const live=await reg.pushManager.getSubscription()
  const sub=read()
  if(!sub||!live||live.toJSON().endpoint!==sub.endpoint)throw Error('inactive')
  await queue
  const result=await request('/test',{sub,repair})
  if(!Number.isFinite(result.at))throw Error('missing schedule')
  return result.at
 }
 async function diagnose(last){
  const sub=read()
  if(!sub)return 'off'
  const reg=await navigator.serviceWorker.getRegistration('./')
  if(!reg?.active)return 'worker'
  const live=await reg.pushManager.getSubscription()
  if(!live||live.toJSON().endpoint!==sub.endpoint)return 'invalid'
  const cache=await caches.open(tag)
  const response=await cache.match(new URL('last-test-receipt',location.href))
  const receipt=response&&await response.json()
  if(last&&receipt?.at===last)return {at:last,device:receipt.state}
  if(!navigator.onLine)throw Error('offline')
  const status=await request('/status',{sub})
  return {...status,device:receipt?.at===status.at?receipt?.state:null}
 }
 let repairing=false
 async function repair(prefs,progress,automatic=false){
  if(repairing||!supported||!navigator.onLine)throw Error('unavailable')
  repairing=true
  try{
   if(Notification.permission!=='granted'&&(automatic||await Notification.requestPermission()!=='granted'))throw Error('permission')
   return await exclusive(async()=>{
    if(automatic&&!optedIn())return
    await queue
    progress('Ich prüfe den Versanddienst und aktualisiere den Hintergrundempfang …')
    const key=await applicationKey()
    const previous=read()
    // Verify storage access before making any changes to an existing subscription.
    localStorage.setItem(localKey+'-probe','1')
    localStorage.removeItem(localKey+'-probe')
    await caches.open(tag)
    const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    if(!reg.active){
     await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('worker')),15000))])
    }
    registration=reg
    const {live,original}=await inspect(reg,key,automatic,progress)
    const sub=live.toJSON()
    localStorage.setItem(localKey,JSON.stringify(sub))
    signature=''
    progress('Ich gleiche Uhrzeit und Tagesabschluss ab …')
    if(automatic&&!optedIn())throw Error('off')
    if(!await send(prefs,true))throw Error('sync')
    const stale=new Map([previous,original].filter(Boolean).map(x=>[x.endpoint,x]))
    stale.delete(sub.endpoint)
    for(const old of stale.values())await request('/delete',{sub:old}).catch(()=>{})
    return original?.endpoint===sub.endpoint?'Anmeldung geprüft und abgeglichen.':'Anmeldung erneuert.'
   })
  }finally{repairing=false}
 }
 return {supported,apple,needsInstall,enable,disable:()=>exclusive(disable),restore,send:prefs=>exclusive(()=>optedIn()&&send(prefs)),test,repair,diagnose,active:()=>!!read(),warning:()=>warning}
})()
