// Each exercise uses the same French pronunciation dictionary as the sentence analysis.
const practiceWords={
 y:'lune rue tu',u:'roue bouche tout','ɔ̃':'maison ballon bon','ɑ̃':'enfant danse blanc',
 'ɛ̃':'matin jardin pain','œ̃':'parfum lundi brun','ʁ':'rouge rue Paris','ʒ':'jour jardin plage',
 'ʃ':'chat bouche chanson',z:'zéro maison rose',s:'sac soleil bus','ø':'bleu feu deux',
 'œ':'fleur peur sœur',e:'été vélo école','ɛ':'mère fête neige',a:'chat plage lac',
 'ɑ':'pâte âge âme',i:'lit livre midi',o:'vélo bateau rose','ɔ':'porte pomme école',
 'ɲ':'montagne ligne gagner',j:'yeux pied famille',w:'voiture oui trois',
 v:'ville vélo livre',f:'film famille café',l:'lac lune école',m:'mère maison ami',
 n:'nuit neige lune',p:'pain pomme plage',b:'bon bateau robe',t:'tu table fête',
 d:'deux dimanche salade',k:'car café école','ɡ':'gare gâteau bague','ŋ':'parking camping jogging'
}

const historyByWord=new Map()
let training=null
function trainKey(){return JSON.stringify([index,training.p,training.word])}
function openTrainer(p,word,daily=false){
 if(busy)return
 document.querySelectorAll('audio').forEach(a=>a.pause())
 window.speechSynthesis?.cancel()
 const focus=new Map([[p,new Set([word])]])
 if(!daily)for(const note of rounds[index].notes)for(const t of note.sounds?.targets||[]){
  if(!focus.has(t.p))focus.set(t.p,new Set())
  focus.get(t.p).add(t.word)
 }
 training={focus,daily}
 by('dailyWatch').hidden=!daily
 by('trainBack').textContent=daily?'Später weiter':'Zurück'
 chooseSound(p)
 by('trainer').showModal()
 by('trainer').scrollTop=0
}
function choices(id,values,current,label,choose){
 by(id).replaceChildren(...values.map(value=>{
  const button=action(label(value),()=>choose(value))
  button.setAttribute('aria-pressed',value===current)
  return button
 }))
}
function chooseSound(p){
 const t=training
 t.p=p
 // In isolation neuf and dix lose the liaison heard in neuf heures and dix heures.
 const own=[...t.focus.get(p)].filter(w=>!(w==='neuf'&&p==='v'||w==='dix'&&p==='z'))
 t.words=[...new Set([...own,...(practiceWords[p]||'').toLowerCase().split(' ').filter(Boolean)])]
 by('trainTitle').textContent='Dein Laut /'+p+'/'
 by('trainTip').textContent=coaching[p]?.[1]||'Hör dir das Wort langsam an und achte auf den markierten Laut.'
 choices('trainSounds',[...t.focus.keys()],p,x=>'/'+x+'/',chooseSound)
 by('trainSounds').hidden=t.focus.size===1
 chooseWord(t.words[0])
}
function clearAttempt(){
 window.speechSynthesis?.cancel()
 const a=by('trainAudio')
 a.pause()
 if(a.hasAttribute('src')){
  URL.revokeObjectURL(a.src)
  a.removeAttribute('src');a.load()
 }
 a.hidden=true
}
function chooseWord(word){
 clearAttempt()
 const t=training
 t.word=word
 t.phrase=by('carrier').checked?'Je dis « '+word+' ».':word
 choices('trainWords',t.words,word,w=>w,chooseWord)
 by('trainPhrase').textContent=t.phrase
 trainMessage('Hör zu, tippe auf «Nachsprechen» und sprich den ganzen angezeigten Text. Tippe dann auf «Stopp».')
 showHistory()
}
function trainMessage(text,state=''){
 by('trainFeedback').className=state
 by('trainFeedback').textContent=text
}
function showHistory(){
 const history=historyByWord.get(trainKey())||[]
 const box=by('trainHistory')
 box.replaceChildren()
 if(!history.length)return
 box.append(node('div','Letzte Versuche mit «'+training.word+'»'))
 for(const state of history.slice(-4))box.append(node('span',{ok:'Passend',practice:'Üben',skip:'Offen'}[state],state))
}
function assess(data,p,word){
 if(data.error||data.message)return trainMessage(data.message||'Die Auswertung ist fehlgeschlagen. Bitte versuche es erneut.')
 const target=data.items.filter(t=>t.k===(by('carrier').checked?2:0)&&
  (t.p===p||(['ɑ','a'].includes(t.p)&&['ɑ','a'].includes(p))))
 const issue=target.find(t=>t.state==='practice')
 let state='skip'
 if(issue){
  state='practice'
  trainMessage('Noch einmal · In «'+word+'» klang /'+p+'/ eher wie /'+issue.heard+'/. '+(coaching[p]?.[1]||'Vergleiche deine Aufnahme mit dem Beispiel.'),state)
 }else if(target.length&&target.every(t=>t.state==='ok')){
  state='ok'
  trainMessage('Gut getroffen! /'+p+'/ in «'+word+'» passt zur Vorlage. Probiere das nächste Wort.',state)
 }else{
  trainMessage('Noch offen · /'+p+'/ war nicht sicher zuzuordnen. Sprich langsam in einem ruhigen Raum oder versuche ein anderes Beispielwort.',state)
 }
 if(training?.daily)dailyTraining.result(state)
 if(state!=='skip')learning.log({},[{p,state}])
 const key=trainKey()
 historyByWord.set(key,[...(historyByWord.get(key)||[]).slice(-3),state])
 showHistory()
}
function lockTrainer(mode){
 if(training?.daily)dailyTraining.mode(mode)
 const record=by('trainRecord')
 for(const button of by('trainer').querySelectorAll('button,input')){
  button.disabled=!!mode&&button.id!=='trainClose'&&!(button===record&&mode==='record')
 }
 record.classList.toggle('active',mode==='record')
 record.querySelector('span').textContent=mode==='record'?'Stopp':mode==='wait'?'Prüfe …':'Nachsprechen'
}
function releaseTrainer(t){
 clearTimeout(t.timer)
 if(t.rec?.state==='recording')t.rec.stop()
 t.stream?.getTracks().forEach(track=>track.stop())
 t.rec=null
}
async function trainRecord(){
 const t=training
 if(t.rec?.state==='recording'){t.rec.stop();lockTrainer('wait');return}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return trainMessage('Für Aufnahmen brauchst du einen Browser mit Mikrofonzugriff.')
 clearAttempt()
 lockTrainer('ask')
 trainMessage('Mikrofon wird vorbereitet …')
 try{
  t.stream=await navigator.mediaDevices.getUserMedia({audio:true})
  if(training!==t)return releaseTrainer(t)
  const rec=t.rec=new MediaRecorder(t.stream),chunks=[]
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  rec.onerror=()=>{t.failed=true;releaseTrainer(t)}
  rec.onstop=async()=>{
   releaseTrainer(t)
   if(training!==t)return
   lockTrainer('wait')
   trainMessage('Ich vergleiche deinen Laut mit der Vorlage …')
   try{
    if(!chunks.length||t.failed)throw Error()
    const audio=by('trainAudio')
    audio.src=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType||chunks[0].type}))
    audio.hidden=false
    const data=await measure(audio.src,tokens(t.phrase))
    if(training===t)assess(data,t.p,t.word)
   }catch{
    if(training===t)trainMessage('Die Aufnahme konnte nicht ausgewertet werden. Versuche es noch einmal.')
   }finally{
    if(training===t)lockTrainer('')
   }
  }
  t.failed=false
  rec.start()
  lockTrainer('record')
  trainMessage('Sprich jetzt. Die Aufnahme endet spätestens nach 7 Sekunden.')
  t.timer=setTimeout(()=>{if(rec.state==='recording')rec.stop()},7000)
 }catch{
  releaseTrainer(t)
  if(training===t){
   lockTrainer('')
   trainMessage('Mikrofon nicht verfügbar. Prüfe die Berechtigung und versuche es erneut.')
  }
 }
}
function closeTrainer(){
 const t=training
 if(!t)return
 if(t.daily)dailyTraining.leave()
 training=null
 releaseTrainer(t)
 clearAttempt()
 lockTrainer('')
 by('trainer').close()
}
function initTrainer(){
 by('trainClose').onclick=by('trainBack').onclick=closeTrainer
 by('trainer').oncancel=e=>{e.preventDefault();closeTrainer()}
 by('trainListen').onclick=()=>{
  if(!window.speechSynthesis)return trainMessage('Vorlesen ist in diesem Browser nicht verfügbar.')
  listenTo(training.phrase,()=>trainMessage('Keine französische Stimme verfügbar.'))
 }
 by('trainRecord').onclick=trainRecord
 by('carrier').onchange=()=>chooseWord(training.word)
 by('trainNext').onclick=()=>chooseWord(training.words[(training.words.indexOf(training.word)+1)%training.words.length])
}
document.addEventListener('DOMContentLoaded',initTrainer)
