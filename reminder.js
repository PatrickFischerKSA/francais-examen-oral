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
 function support(){
  const blocked=!supported||Notification.permission==='denied'
  notify.disabled=!enabled.checked||blocked
  if(notify.disabled)notify.checked=false
  by('reminderSupport').textContent=blocked?'Browsermitteilungen sind hier nicht verfügbar oder blockiert. Nutze den Kalender für Erinnerungen ausserhalb der Seite.':'Dafür braucht die Seite deine Erlaubnis und einen offenen Tab. Im Hintergrund kann sich die Mitteilung verzögern.'
 }
 function open(){
  read()
  time.value=settings.time
  enabled.checked=settings.enabled
  notify.checked=settings.notify
  support()
  by('reminderResult').textContent=''
  by('calendarResult').textContent=''
  preferences.showModal()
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
  if(busy||training||preferences.open||!settings.notify||!supported||Notification.permission!=='granted'||settings.sent===today)return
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
  const requested=notify.checked&&enabled.checked&&supported
  let granted=false
  if(requested){
   try{granted=(await Notification.requestPermission())==='granted'}catch{}
  }
  read()
  if(settings.time!==time.value||!settings.enabled)delete settings.dismissed
  Object.assign(settings,{time:time.value,enabled:enabled.checked,notify:granted})
  if(!granted||!settings.enabled){active?.close();active=null}
  save()
  notify.checked=granted
  support()
  check()
  by('reminderResult').textContent=!stored?'Speichern blockiert. Die Einstellung gilt nur bis zum Neuladen.':
   !settings.enabled?'Erinnerung auf dieser Seite und im Browser ausgeschaltet.':
   'Gespeichert · täglich um '+settings.time+' Uhr.'+(requested&&!granted?' Ohne Browsermitteilung.':'')
 }
 by('reminderDismiss').onclick=()=>{
  settings.dismissed=learning.dayOf(new Date());save();check()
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
  if(hash==='#training'||hash==='#erinnerung'){
   history.replaceState(null,'',location.pathname+location.search)
   if(hash==='#erinnerung'&&!busy&&!training)open()
   else start()
  }
 }
 addEventListener('hashchange',followLink)
 addEventListener('storage',e=>{if(!e.key||e.key===key)read();check()})
 addEventListener('dailyrefresh',check)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){read();check()}})
 for(const modal of document.querySelectorAll('dialog'))modal.addEventListener('close',check)
 read();followLink();check()
 setInterval(check,15000)
})()
