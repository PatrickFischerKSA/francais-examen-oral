// Shared by the page and the service worker. Never request permission or send a test here.
const pushMaintenance=(()=>{
 const base='https://francais-examen-oral-push.patrick-fischer.workers.dev'
 async function request(path,data){
  const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(data),credentials:'omit',keepalive:true,signal:AbortSignal.timeout(16000)})
  if(!res.ok)throw Error('Push '+res.status)
  return res.json()
 }
 async function applicationKey(){
  const res=await fetch(base+'/key',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!res.ok)throw Error('key')
  const {key}=await res.json()
  if(!/^[a-zA-Z0-9_-]{87}$/.test(key))throw Error('key')
  const raw=atob(key.replaceAll('-','+').replaceAll('_','/')+'=')
  return Uint8Array.from(raw,c=>c.charCodeAt(0))
 }
 async function inspect(reg,key,automatic=true,progress=()=>{}){
   let live=await reg.pushManager.getSubscription()
   const original=live?.toJSON()
   if(live){
    const currentKey=live.options?.applicationServerKey
    const wrongKey=currentKey&&(!key.every((v,i)=>new Uint8Array(currentKey)[i]===v)||currentKey.byteLength!==key.length)
    let status
    try{status=await request('/status',{sub:original})}
    catch(e){
     if(['Push 403','Push 410'].includes(e.message))status={state:'invalid'}
     else if(e.message!=='Push 409')throw e
    }
    const expired=live.expirationTime!=null&&live.expirationTime<=Date.now()
    if(expired||wrongKey||status?.state==='invalid'||(!automatic&&status?.state==='rejected')){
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
   return {live,original}
 }
 function exclusive(fn){
  return navigator.locks?navigator.locks.request('francais-examen-oral-push',fn):fn()
 }
 return {request,applicationKey,inspect,exclusive}
})()
