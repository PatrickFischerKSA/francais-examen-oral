;(()=>{
 const key='examen-oral-reminder-v1'
 const tag='francais-examen-oral-daily'
 const valid=time=>/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
 const supported=window.isSecureContext&&'Notification' in window&&typeof Notification.requestPermission==='function'
 const preferences=by('reminder')
 const enabled=by('reminderEnabled'),notify=by('reminderNotify'),time=by('reminderTime')
 const defaults={enabled:true,time:'18:00',notify:false}
 let settings={...defaults},stored=true,active=null
 function read(){
  if(!stored)return
  try{
   const saved=JSON.parse(localStorage.getItem(key))
   settings=valid(saved?.time)?saved:{...defaults}
  }catch{stored=false}
 }
 function save(){
  try{localStorage.setItem(key,JSON.stringify(settings));stored=true}catch{stored=false}
 }
 const testButton=by('pushTest'),testStatus=by('pushTestStatus')
 let pendingTest=false,scheduledAt=0,repairing=false
 const repairButton=by('repairPush'),repairInfo=by('repairInfo')
 function updateRepair(){
  const state=by('diagnosticResult').dataset.state
  const blocked=!phonePush.supported||Notification.permission==='denied'
  const waiting=scheduledAt>Date.now()||state==='scheduled'||state==='sending'
  repairButton.disabled=blocked||!navigator.onLine||waiting||repairing||pendingTest||by('reminderSave').disabled
  repairButton.textContent=repairing?'Reparatur läuft …':
   !settings.notify||!phonePush.active()?'Push aktivieren und testen':'Reparieren und erneut testen'
 }
 window.addEventListener('diagnosticchange',updateRepair)
 window.addEventListener('online',updateRepair)
 window.addEventListener('offline',updateRepair)
 function planned(at){
  scheduledAt=at
  diagnosis.remember(at)
  setTimeout(()=>{if(preferences.open)testReady()},Math.max(0,at-Date.now())+250)
 }
 repairButton.onclick=async()=>{
  if(repairButton.disabled||repairing||!time.reportValidity()||!valid(time.value))return
  const progress=text=>{repairInfo.textContent=text}
  const next={...settings,time:time.value,enabled:true,notify:true}
  repairing=true
  const controls=[enabled,notify,time,by('reminderSave'),by('reminderClose')]
  controls.forEach(el=>el.disabled=true)
  updateRepair()
  testButton.disabled=true
  progress('Ich prüfe die Berechtigung …')
  by('reminderResult').textContent=''
  let synced=false
  try{
   const result=await phonePush.repair(next,progress)
   synced=true
   settings=next
   save()
   enabled.checked=notify.checked=true
   active?.close();active=null
   check()
   progress(result+' Ich plane die Testnachricht …')
   const at=await phonePush.test(true)
   planned(at)
   progress(result+' Neuer Test eingeplant.')
  }catch(error){
   if(synced){
    diagnosis.failed(error)
    progress('Push ist abgeglichen. Die Testplanung wurde nicht bestätigt. Prüfe die Verbindung und starte den Test erneut.')
   }else{
    progress(!navigator.onLine?'Bitte verbinde dich mit dem Internet und versuche es erneut.':
     Notification.permission!=='granted'?'Bitte erlaube zuerst Mitteilungen auf diesem Gerät.':
     error.message==='sync'?'Der Abgleich ist noch offen. Prüfe die Verbindung und versuche es erneut.':
     'Die Reparatur konnte nicht abgeschlossen werden. Prüfe die Verbindung und die Browserberechtigungen und versuche es noch einmal.')
    diagnosis.run(true)
   }
  }finally{
   repairing=false
   controls.forEach(el=>el.disabled=false)
   support()
   repairInfo.scrollIntoView({block:'nearest'})
  }
 }
 preferences.addEventListener('cancel',e=>{if(repairing)e.preventDefault()})
 function testReady(){
  updateRepair()
  if(repairing)return
  const ready=phonePush.supported&&Notification.permission==='granted'&&settings.notify&&phonePush.active()&&enabled.checked&&notify.checked
  testButton.disabled=!ready||pendingTest||by('reminderSave').disabled||scheduledAt>Date.now()
  if(ready&&scheduledAt>Date.now()&&repairInfo.textContent){
   testStatus.textContent=''
  }else if(!ready){
   scheduledAt=0
   testStatus.textContent='Aktiviere zuerst Push auf diesem Gerät und speichere die Einstellungen.'
  }else if(scheduledAt){
   testStatus.textContent=scheduledAt>Date.now()?
    'Test eingeplant. Schliesse jetzt die Übungsseite oder die App. Die Nachricht sollte gegen '+new Date(scheduledAt).toLocaleTimeString('de-CH')+' Uhr eintreffen.':
    'Der Testzeitpunkt ist erreicht. Die Diagnose unten prüft den Empfang.'
  }else if(!pendingTest)testStatus.textContent='Warte nach dem Tippen auf die Bestätigung und schliesse dann die Seite.'
 }
 testButton.onclick=async()=>{
  if(testButton.disabled)return
  pendingTest=true
  repairInfo.textContent=''
  updateRepair()
  testButton.disabled=true
  testStatus.textContent='Test wird eingeplant …'
  try{
   planned(await phonePush.test())
   pendingTest=false
   testReady()
  }catch(error){
   pendingTest=false
   diagnosis.failed(error)
   scheduledAt=0
   testReady()
   testStatus.textContent=error.message==='Push 429'?'Bitte warte eine Minute zwischen zwei Tests.':
    error.message==='inactive'||error.message==='Push 409'?'Bitte aktiviere Push erneut und speichere die Einstellungen.':
    'Keine Bestätigung erhalten. Prüfe deine Verbindung und versuche es erneut.'
  }
 }
 notify.onchange=testReady
 function support(){
  const blocked=!phonePush.supported||Notification.permission==='denied'
  notify.disabled=!enabled.checked||blocked
  if(notify.disabled)notify.checked=false
  testReady()
  by('reminderSupport').textContent=phonePush.needsInstall?
   'Auf dem iPhone ab iOS 16.4 zuerst in Safari über Teilen → Zum Home-Bildschirm installieren. Öffne dann das neue Symbol und aktiviere Push in der App.':
   blocked?'Push ist blockiert oder wird hier nicht unterstützt. Prüfe die Mitteilungseinstellungen.':
   'Auf diesem Gerät nur für offene Trainingstage. Beim Speichern bitte Mitteilungen erlauben. Zum Abmelden Häkchen entfernen und speichern.'
 }
 function open(){
  read()
  time.value=settings.time
  enabled.checked=settings.enabled
  notify.checked=settings.notify&&phonePush.active()
  support()
  by('reminderResult').textContent=phonePush.warning()
  by('calendarResult').textContent=''
  repairInfo.textContent=''
  preferences.showModal()
  diagnosis.run()
  preferences.scrollTop=0
 }
 function start(){
  if(busy||training)return
  if(preferences.open)preferences.close()
  if(!document.querySelector('dialog[open]'))by('dailyOpen').click()
 }
 function check(){
  const now=new Date()
  const {current,today,done}=streak.status()
  const due=settings.enabled&&!done&&settings.dismissed!==today&&
    now.getHours()*60+now.getMinutes()>=Number(settings.time.slice(0,2))*60+Number(settings.time.slice(3))
  by('reminderLabel').textContent=settings.enabled?'Erinnerung · '+settings.time+' Uhr':'Erinnerung einrichten'
  const pending=due&&!training?.daily&&!by('daily').open
  by('reminderBanner').hidden=!pending
  if(!pending){
   active?.close();active=null
   return
  }
  const body=current?'Heute noch fünf Minuten für deinen '+(current+1)+'. Tag in Folge.':'Dein 5-Minuten-Training wartet auf dich.'
  by('reminderText').textContent=body
  if(phonePush.supported||phonePush.active()||busy||training||preferences.open||!settings.notify||!supported||Notification.permission!=='granted'||settings.sent===today)return
  try{
   active=new Notification('Français · On y va ?', {body,tag,lang:'de'})
   active.onclick=()=>{window.focus();active?.close();start()}
   settings.sent=today
   save()
  }catch{
   settings.notify=false;save()
   by('reminderLabel').textContent+=' · nur auf der Seite'
   if(preferences.open)by('reminderResult').textContent='Dieser Browser unterstützt nur die Erinnerung auf der Seite.'
  }
 }
 by('reminderOpen').onclick=open
 by('reminderClose').onclick=()=>preferences.close()
 enabled.onchange=support
 by('reminderForm').onsubmit=async event=>{
  event.preventDefault()
  if(!valid(time.value))return
  repairInfo.textContent=''
  const requested=notify.checked&&enabled.checked&&phonePush.supported
  const button=by('reminderSave')
  button.disabled=true
  testReady()
  by('reminderResult').textContent='Speichere …'
  const next={...settings,enabled:enabled.checked,time:time.value,notify:false}
  if(next.time!==settings.time||!settings.enabled)delete next.dismissed
  let ok=false
  try{
   if(requested){
    ok=await phonePush.enable(next)
    next.notify=phonePush.active()
   }else ok=await phonePush.disable()
  }catch{ok=false}
  finally{button.disabled=false}
  active?.close();active=null
  settings=next
  save()
  by('pushHealth').textContent=''
  if(!requested&&ok)diagnosis.remember(0)
  else diagnosis.run(true)
  notify.checked=settings.notify
  support()
  check()
  by('reminderResult').textContent=!stored?'Speichern blockiert. Die Einstellung gilt nur bis zum Neuladen.':
   !ok?phonePush.warning()||'Push konnte nicht eingerichtet werden. Prüfe Verbindung und Mitteilungsberechtigung.':
   !settings.enabled?'Erinnerungen ausgeschaltet.':
   (settings.notify?'Push aktiviert':'Hinweis auf der Seite aktiviert')+' · täglich um '+settings.time+' Uhr.'
 }
 function sync(){
  if(!repairing&&settings.enabled&&settings.notify&&phonePush.supported&&Notification.permission==='granted'&&phonePush.active())phonePush.send(settings)
 }
 by('reminderDismiss').onclick=()=>{
  settings.dismissed=learning.dayOf(new Date());save();check();sync()
 }
 by('reminderStart').onclick=start
 // A floating local DTSTART keeps the chosen wall-clock time across seasonal changes.
 function calendar(now,at){
  const first=new Date(now)
  const [hour,minute]=at.split(':').map(Number)
  first.setHours(hour,minute,0,0)
  if(first<=now||streak.status().done)first.setDate(first.getDate()+1)
  const date=learning.dayOf(first).replaceAll('-','')
  const stamp=now.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const url='https://patrickfischerksa.github.io/francais-examen-oral/#training'
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Français//Examen oral//DE','CALSCALE:GREGORIAN',
   'BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@patrickfischerksa.github.io','DTSTAMP:'+stamp,
   'DTSTART:'+date+'T'+at.replace(':','')+'00','DURATION:PT5M','RRULE:FREQ=DAILY',
   'SUMMARY:Français – 5 Minuten Aussprache','DESCRIPTION:Zum Training\\n'+url,
   'URL:'+url,'TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY',
   'DESCRIPTION:Zeit für dein 5-Minuten-Training','TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR']
  return lines.map(line=>line.replace(/(.{72})(?=.)/g,'$1\r\n ')).join('\r\n')+'\r\n'
 }
 by('reminderCalendar').onclick=()=>{
  if(!time.reportValidity()||!valid(time.value))return
  const file=new Blob([calendar(new Date(),time.value)],{type:'text/calendar;charset=utf-8'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download='Francais-5-Minuten.ics'
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  by('calendarResult').textContent='Termin für '+time.value+' Uhr vorbereitet. Bitte einmal im Kalender importieren.'
 }
 function followLink(){
  const hash=location.hash
  if(hash==='#diagnose'&&!busy&&!training){
   history.replaceState(null,'',location.pathname+location.search)
   diagnosis.reveal()
   return
  }
  if(hash==='#training'||hash==='#erinnerung'){
   history.replaceState(null,'',location.pathname+location.search)
   if(hash==='#erinnerung'&&!busy&&!training)open()
   else start()
  }
 }
 addEventListener('hashchange',followLink)
 addEventListener('storage',e=>{if(!e.key||e.key===key)read();check()})
 addEventListener('dailyrefresh',()=>{check();sync()})
 navigator.serviceWorker?.addEventListener('message',e=>{if(e.data==='open-daily-training')start();if(e.data==='open-reminder'&&!busy&&!training&&!preferences.open)open()})
 async function maintain(force=false){
  if(repairing||pendingTest||by('reminderSave').disabled)return
  read()
  await phonePush.restore(settings,force)
  if(preferences.open&&!repairing){testReady();diagnosis.run()}
 }
 navigator.serviceWorker?.addEventListener('message',e=>{if(e.data==='push-refreshed')maintain(true)})
 addEventListener('online',()=>maintain(true))
 addEventListener('pageshow',event=>{if(event.persisted)maintain()})
 setInterval(()=>maintain(),15*60000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){read();check();maintain()}})
 for(const modal of document.querySelectorAll('dialog'))modal.addEventListener('close',check)
 read();followLink();check();phonePush.restore(settings).finally(()=>diagnosis.run())
 setInterval(check,15000)
 setInterval(sync,60000)
})()
