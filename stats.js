// Keep just the local day and the outcomes for each analysed recording.
const learning=(()=>{
 const key='examen-oral-pronunciation-v1'
 const attempts=new WeakMap()
 let records=[],available=true
 const dayOf=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
 function read(){
  if(!available)return
  try{
   const stored=JSON.parse(localStorage.getItem(key)||'[]')
   if(!Array.isArray(stored))throw Error()
   records=stored
  }catch{available=false}
 }
 read()
 function log(source,items){
  const scores={}
  for(const {p,state} of items){
   if(!Object.hasOwn(practiceWords,p)||!['ok','practice'].includes(state))continue
   if(scores[p]!==0)scores[p]=Number(state==='ok')
  }
  const previous=attempts.get(source)
  if(previous?.snapshot===JSON.stringify(scores))return
  read()
  let record=previous&&records.find(r=>r.id===previous.id)
  // A cleared statistic must stay empty even if an old clip is rendered again.
  if(previous&&!record)return
  if(!record){
   if(!Object.keys(scores).length)return
   record={id:crypto.randomUUID(),day:dayOf(new Date())}
   records.push(record)
  }
  record.scores=scores
  attempts.set(source,{id:record.id,snapshot:JSON.stringify(scores)})
  if(available)try{localStorage.setItem(key,JSON.stringify(records))}catch{available=false}
  if(by('stats').open)render()
  dailyTraining.refresh()
 }
 function overview(){
  const sounds=new Map(),days=new Map()
  for(const {day,scores} of records){
   for(const [p,value] of Object.entries(scores)){
    if(!Object.hasOwn(practiceWords,p)||![0,1].includes(value))continue
    if(!sounds.has(p))sounds.set(p,{p,results:[],daily:new Map(),hits:new Set()})
    const sound=sounds.get(p)
    sound.results.push(value)
    if(value)sound.hits.add(day)
    for(const map of [sound.daily,days]){
     if(!map.has(day))map.set(day,{ok:0,total:0})
     const count=map.get(day)
     count.ok+=value;count.total++
    }
   }
  }
  const groups=[[],[],[]]
  for(const sound of sounds.values()){
   const last=sound.results.slice(-5)
   const hits=last.reduce((sum,v)=>sum+v,0)
   const practice=!last.at(-1)||(last.length===5&&hits<4)
   const secure=!practice&&last.length===5&&sound.hits.size>=2
   sound.last=last
   sound.misses=last.length-hits
   groups[practice?0:secure?2:1].push(sound)
  }
  for(const group of groups)group.sort((a,b)=>b.misses-a.misses||b.results.length-a.results.length)
  return {groups,days}
 }
 const shortDate=day=>new Date(day+'T12:00:00').toLocaleDateString('de-CH',{day:'2-digit',month:'2-digit',year:'numeric'})
 function drawWeek(days){
  const chart=by('week')
  chart.replaceChildren(node('b','Letzte sieben Tage'))
  const grid=node('div','','weekGrid')
  const week=Array.from({length:7},(_,i)=>{
   const d=new Date()
   d.setDate(d.getDate()+i-6)
   return {d,key:dayOf(d),count:days.get(dayOf(d))}
  })
  const max=Math.max(1,...week.map(x=>x.count?.total||0))
  for(const {d,key,count} of week){
   const bar=node('div','','dayBar')
   const fill=node('div','','dayFill')
   fill.style.height=100*(count?.total||0)/max+'%'
   bar.append(fill)
   const column=node('div','','dayColumn')
   column.title=shortDate(key)
   column.append(node('b',count?.total||'–'),bar,node('span',d.toLocaleDateString('de-CH',{weekday:'short'}).replace('.','')))
   grid.append(column)
  }
  chart.append(grid,node('div','Bewertete Laute pro Tag · heute rechts','legend'))
 }
 function soundRow({p,last,daily}){
  const row=node('div','','statRow')
  const details=node('details','')
  const heading=node('summary','')
  const example=practiceWords[p].split(' ')[0]
  heading.append(node('b','/'+p+'/'),node('span',example))
  const dots=node('span','','attempts')
  for(const hit of last){
   const mark=node('span',hit?'✓':'↻',hit?'hit':'miss')
   mark.title=hit?'Passend':'Üben'
   mark.setAttribute('aria-label',mark.title)
   dots.append(mark)
  }
  heading.append(dots)
  details.append(heading)
  for(const [day,count] of [...daily].reverse()){
   details.append(node('div',shortDate(day)+' · '+count.ok+' von '+count.total+' passend','dayDetail'))
  }
  const train=action('Üben',()=>openTrainer(p,example))
  train.setAttribute('aria-label','Laut /'+p+'/ üben')
  row.append(details,train)
  return row
 }
 function render(){
  read()
  const {groups,days}=overview()
  const list=by('statsList')
  list.replaceChildren()
  by('storageNote').textContent=available?'Deine Bewertungen bleiben auf diesem Gerät im aktuellen Browser. Die Statistik speichert keine Aufnahmen.':'Speichern ist nicht möglich. Neue Ergebnisse bleiben nur bis zum Neuladen erhalten.'
  by('totals').replaceChildren()
  for(const [count,label] of [[days.size,days.size===1?'Übungstag':'Übungstage'],[groups[2].length,'Sicher'],[groups[0].length,'Gezielt üben']]){
   const card=node('div','')
   card.append(node('b',count),node('span',label))
   by('totals').append(card)
  }
  by('eraseStats').hidden=!records.length&&!streak.hasDays()
  by('week').hidden=!days.size
  if(days.size){
   drawWeek(days)
   list.append(node('p','Die letzten fünf Bewertungen je Laut, neueste rechts. ✓ passt, ↻ heisst weiter üben. Tippe auf den Laut für die Tageswerte.'))
   groups.forEach((group,i)=>{
    if(!group.length)return
    list.append(node('h3',['Gezielt üben','Weiter festigen','Sicher'][i]+' · '+group.length))
    for(const sound of group)list.append(soundRow(sound))
   })
  }else{
   list.append(node('h3','Dein erster Übungstag'),node('p','Nimm einen Satz auf und wähle «Laute prüfen» oder starte hier mit einem Beispiel. Nur eindeutig bewertete Laute erscheinen in der Statistik.'))
  }
  const more=node('details','','moreSounds')
  more.append(node('summary','Alle Laute trainieren'))
  const options=node('div','','choices')
  for(const [p,examples] of Object.entries(practiceWords)){
   const word=examples.split(' ')[0]
   options.append(action('/'+p+'/ · '+word,()=>openTrainer(p,word)))
  }
  more.append(node('p','Die erste Lautanalyse lädt rund 140 MB. Das Mikrofon startet erst mit «Nachsprechen».'),options);list.append(more)
 }
 document.addEventListener('DOMContentLoaded',()=>{
  by('openStats').onclick=()=>{
   window.speechSynthesis?.cancel()
   document.querySelectorAll('audio').forEach(a=>a.pause())
   render();by('stats').showModal();by('stats').scrollTop=0
  }
  by('closeStats').onclick=by('statsBack').onclick=()=>by('stats').close()
  by('eraseStats').onclick=()=>{
   if(!confirm('Alle Lautbewertungen, Tagespläne, Trainingsserien und Abzeichen in diesem Browser löschen? Deine Antworten und abgeschlossenen Themen bleiben erhalten.'))return
   try{localStorage.removeItem(key);available=true}catch{available=false}
   records=[];dailyTraining.reset();render()
  }
  window.addEventListener('storage',e=>{
   if((e.key===key||e.key===null)&&by('stats').open)render()
  })
 })
 return {log,dayOf,levels(){read();return overview().groups}}
})()
