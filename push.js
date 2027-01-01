const phonePush=(()=>{
 const base='https://francais-examen-oral-push.patrick-fischer.workers.dev'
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
 async function request(path,data){
  const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(data),credentials:'omit',keepalive:true,signal:AbortSignal.timeout(16000)})
  if(!res.ok)throw Error('Push '+res.status)
  return res.json()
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
  const key=JSON.stringify([today,data])
  if(!force&&signature===key)return queue
  signature=key
  queue=queue.then(async()=>{
   try{
    await remember({active:true,...data})
    await request('/sync',{...data,sub})
    message('')
    return true
   }catch{
    signature=''
    message('Push-Abgleich ausstehend. Öffne die Seite bei aktiver Verbindung erneut.')
    return false
   }
  })
  return queue
 }
 async function applicationKey(){
  const res=await fetch(base+'/key',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!res.ok)throw Error('key')
  const {key}=await res.json()
  if(!/^[a-zA-Z0-9_-]{87}$/.test(key))throw Error('key')
  const raw=atob(key.replaceAll('-','+').replaceAll('_','/')+'=')
  return Uint8Array.from(raw,c=>c.charCodeAt(0))
 }
 async function enable(prefs){
  if(!supported)return false
  const permission=await Notification.requestPermission()
  if(permission!=='granted')return false
  const reg=await worker()
  subscription=await reg.pushManager.getSubscription()
  if(!subscription){
   const raw=await applicationKey()
   subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw})
  }
  localStorage.setItem(localKey,JSON.stringify(subscription.toJSON()))
  return send(prefs,true)
 }
 async function disable(){
  const sub=read()
  if(!sub)return true
  signature=''
  await queue
  await remember({active:false})
  try{
   await request('/delete',{sub})
   const reg=await navigator.serviceWorker.getRegistration('./')
   const live=await reg?.pushManager?.getSubscription()
   if(live)await live.unsubscribe()
   localStorage.removeItem(localKey)
   message('')
   return true
  }catch{
   message('Abmeldung ausstehend. Bitte online nochmals speichern.')
   return false
  }
 }
 async function restore(prefs){
  if(repairing||!read())return
  if(!prefs.notify||!prefs.enabled||!supported||Notification.permission!=='granted'){
   if(supported)await disable()
   return
  }
  try{
   const reg=await worker()
   const live=await reg.pushManager.getSubscription()
   if(!live){message('Bitte Push erneut aktivieren.');return}
   localStorage.setItem(localKey,JSON.stringify(live.toJSON()))
   await send(prefs,true)
  }catch{message('Bitte Push-Einstellungen prüfen.')}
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
 async function repair(prefs,progress){
  if(repairing||!supported||!navigator.onLine)throw Error('unavailable')
  repairing=true
  try{
   if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')throw Error('permission')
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
   let live=await reg.pushManager.getSubscription()
   const original=live?.toJSON()
   if(live){
    const currentKey=live.options?.applicationServerKey
    const wrongKey=currentKey&&(!key.every((v,i)=>new Uint8Array(currentKey)[i]===v)||currentKey.byteLength!==key.length)
    let status
    try{status=await request('/status',{sub:original})}
    catch(e){
     if(e.message==='Push 403')status={state:'invalid'}
     else if(e.message!=='Push 409')throw e
    }
    const expired=live.expirationTime!=null&&live.expirationTime<=Date.now()
    if(expired||wrongKey||['invalid','rejected'].includes(status?.state)){
     progress('Ich erneuere die ungültige Push-Anmeldung …')
     await live.unsubscribe()
     if(await reg.pushManager.getSubscription())throw Error('unsubscribe')
     live=null
    }
   }
   if(!live){
    progress('Ich verbinde dieses Gerät mit dem Versanddienst …')
    live=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
   }
   const sub=live.toJSON()
   localStorage.setItem(localKey,JSON.stringify(sub))
   signature=''
   progress('Ich gleiche Uhrzeit und Tagesabschluss ab …')
   if(!await send(prefs,true))throw Error('sync')
   const stale=new Map([previous,original].filter(Boolean).map(x=>[x.endpoint,x]))
   stale.delete(sub.endpoint)
   for(const old of stale.values())await request('/delete',{sub:old}).catch(()=>{})
   return original?.endpoint===sub.endpoint?'Anmeldung geprüft und abgeglichen.':'Anmeldung erneuert.'
  }finally{repairing=false}
 }
 return {supported,apple,needsInstall,enable,disable,restore,send,test,repair,diagnose,active:()=>!!read(),warning:()=>warning}
})()
