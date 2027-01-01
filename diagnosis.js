// The last device receipt stays on this phone. The server only reports its own send attempt.
const diagnosis=(()=>{
 const key='examen-oral-last-test-v1'
 const link=by('diagnosticLink'),button=by('runDiagnostic'),box=by('diagnosticResult')
 let timer,revision=0,last=0,pendingHere=false
 try{last=Number(localStorage.getItem(key))||0}catch{}
 const apple=phonePush.apple
 const android=/Android/i.test(navigator.userAgent)
 const permissions=apple?'Öffne Einstellungen → Mitteilungen → Français. Aktiviere «Mitteilungen erlauben» und Banner.':
  android?'Erlaube unter Einstellungen → Apps → dein Browser → Benachrichtigungen die Anzeige. Prüfe in Chrome auch unter Website-Einstellungen → Benachrichtigungen die Freigabe für diese Seite.':
  'Erlaube Benachrichtigungen für diese Website im Browser und für den Browser in den Systemeinstellungen.'
 const visibility=apple?'Prüfe die Mitteilungszentrale und ob ein Fokus oder die geplante Übersicht die Meldung zurückhält.':
  android?'Prüfe den Benachrichtigungsverlauf, «Nicht stören» und die Anzeige auf dem Sperrbildschirm.':
  'Prüfe «Nicht stören» und die Mitteilungszentrale.'
 const renew='Tippe unten auf «Reparieren und erneut testen». Die App prüft deine Anmeldung und erneuert sie bei Bedarf.'
 const hints={
  install:['Vom Home-Bildschirm öffnen','Öffne die Seite in Safari, tippe auf Teilen → Zum Home-Bildschirm und starte Français über das neue Symbol. Aktiviere dort Push.'],
  unsupported:['Push hier nicht verfügbar','Öffne diese HTTPS-Seite in einem aktuellen Browser ausserhalb des privaten Modus. Auf dem iPhone brauchst du mindestens iOS 16.4.'],
  denied:['Mitteilungen blockiert',permissions+' Öffne danach die App erneut und speichere die Push-Einstellungen.'],
  off:['Push noch nicht eingerichtet','Tippe auf «Push aktivieren und testen» und erlaube die Mitteilungen auf diesem Gerät.'],
  worker:['Empfang im Hintergrund nicht bereit','Lade die Seite online neu und speichere die Push-Einstellungen nochmals. Verwende dieselbe installierte App wie beim Test.'],
  offline:['Gerät offline','Verbinde dich mit WLAN oder mobilen Daten. Sobald du wieder online bist, prüft die Seite erneut.'],
  unreachable:['Status nicht abrufbar','Prüfe die Verbindung, wechsle bei Bedarf zwischen WLAN und mobilen Daten und tippe auf «Erneut prüfen».'],
  invalid:['Push-Anmeldung fehlt oder ist abgelaufen',renew],
  inactive:['Empfang auf diesem Gerät deaktiviert',renew],
  ready:['Anmeldung gefunden','Starte oben einen Test. Schliesse die Seite nach der Bestätigung und öffne sie nach etwa einer Minute wieder.'],
  scheduled:['Test eingeplant','Du kannst die Seite jetzt schliessen. Öffne sie nach etwa einer Minute wieder, falls keine Nachricht eintrifft.'],
  sending:['Versand läuft','Die Diagnose aktualisiert sich automatisch.'],
  delayed:['Versand noch nicht bestätigt','Die geplante Zeit ist vorbei. Warte kurz. Falls der Status unverändert bleibt, starte einen neuen Test.'],
  expired:['Test abgelaufen','Die Nachricht konnte nicht rechtzeitig verarbeitet werden. Prüfe die Internetverbindung und die automatische Uhrzeit. Starte dann einen neuen Test.'],
  limited:['Zu viele Versuche','Warte mindestens eine Minute und starte dann nur einen Test.'],
  failed:['Versand fehlgeschlagen','Der Versanddienst konnte den Test nicht abschliessen. Versuche es später erneut. Wenn der Fehler bleibt, informiere die betreuende Person.'],
  credentials:['Versanddienst nicht autorisiert','Die betreuende Person sollte die Push-Schlüssel des Versanddienstes prüfen. Deine Telefoneinstellungen musst du dafür nicht ändern.'],
  unavailable:['Push-Dienst vorübergehend nicht erreichbar','Warte einige Minuten und teste dann erneut.'],
  rejected:['Test vom Push-Dienst abgelehnt',renew+' Wenn der Fehler bleibt, informiere die betreuende Person.'],
  accepted:['Versand angenommen · Empfang offen','Der Push-Dienst hat den Test angenommen. Noch fehlt die Bestätigung dieses Geräts. Warte kurz und prüfe deine Verbindung.'],
  missing:['Kein Empfang bestätigt','Der Push-Dienst nahm die Nachricht an. Prüfe, ob du dieselbe App benutzt, online bist und der Browser im Hintergrund laufen darf. '+renew],
  displayError:['Empfangen, Anzeige fehlgeschlagen',permissions+' Starte dann einen neuen Test.'],
  display:['Test auf diesem Gerät empfangen','Die Anzeige wurde angefordert. Kein Banner gesehen? '+permissions+' '+visibility],
  opened:['Testnachricht geöffnet','Der Empfang und das Öffnen auf diesem Gerät haben funktioniert.'],
  unknown:['Kein eindeutiger Teststatus','Starte einen neuen Test mit der aktuellen Version und öffne diese Ansicht wieder.']
 }
 function show(code,at=0){
  const [title,tip]=hints[code]||hints.unknown
  box.replaceChildren(node('b',title),node('p',tip))
  if(['missing','denied','display','displayError'].includes(code)&&(apple||android)){
   const help=node('a',apple?'Apple-Hilfe zu Mitteilungen':'Chrome-Hilfe für Android')
   help.href=apple?'https://support.apple.com/de-ch/108781':'https://support.google.com/chrome/answer/3220216?hl=de&co=GENIE.Platform%3DAndroid'
   help.target='_blank';help.rel='noopener noreferrer'
   box.append(help)
  }
  if(at)box.append(node('small','Testzeit · '+new Date(at).toLocaleString('de-CH')))
  box.dataset.state=code
  window.dispatchEvent(new Event('diagnosticchange'))
  const ok=['display','opened','ready'].includes(code)
  box.className=ok?'verified':['scheduled','sending','accepted','off'].includes(code)?'waiting':'attention'
  link.hidden=!last||Date.now()-last>86400000||['off','opened','ready'].includes(code)
  link.textContent='Push-Diagnose · '+title+' →'
 }
 function later(ms){
  clearTimeout(timer)
  timer=setTimeout(()=>run(),ms)
 }
 async function run(force=false){
  clearTimeout(timer)
  const id=++revision
  button.disabled=false
  if(!by('reminder').open&&(!last||Date.now()-last>86400000)){link.hidden=true;return}
  if(phonePush.needsInstall)return show('install')
  if(!phonePush.supported)return show('unsupported')
  if(Notification.permission==='denied')return show('denied')
  if(!phonePush.active()||Notification.permission!=='granted')return show('off')
  if(!force&&last>Date.now()&&last-Date.now()<35000&&pendingHere){
   show('scheduled',last);later(last-Date.now()+1200);return
  }
  button.disabled=true
  try{
   const result=await phonePush.diagnose(last)
   if(id!==revision)return
   if(typeof result==='string')return show(result)
   const {at,state,device}=result
   if(!at)return show(last?'unknown':'ready')
   const age=Date.now()-at
   let code=device||state
   if(!device){
    if(age>180000&&state==='accepted')code='missing'
    if(age>15000&&['scheduled','sending'].includes(state))code='delayed'
    if(['scheduled','sending','accepted'].includes(state)&&age<181000){
     later(age<0?Math.min(32000,1200-age):age<15000?4000:15000)
    }
   }
   show(code,at)
  }catch(e){
   if(id!==revision)return
   show(!navigator.onLine?'offline':['Push 403','Push 409'].includes(e.message)?'invalid':'unreachable')
  }finally{if(id===revision)button.disabled=false}
 }
 function remember(at){
  last=at
  pendingHere=!!at
  try{if(at)localStorage.setItem(key,String(at));else localStorage.removeItem(key)}catch{}
  run()
 }
 function reveal(){
  if(!by('reminder').open)by('reminderOpen').click()
  by('diagnostic').scrollIntoView({block:'center'})
 }
 link.onclick=reveal
 button.onclick=()=>run(true)
 navigator.serviceWorker?.addEventListener('message',e=>{if(e.data==='push-diagnosis')run(true)})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)run()})
 addEventListener('online',()=>run(true))
 addEventListener('offline',()=>run(true))
 function failed(error){
  ++revision;clearTimeout(timer);button.disabled=false
  if(error.message==='Push 429')return show('limited')
  if(!navigator.onLine)return show('offline')
  if(error.message==='inactive')return run(true)
  show(['Push 403','Push 409'].includes(error.message)?'invalid':'unreachable')
 }
 return {run,remember,reveal,failed}
})()
