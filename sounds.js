// Reuse the worker while the page is open. Only the in-memory clip is decoded.
let soundWorker,job=0
const soundRequests=new Map()
function stopWorker(){
 soundWorker?.terminate()
 soundWorker=null
 for(const request of soundRequests.values())request({error:true})
 soundRequests.clear()
}
async function measure(clip,words){
 const audio=await new OfflineAudioContext(1,16000,16000).decodeAudioData(await (await fetch(clip)).arrayBuffer())
 if(audio.duration>15)return {message:'Sprich einen kürzeren Satz von höchstens 15 Sekunden.'}
 const x=audio.getChannelData(0).slice()
 if(!soundWorker){
  soundWorker=new Worker('vendor/ipa/worker.js')
  soundWorker.onerror=stopWorker
  soundWorker.onmessage=({data})=>{
   soundRequests.get(data.id)?.(data)
   soundRequests.delete(data.id)
  }
 }
 return new Promise(resolve=>{
  const id=++job
  const timer=setTimeout(stopWorker,180000)
  soundRequests.set(id,data=>{clearTimeout(timer);resolve(data)})
  soundWorker.postMessage({id,clip,words,x},[x.buffer])
 })
}
const coaching={
 'y':['tu','Sag «i», halte die Zunge vorne und runde die Lippen wie beim deutschen ü.'],
 'u':['tout','Runde die Lippen und ziehe die Zunge zurück wie beim deutschen u.'],
 'ɔ̃':['bon','Runde die Lippen für ein offenes o. Lass Luft durch die Nase strömen, ohne ein n anzuhängen.'],
 'ɑ̃':['sans','Öffne den Mund für ein dunkles a und lass die Luft auch durch die Nase strömen.'],
 'ɛ̃':['pain','Beginne mit einem offenen ä und sprich es nasal, ohne ein n am Ende.'],
 'œ̃':['un','Runde die Lippen leicht und sprich ein nasales ö. Auch die Variante wie in «pain» ist üblich.'],
 'ʁ':['rue','Hebe den hinteren Teil der Zunge leicht zum Gaumen. Lass die Luft dort sanft reiben.'],
 'ʒ':['jour','Sprich sch und lass dabei die Stimme summen. Lege zur Kontrolle zwei Finger locker an den Hals.'],
 'ʃ':['chat','Sprich ein stimmloses sch wie in «Schule». Schiebe die Lippen etwas vor.'],
 'z':['zéro','Sprich ein summendes s mit vibrierender Stimme.'],
 's':['sac','Lass die Luft wie beim scharfen s in «Wasser» zischen.'],
 'ø':['deux','Forme ein geschlossenes e und runde die Lippen zu einem ö.'],
 'œ':['peur','Öffne den Mund für ein kurzes ö wie in «öffnen».'],
 'e':['été','Sprich ein geschlossenes e wie in «See».'],
 'ɛ':['mère','Öffne den Mund etwas weiter wie beim ä in «Bär».'],
 'a':['lac','Öffne den Mund und lass die Lippen locker.'],
 'ɑ':['pâte','Sprich ein offenes a.'],
 'i':['lit','Ziehe die Mundwinkel leicht auseinander und hebe die Zunge vorne an.'],
 'o':['eau','Runde die Lippen für ein geschlossenes o. Halte den Klang gleichmässig.'],
 'ɔ':['porte','Öffne den Mund wie beim o in «offen».'],
 'ɲ':['montagne','Lege die Zungenmitte an den Gaumen und sprich ein weiches n wie in «Champagner».'],
 'j':['yeux','Gleite von einem kurzen i direkt zum nächsten Vokal.'],
 'w':['oui','Gleite mit runden Lippen von einem kurzen u zum folgenden Vokal.'],
 'v':['ville','Berühre mit den oberen Zähnen die Unterlippe und lass die Stimme summen.'],
 'f':['film','Berühre die Unterlippe mit den oberen Zähnen und blase ohne Stimme aus.'],
 'l':['lac','Berühre mit der Zungenspitze die Stelle direkt hinter den oberen Schneidezähnen.'],
 'm':['mère','Schliesse die Lippen und summe durch die Nase.'],
 'n':['nous','Lege die Zungenspitze hinter die oberen Zähne und summe durch die Nase.'],
 'p':['pain','Schliesse die Lippen und öffne sie ohne starken Luftstoss.'],
 'b':['bon','Schliesse die Lippen und setze beim Öffnen die Stimme ein.'],
 't':['tu','Berühre die oberen Zähne mit der Zunge und löse sie ohne starken Luftstoss.'],
 'd':['deux','Berühre die oberen Zähne mit der Zunge und setze beim Lösen die Stimme ein.'],
 'k':['car','Hebe den Zungenrücken an und löse ihn ohne kräftigen Luftstoss.'],
 'ɡ':['gare','Hebe den Zungenrücken an und setze beim Lösen die Stimme ein.']
}
function replay(audio,time){
 window.speechSynthesis?.cancel()
 document.querySelectorAll('audio').forEach(a=>a.pause())
 audio.currentTime=Math.max(0,time-.38)
 audio.ontimeupdate=()=>{
  if(audio.currentTime>time+.42)audio.pause()
 }
 audio.onpause=()=>{audio.ontimeupdate=null}
 audio.play().catch(()=>statusMsg('Bitte nutze den Player für deine Aufnahme.'))
}
function displaySounds(box,data,audio){
 box.replaceChildren(node('b','Lautanalyse'))
 if(data.error||data.message||!data.items?.length){
  const note=data.message||(data.error?'Modell konnte nicht geladen werden. Prüfe die Verbindung.':
   data.unknown?.length?'Ohne Lautvorlage für «'+data.unknown.join('», «')+'». Schreibe Zahlen aus oder formuliere den Satz einfacher.':
   'Zu wenig eindeutige Laute. Prüfe den Text und sprich den Satz in Ruhe nochmals ein.')
  box.append(node('div',note))
  return {note,targets:[]}
 }
 const targets=data.items.filter(t=>t.state==='practice')
 const ok=data.items.filter(t=>t.state==='ok').length
 const skipped=data.items.length-ok-targets.length
 const note=ok+' passend · '+targets.length+' zum Üben · '+skipped+' offen'
 box.append(node('div',note))
 const strip=node('div','','phonemes')
 let k=-1,word
 for(const t of data.items){
  if(k!==t.k){
   word=node('div','','phonemeWord')
   word.append(node('div',t.word))
   strip.append(word);k=t.k
  }
  const label=t.state==='practice'?action(t.p,()=>openTrainer(t.p,t.word)):node('span',t.p,t.state)
  label.className=t.state
  label.title={ok:'Passt',practice:'Im Aussprachetrainer üben',skip:'Nicht bewertet'}[t.state]
  label.setAttribute('aria-label',t.p+' – '+label.title)
  word.append(label)
 }
 box.append(strip)
 if(data.unknown.length)box.append(node('div','Ohne Lautvorlage · '+data.unknown.join(', ')))
 for(const t of targets){
  const panel=node('div','','issue')
  const [example,tip]=coaching[t.p]||[t.word,'Hör dir das Wort langsam an und sprich es noch einmal nach.']
  panel.append(node('b','«'+t.word+'» · Ziel /'+t.p+'/'),node('div','Die Aufnahme klang hier eher wie /'+t.heard+'/. '+tip),
    action('▷ '+t.word,()=>listenTo(t.word)))
  if(example!==t.word)panel.append(action('▷ '+example,()=>listenTo(example)))
  panel.append(action('▷ Meine Stelle',()=>replay(audio,t.time)))
  panel.append(action('Laut üben',()=>openTrainer(t.p,t.word)))
  box.append(panel)
 }
 box.append(node('div','Grün passt zur Vorlage. Orange gibt dir einen Übungshinweis. Graue Laute bleiben offen. Die Erkennung kann sich irren.','legend'))
 return {note,targets}
}
function soundFeedback(container,voice,r,i,s,notes){
 const result=r.speech[i],clip=r.clips[i]
 const box=node('div','','sounds')
 voice.append(box)
 if(!s){box.textContent='Trage für die Lautanalyse den gesprochenen Satz ein.';return}
 const needsCheck=result.free&&s===result.initial&&!result.confirmed
 const words=tokens(s)
 const key=words.join(' ')
 function render(data){
  if(!box.isConnected||r.notes[i]!==notes||r.clips[i]!==clip)return
  notes.sounds=displaySounds(box,data,container.querySelector('audio'))
  if(data.error)box.append(action('Erneut versuchen',start))
  if($('dialog').open)summary()
 }
 function start(){
  result.confirmed=true
  box.textContent='Vergleiche die Laute … Beim ersten Mal werden ca. 140 MB geladen.'
  notes.sounds={note:'Lautanalyse läuft …',targets:[]}
  if(result.key!==key||!result.task){
   result.key=key
   result.task=measure(clip,words).catch(()=>({error:true}))
  }
  const task=result.task
  task.then(data=>{
   if(data.error&&result.task===task)result.task=null
   if(result.task===task&&data.items)learning.log(result,data.items)
   render(data)
  })
 }
 if(needsCheck)box.append(node('div','Stimmt die Mitschrift? Korrigiere sie bei Bedarf oben.'))
 if((result.task&&result.key===key)||(by('autoSounds').checked&&!needsCheck))start()
 else box.append(action(needsCheck?'Text stimmt · Laute prüfen':'Laute prüfen',start))
}
function soundSummary(r){
 const counts=new Map()
 for(const note of r.notes)for(const t of note.sounds?.targets||[]){
  if(!counts.has(t.p))counts.set(t.p,[])
  counts.get(t.p).push(t.word)
 }
 if(!counts.size)return
 const panel=node('div','','voice')
 panel.append(node('b','Deine Übungsschwerpunkte'))
 for(const [p,words] of [...counts].sort((a,b)=>b[1].length-a[1].length)){
  const row=node('div','/'+p+'/ · '+words.length+'× ')
  for(const w of new Set(words))row.append(action('▷ '+w,()=>listenTo(w)))
  row.append(action('Laut üben',()=>openTrainer(p,words[0])))
  panel.append(row)
 }
 by('summary').append(panel)
}
