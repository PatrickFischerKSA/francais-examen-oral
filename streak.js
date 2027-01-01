// Only completed local calendar dates are retained. Calendar arithmetic uses
// date labels rather than elapsed hours, so a daylight saving change is harmless.
const streak=(()=>{
 const key='examen-oral-streak-v1'
 const goals=[
  [1,'Premier pas','🌱'],[3,'Bon départ','🚀'],[7,'Une semaine','⭐'],
  [14,'Belle énergie','⚡'],[30,'Un mois','🏅'],[60,'Quelle forme !','🏆'],
  [100,'Cent jours','💎']
 ]
 let days=new Set(),stored=true
 const date=()=>learning.dayOf(new Date())
 const count=n=>n+(n===1?' Tag':' Tage')
 const ordinal=day=>Date.parse(day+'T00:00:00Z')/86400000
 const label=day=>new Date(day+'T12:00:00').toLocaleDateString('de-CH')
 function read(){
  if(!stored)return
  try{
   const values=JSON.parse(localStorage.getItem(key)||'[]')
   days=new Set(values.filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(ordinal(d))))
  }catch{stored=false}
 }
 function compute(){
  read()
  let best=0,run=0,prev=-Infinity
  const awards=new Map()
  const today=date()
  for(const d of [...days].sort()){
   if(d>today)break
   const n=ordinal(d)
   run=n===prev+1?run+1:1
   prev=n
   if(run>best){best=run;awards.set(best,d)}
  }
  const current=ordinal(today)-prev<=1?run:0
  return {today,current,best,awards,done:days.has(today),next:goals.find(([n])=>n>best)}
 }
 function complete(view){
  if(!view||view.elapsed!==300000||!Number.isFinite(ordinal(view.date))||view.plan?.length!==5||
    !view.plan.some(b=>b.ok>0||b.practice>0||b.skip>0))return
  read()
  if(days.has(view.date))return
  days.add(view.date)
  try{localStorage.setItem(key,JSON.stringify([...days].sort()))}catch{stored=false}
 }
 function render(){
  const {today,current,best,awards,done,next}=compute()
  by('streakCount').textContent=count(current)+' in Folge'
  by('streakOpen').setAttribute('aria-label',count(current)+' in Folge · Trainingsserie und Abzeichen ansehen')
  by('streakGoal').textContent=done?'Heute geschafft ✓':current?'Heute fortsetzen':'Abzeichen ansehen'
  by('statsStreak').textContent='★  '+count(current)+' in Folge · Rekord '+count(best)+'  →'
  const numbers=by('seriesNumbers')
  numbers.replaceChildren()
  for(const [n,title] of [[current,'In Folge'],[best,'Rekord'],[goals.filter(([n])=>best>=n).length,'Abzeichen']]){
   const card=node('div','')
   card.append(node('b',n),node('span',title));numbers.append(card)
  }
  const week=by('seriesWeek')
  week.replaceChildren()
  for(let i=6;i>=0;i--){
   const d=new Date(today+'T12:00:00')
   d.setDate(d.getDate()-i)
   const day=learning.dayOf(d),hit=days.has(day)
   const cell=node('div','',hit?'earned':'')
   cell.append(node('span',i?d.toLocaleDateString('de-CH',{weekday:'short'}).replace('.',''):'Heute'),node('b',hit?'✓':d.getDate()))
   cell.title=label(day)+(hit?' · geschafft':' · offen')
   cell.setAttribute('aria-label',cell.title)
   week.append(cell)
  }
  by('seriesMessage').textContent=!stored?'Der Browser kann deine Serie gerade nicht dauerhaft speichern.':
   done?'Bravo ! Heute hast du dein Ziel erreicht. Morgen geht es weiter.':
   current?'Schliesse heute dein Training ab und erreiche '+count(current+1)+' in Folge.':
   best?'Ein neuer Anfang. Dein bisheriger Rekord liegt bei '+count(best)+'.':'Starte heute und hol dir dein erstes Abzeichen.'
  by('seriesProgress').hidden=!next
  if(next){by('seriesProgress').max=next[0];by('seriesProgress').value=current}
  by('seriesNext').textContent=next?'Noch '+count(next[0]-current)+' bis «'+next[1]+'»':'Alle Abzeichen gesammelt. Wie weit schaffst du es noch?'
  const medals=by('medals')
  medals.replaceChildren()
  for(const [n,name,symbol] of goals){
   const unlocked=awards.get(n)
   const badge=node('div','',unlocked?'earned':'')
   badge.append(node('span',symbol),node('b',name),node('div',count(n)),node('small',unlocked?label(unlocked):'Noch offen'))
   medals.append(badge)
  }
 }
 function feedback(view){
  const box=by('dailyReward')
  box.hidden=view.elapsed<300000
  if(box.hidden)return
  const {current,awards}=compute()
  const prize=goals.find(([n])=>awards.get(n)===view.date)
  const attempted=view.plan.some(b=>b.ok+b.practice+b.skip>0)
  box.replaceChildren(node('b',attempted?'★ '+count(current)+' in Folge':'Heute ohne Sprechversuch'))
  box.append(node('div',!attempted?'Diese Runde zählt nicht für die Serie.':
   prize?prize[2]+' Heute freigeschaltet · '+prize[1]:'Dein Training für heute zählt. Morgen kannst du die Serie verlängern.'))
  if(!stored)box.append(node('div','Speichern ist in diesem Browser blockiert.'))
  box.append(action('Meine Abzeichen →',open))
 }
 function open(){render();by('series').showModal();by('series').scrollTop=0}
 function reset(){
  days.clear()
  try{localStorage.removeItem(key);stored=true}catch{stored=false}
  render()
 }
 by('streakOpen').onclick=by('statsStreak').onclick=open
 by('seriesBack').onclick=by('seriesClose').onclick=()=>by('series').close()
 window.addEventListener('storage',e=>{if(!e.key||e.key===key)render()})
 return {render,feedback,complete,reset,status:compute,hasDays:()=>compute().best>0}
})()
