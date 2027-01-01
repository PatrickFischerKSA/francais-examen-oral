const topics = [
['region','Ma région','Présente ta région à un ami qui vient te voir.',
'Que vois-tu sur le dessin ?|Sur le dessin, je vois',
'Où habites-tu ?|J’habite à',
'Combien y a-t-il d’habitants ?|Dans ma commune, il y a environ',
'Quel endroit préfères-tu et pourquoi ?|Je préfère … parce que',
'Que peut-on y faire ?|On peut y'],
['school','Ma journée','Raconte une journée typique en semaine.',
'À quelle heure te lèves-tu ?|En semaine, je me lève à',
'Que prends-tu au petit-déjeuner ?|Le matin, je mange',
'Comment vas-tu à l’école ?|Je vais à l’école',
'Que fais-tu après les cours ?|Après les cours, je',
'Quand te couches-tu après le dîner ?|Le soir, je me couche à'],
['weekend','Mon week-end','Raconte comment tu passes ton week-end.',
'À quelle heure te lèves-tu le samedi ?|Le samedi, je me lève à',
'Avec qui passes-tu la journée ?|Je passe la journée avec',
'Où allez-vous ensemble ?|Nous allons',
'Quelle activité aimes-tu et pourquoi ?|J’aime … parce que',
'Fais-tu tes devoirs le dimanche ? Pourquoi ?|Le dimanche, je'],
['film','Mon film préféré','Décris l’affiche, puis parle de ton film préféré.',
'Quel genre de film évoque cette affiche ?|À mon avis, c’est',
'Quels films aimes-tu et pourquoi ?|J’aime … parce que',
'Quels films n’aimes-tu pas ? Pourquoi ?|Je n’aime pas … car',
'De quoi parle ton film préféré ?|Mon film préféré s’appelle … et raconte',
'Quels personnages aimes-tu et pourquoi ?|J’adore … parce que'],
['stars','Mes stars préférées','Parle de tes idoles et imagine une journée de star.',
'Que fait ta star préférée dans la vie ?|Ma star préférée s’appelle … et',
'D’où vient cette personne ?|Cette personne vient',
'Pourquoi l’admires-tu ?|Je l’admire parce que',
'Quelle star aimes-tu moins et pourquoi ?|J’aime moins … car',
'Tu es une star pendant 24 heures. Que fais-tu ?|Pendant cette journée, je']
]
const $=s=>document.querySelector(s), by=id=>$('#'+id)
const key='examen-oral-v1'
let data={}
try{data=JSON.parse(localStorage.getItem(key))||{}}catch{}
const rounds=topics.map((t,i)=>({texts:Array(5).fill(''),done:false,...data[i],clips:Array(5).fill(null),speech:[],notes:[]}))
let index=0, hints=false, busy=false, recording=null
const statusMsg=m=>by('status').textContent=m
function save(){
 try{localStorage.setItem(key,JSON.stringify(rounds.map(({texts,done})=>({texts,done}))))}
 catch{statusMsg('Speichern im Browser ist blockiert. Lass die Seite geöffnet.')}
}
function valid(s){return (s.match(/[a-zà-ÿœ]+/gi)||[]).length>=2}
function update(){
 const r=rounds[index]
 let count=0
 document.querySelectorAll('.row').forEach((row,i)=>{
  const ok=!!r.clips[i]||valid(r.texts[i])
  row.classList.toggle('ok',ok)
  if(ok)count++
  row.parentElement.querySelectorAll('button,input').forEach(b=>b.disabled=busy&&b!==recording?.button)
 })
 by('count').textContent=count+' / 5'
 by('progress').textContent=rounds.filter(r=>r.done).length+' / 5 geübt'
 by('done').disabled=count!==5||busy
 for(const id of ['topics','draw','reset','listen','openStats','dailyOpen','streakOpen','reminderOpen','reminderStart'])by(id).disabled=busy
}
function questions(){
 $('ol').innerHTML=topics[index].slice(3).map(line=>{
 const [q,h]=line.split('|')
 return '<li><div>'+q+(hints?'<em>'+h+' …</em>':'')+'</div></li>'
 }).join('')
 by('help').textContent=hints?'− Satzanfänge ausblenden':'＋ Satzanfänge zeigen'
 by('help').setAttribute('aria-expanded',hints)
}
by('help').onclick=()=>{hints=!hints;questions()}
by('listen').onclick=()=>{
 if(!window.speechSynthesis)return statusMsg('Vorlesen ist in diesem Browser nicht verfügbar.')
 speechSynthesis.cancel()
 const msg=new SpeechSynthesisUtterance(topics[index].slice(3).map(q=>q.split('|')[0]).join(' '))
 msg.lang='fr-FR';msg.rate=.85
 msg.onerror=e=>{if(e.error!=='interrupted'&&e.error!=='canceled')statusMsg('Keine französische Stimme verfügbar.')}
 speechSynthesis.speak(msg)
}
function clearClip(r,i){
 if(r.clips[i])URL.revokeObjectURL(r.clips[i])
 r.clips[i]=null;r.speech[i]=null
}
function rows(){
 const r=rounds[index]
 by('rows').replaceChildren()
 r.texts.forEach((s,i)=>{
  const container=node('div','','answer')
  const line=node('div','','row')
  const field=document.createElement('input')
  field.setAttribute('aria-label','Satz '+(i+1))
  field.lang='fr';field.placeholder='Écris ta phrase ici…';field.value=s;field.maxLength=500
  field.onkeydown=e=>{if(e.key==='Enter')container.nextElementSibling?.querySelector('input')?.focus()}
  const button=action('',()=>recording?recording.stop():record(button,r,i))
  button.title=r.clips[i]?'Satz erneut aufnehmen':'Satz '+(i+1)+' aufnehmen'
  button.setAttribute('aria-label',button.title)
  button.innerHTML='<svg><use href="#mic"/></svg>'
  line.append(node('span',i+1),field,button)
  container.append(line)
  if(r.clips[i]){
   const player=node('div','','player')
   const audio=document.createElement('audio')
   audio.controls=true;audio.src=r.clips[i];audio.setAttribute('aria-label','Aufnahme '+(i+1))
   player.append(audio,action('Löschen',()=>{
    if(confirm('Aufnahme löschen und Text behalten?')){clearClip(r,i);rows()}
   }))
   container.append(player)
  }
  by('rows').append(container)
  checkLine(container,field,r,i)
 })
 update()
}
async function record(button,r,i){
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return statusMsg('Aufnahmen benötigen einen aktuellen Browser und HTTPS. Du kannst auch tippen.')
 busy=true;update();window.speechSynthesis?.cancel()
 document.querySelectorAll('audio').forEach(a=>a.pause())
 statusMsg('Bitte erlaube den Mikrofonzugriff.')
 let stream,timeout
 function finish(message){
 clearTimeout(timeout);stream?.getTracks().forEach(t=>t.stop())
 busy=false;recording=null;rows();statusMsg(message)
 }
 try{
 stream=await navigator.mediaDevices.getUserMedia({audio:true})
 const rec=new MediaRecorder(stream),chunks=[]
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 rec.onstop=async()=>{
  clearTimeout(timeout)
  stream.getTracks().forEach(t=>t.stop())
  recording=null;button.disabled=true;button.textContent='…'
  if(!chunks.length)return finish('Keine Aufnahme. Versuche es noch einmal.')
  const blob=new Blob(chunks,{type:rec.mimeType||chunks[0].type})
  clearClip(r,i)
  r.clips[i]=URL.createObjectURL(blob)
  statusMsg('Prüfe deine Aufnahme … Beim ersten Mal lädt das Sprachmodell (ca. 45 MB).')
  let limit
  try{
   const words=await Promise.race([transcribe(blob),new Promise((_,reject)=>{limit=setTimeout(reject,90000)})])
   const free=!r.texts[i].trim()
   if(free&&words.length){
    const text=words.map(w=>w.word).join(' ')
    r.texts[i]=text[0].toUpperCase()+text.slice(1)+'.'
    save()
   }
   r.speech[i]={words,free,initial:r.texts[i]}
  }catch{
   r.speech[i]={error:'Spracherkennung nicht verfügbar. Prüfe die Verbindung und versuche es erneut. Du kannst den Satz auch eintippen.'}
  }finally{clearTimeout(limit);finish('')}
 }
 rec.onerror=()=>statusMsg('Fehler bei der Aufnahme.')
 rec.start()
 recording={button,stop:()=>{if(rec.state==='recording')rec.stop()}}
 timeout=setTimeout(recording.stop,60000)
 button.className='active';button.textContent='■ Stopp';button.title='Aufnahme stoppen'
 button.setAttribute('aria-label',button.title)
 update();statusMsg('Aufnahme läuft – nach deinem Satz auf Stopp drücken (max. 60 Sekunden).')
 }catch{finish('Mikrofon nicht verfügbar. Prüfe die Berechtigung oder schreibe deinen Satz.')}
}
function show(i){
 index=i;hints=false;window.speechSynthesis?.cancel();resetTimer()
 by('topics').value=i
 const [pic,title,prompt]=topics[i]
 by('hero').style.setProperty('--pic','url("scenes.svg#'+pic+'")')
 by('label').textContent='THÈME 0'+(i+1)+' / 05'
 $('h1').textContent=title;by('prompt').textContent=prompt
 statusMsg('');questions();rows()
}
topics.forEach((t,i)=>by('topics').add(new Option(t[1],i)))
by('autoSounds').onchange=()=>{if(by('autoSounds').checked&&!busy)rows()}
by('topics').onchange=e=>show(+e.target.value)
function draw(){
 const others=topics.map((_,i)=>i).filter(i=>i!==index)
 let pool=others.filter(i=>!rounds[i].done)
 if(!pool.length)pool=others
 show(pool[Math.floor(Math.random()*pool.length)])
 window.scrollTo(0,0)
}
by('draw').onclick=draw
by('reset').onclick=()=>{
 if(!confirm('Texte und Aufnahmen für dieses Thema löschen und neu beginnen?'))return
 for(const key of historyByWord.keys())if(JSON.parse(key)[0]===index)historyByWord.delete(key)
 const r=rounds[index];r.clips.forEach((_,i)=>clearClip(r,i));r.texts.fill('');r.done=false
 show(index);save()
}
const examples={
 region:[
  'Sur le dessin, je vois un lac et des montagnes.',
  'J’habite dans un village près du lac.',
  'Il y a environ mille habitants dans mon village.',
  'Je préfère la plage parce que j’aime nager.',
  'On peut aussi faire du bateau.'
 ],
 school:[
  'Je me lève à sept heures.',
  'Au petit-déjeuner, je mange du pain et un fruit.',
  'Je vais à l’école en bus.',
  'Après les cours, je joue au foot.',
  'Le soir, je me couche à dix heures.'
 ],
 weekend:[
  'Le samedi, je me lève à neuf heures.',
  'Je passe la journée avec ma famille.',
  'Nous allons au musée.',
  'J’aime dessiner parce que ça me détend.',
  'Le dimanche, je fais mes devoirs parce que j’ai le temps.'
 ],
 film:[
  'À mon avis, c’est un film d’aventure.',
  'J’aime les comédies parce que j’aime rire.',
  'Je n’aime pas les films d’horreur car ils me font peur.',
  'Mon film préféré raconte l’histoire de deux amis à la montagne.',
  'J’aime les deux amis parce qu’ils sont courageux.'
 ],
 stars:[
  'Ma star préférée s’appelle Léa et elle chante.',
  'Elle vient de Paris.',
  'Je l’admire parce qu’elle écrit ses chansons.',
  'J’aime moins le chanteur Tom parce qu’il crie trop.',
  'Pendant une journée, je suis une star et je donne un concert.'
 ]
}

let reading=0
function stopExamples(){
 reading++
 window.speechSynthesis?.cancel()
 by('exampleStop').hidden=true
 by('exampleStatus').textContent=''
 by('exampleList').querySelector('.playing')?.classList.remove('playing')
}
function readExamples(start,all=false){
 stopExamples()
 const session=reading
 const lines=examples[topics[index][0]]
 const voice=window.speechSynthesis
 function fail(){
  if(session!==reading)return
  stopExamples()
  by('exampleStatus').textContent='Vorlesen nicht verfügbar. Prüfe, ob eine französische Stimme installiert ist.'
 }
 if(!voice)return fail()
 const voices=voice.getVoices().filter(v=>v.lang.startsWith('fr'))
 const preferred=voices.find(v=>v.localService&&v.lang==='fr-FR')||voices.find(v=>v.localService)||voices[0]
 function play(i){
  if(session!==reading)return
  const item=by('exampleList').children[i]
  item.classList.add('playing')
  const msg=new SpeechSynthesisUtterance(lines[i])
  msg.lang='fr-FR';msg.rate=.8
  if(preferred)msg.voice=preferred
  msg.onerror=fail
  msg.onend=()=>{
   if(session!==reading)return
   item.classList.remove('playing')
   if(all&&i+1<lines.length)play(i+1)
   else stopExamples()
  }
  voice.speak(msg)
 }
 by('exampleStop').hidden=false
 play(start)
}
function prepareExamples(){
 const panel=by('examples')
 panel.open=false
 by('exampleList').replaceChildren()
 panel.ontoggle=()=>{
  if(!panel.open){stopExamples();return}
  const list=by('exampleList')
  if(!list.children.length)examples[topics[index][0]].forEach((s,i)=>{
   const item=node('li','')
   const btn=action('▷',()=>readExamples(i))
   btn.setAttribute('aria-label','Mustersatz '+(i+1)+' vorlesen')
   item.append(node('span',s),btn)
   list.append(item)
  })
  panel.scrollIntoView({block:'nearest'})
 }
}
by('exampleAll').onclick=()=>readExamples(0,true)
by('exampleStop').onclick=stopExamples
$('dialog').onclose=stopExamples
by('done').onclick=()=>{
 rounds[index].done=true;save();update();resetTimer();summary();prepareExamples();$('dialog').showModal();$('dialog').scrollTop=0
}
by('back').onclick=()=>$('dialog').close()
by('next').onclick=()=>{$('dialog').close();draw()}
let timer,end,left
function resetTimer(){
 clearInterval(timer);timer=null;left=600000
 by('phase').textContent='5 Min. Vorbereitung · 5 Min. Sprechen'
 by('clock').textContent='05:00';by('start').textContent='Timer starten';by('stop').hidden=true
}
function tick(){
 left=Math.max(0,end-Date.now())
 const secs=Math.ceil((left>300000?left-300000:left)/1000)
 by('phase').textContent=left>300000?'Vorbereitung – sammle Ideen.':left?'Sprechzeit – jetzt bist du dran!':'Zeit abgelaufen. Du kannst weiterüben.'
 by('clock').textContent='0'+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')
 if(!left){clearInterval(timer);timer=null;by('start').textContent='Erneut starten'}
}
by('start').onclick=()=>{
 if(timer){clearInterval(timer);timer=null;tick();by('start').textContent='Weiter';return}
 end=Date.now()+(left||600000);timer=setInterval(tick,250);tick()
 by('start').textContent='Pause';by('stop').hidden=false
}
by('stop').onclick=resetTimer
show(0)
