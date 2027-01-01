const dailyTraining=(()=>{
 const storageKey='examen-oral-daily-v1'
 const today=()=>learning.dayOf(new Date())
 let session=null,interval=0,mode='',stamp=0,savedSecond=-1,persistent=true
 const clock=ms=>{
  const seconds=Math.ceil(ms/1000)
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
 }
 const remaining=()=>300000-session.elapsed
 const symbols=ps=>ps.map(p=>'/'+p+'/').join(' · ')
 const wordFor=(p,i)=>practiceWords[p].toLowerCase().split(' ')[i%3]
 function load(){
  if(interval)return
  if(session?.date!==today())session=null
  if(!persistent)return
  try{
   const entry=JSON.parse(localStorage.getItem(storageKey))
   session=entry?.date===today()&&entry.plan?.length===5&&entry.plan.every(v=>Object.hasOwn(practiceWords,v.p))?entry:null
  }catch{persistent=false}
 }
 function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(session))}catch{persistent=false}
 }
 function build(){
  const [difficult,developing,secure]=learning.levels()
  const known=new Set([...difficult,...developing,...secure].map(x=>x.p))
  const newSounds=Object.keys(practiceWords).filter(p=>!known.has(p))
  const byNeed=[...difficult,...developing].map(s=>s.p)
  const review=secure.slice().sort((a,b)=>[...a.daily.keys()].at(-1).localeCompare([...b.daily.keys()].at(-1))).map(s=>s.p)
  const pool=[...byNeed,...newSounds,...review]
  const [a,b,c]=pool
  const sequence=difficult.length>=2?[a,b,c,a,b]:difficult.length===1?[a,b,a,c,a]:pool.slice(0,5)
  const used={}
  const plan=sequence.map(p=>{
   const prior=[...difficult,...developing,...secure].find(x=>x.p===p)
   const reason=!prior?'Neu':difficult.includes(prior)?'Gezielt üben':developing.includes(prior)?'Festigen':'Auffrischen'
   const word=wordFor(p,(used[p]||0)+(prior?.results.length||0))
   used[p]=(used[p]||0)+1
   return {p,word,reason,ok:0,practice:0,skip:0}
  })
  return {date:today(),plan,elapsed:0,first:!known.size}
 }
 function refresh(){
  if(interval)return
  load()
  streak.render()
  window.dispatchEvent(new Event('dailyrefresh'))
  const view=session||build(),done=view.elapsed>=300000
  by('dailyHeadline').textContent=done?'Deine fünf Minuten sind vorbei':session?'Noch '+clock(remaining())+' Minuten':'5 Minuten für deine Aussprache'
  by('dailyHint').textContent=(view.first?'Einstieg':'Deine Auswahl')+' · '+symbols([...new Set(view.plan.map(x=>x.p))])
  by('dailyOpen').textContent=done?'Ergebnis ansehen':session?'Fortsetzen →':'Training starten →'
 }
 function preview(){
  if(busy)return
  window.speechSynthesis?.cancel()
  document.querySelectorAll('audio').forEach(a=>a.pause())
  load()
  const view=session||build(),done=view.elapsed>=300000
  const tries=view.plan.reduce((n,x)=>n+x.ok+x.practice+x.skip,0)
  streak.feedback(view)
  by('dailyTitle').textContent=done?'Dein Ergebnis':session?'Weiter mit '+clock(remaining()):'Deine fünf Minuten'
  by('dailyIntro').textContent=done?(tries?(tries===1?'Du hast einen Sprechversuch gemacht.':'Du hast '+tries+' Sprechversuche gemacht.')+' Offene Versuche zählen nicht für deinen Lernstand.':'Du hast noch nichts nachgesprochen. Starte eine neue Runde für eine Bewertung.'):
   view.first?'Für deine erste Runde beginnen wir mit fünf französischen Vokalen. Deine Ergebnisse bestimmen die nächste Auswahl.':
   'Deine Lernstatistik gibt die Reihenfolge vor. Schwierige Laute wiederholst du mit anderen Wörtern.'
  const list=by('dailyPlan')
  list.replaceChildren()
  view.plan.forEach((block,i)=>{
   const row=node('div','','dayBlock')
   const line=node('div','','bar')
   line.append(node('b',(i+1)+'.  /'+block.p+'/  ·  '+block.word),node('span',block.reason))
   row.append(line)
   if(done||block.ok+block.practice+block.skip)row.append(node('div',block.ok+' passend · '+block.practice+' üben · '+block.skip+' offen','legend'))
   if(!done&&i===Math.floor(view.elapsed/60000))row.classList.add('current')
   list.append(row)
  })
  const retry=[...new Set(view.plan.filter(x=>x.practice>0).map(x=>x.p))]
  by('dailyNote').textContent=(done?(retry.length?'Zum Wiederholen · '+symbols(retry)+'. ':'')+'Die nächste Runde berücksichtigt deine neuen Ergebnisse.':'Für deine Serie zählen fünf Minuten mit mindestens einem Sprechversuch. Der Laut wechselt jede Minute automatisch. Während der Auswertung pausiert die Uhr. Beim ersten Mal lädt die Lautanalyse rund 140 MB.')+(!persistent?' Der Browser kann deinen Zeitstand nicht speichern.':'')
  by('dailyStart').textContent=done?'Neue Runde →':session?'Fortsetzen →':'5 Minuten starten →'
  by('dailyStart').onclick=()=>{
   if(view.date!==today()){preview();return}
   if(done){session=null;clearSaved();refresh();preview();return}
   if(timer)by('start').click()
   session=view
   save()
   by('daily').close()
   const block=view.plan[Math.floor(view.elapsed/60000)]
   openTrainer(block.p,block.word,true)
   stamp=performance.now();mode=''
   interval=setInterval(tick,200)
   paint()
  }
  if(!by('daily').open)by('daily').showModal()
  by('daily').scrollTop=0
 }
 function paint(){
  const n=Math.min(4,Math.floor(session.elapsed/60000))
  by('dailyTime').textContent=clock(remaining())
  by('dailyMinute').textContent='Minute '+(n+1)+' / 5'
  by('dailyBar').value=session.elapsed/1000
  const next=session.plan[n+1]
  by('dailyCue').textContent=mode==='wait'||mode==='ask'?'Zeit angehalten':clock((n+1)*60000-session.elapsed)+(next?' bis /'+next.p+'/':' bis zum Ende')
 }
 function tick(){
  if(!interval)return
  const now=performance.now()
  const delta=now-stamp
  stamp=now
  if(mode==='wait'||mode==='ask'||document.hidden)return
  const n=Math.floor(session.elapsed/60000)
  const boundary=(n+1)*60000
  session.elapsed=Math.min(boundary-(mode==='record'?1:0),session.elapsed+delta)
  if(remaining()<=0){
   session.date=today()
   streak.complete(session)
   closeTrainer()
   preview()
   return
  }
  if(session.elapsed===boundary){
   const block=session.plan[n+1]
   training.focus=new Map([[block.p,new Set([block.word])]])
   chooseSound(block.p)
   by('trainer').scrollTop=0
  }
  paint()
  const second=Math.floor(session.elapsed/1000)
  if(second!==savedSecond){savedSecond=second;save()}
 }
 function result(state){
  const block=session.plan[Math.floor(session.elapsed/60000)]
  block[state]++
  save()
 }
 function leave(){
  clearInterval(interval);interval=0
  save();refresh()
 }
 function clearSaved(){
  try{localStorage.removeItem(storageKey)}catch{persistent=false}
 }
 function reset(){session=null;clearSaved();streak.reset();refresh()}
 by('seriesTrain').onclick=()=>{by('series').close();preview()}
 by('statsDaily').onclick=by('dailyOpen').onclick=preview
 by('dailyBack').onclick=by('dailyClose').onclick=()=>by('daily').close()
 by('dailyPause').onclick=()=>{closeTrainer();preview()}
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&training?.daily){closeTrainer();preview()}
  if(!document.hidden)refresh()
 })
 window.addEventListener('pagehide',()=>{if(training?.daily)closeTrainer()})
 window.addEventListener('pageshow',refresh)
 let shownDate=today()
 setInterval(()=>{if(!interval&&shownDate!==today()){shownDate=today();refresh();if(by('daily').open)preview()}},15000)
 try{streak.complete(JSON.parse(localStorage.getItem(storageKey)))}catch{}
 refresh()
 return {refresh,leave,reset,result,mode(value){mode=value;stamp=performance.now();paint()}}
})()
