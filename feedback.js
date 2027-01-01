let engine,serial=0,modelPromise
const pending=new Map()
function failChecks(){
 engine?.terminate()
 engine=null
 for(const resolve of pending.values())resolve(null)
 pending.clear()
}
function grammar(s){
 return new Promise(resolve=>{
  if(!engine){
   try{engine=new Worker('vendor/check.js')}catch{return resolve(null)}
   engine.onerror=failChecks
   engine.onmessage=({data:{id,errors}})=>{
    pending.get(id)?.(errors)
    pending.delete(id)
   }
  }
  const id=++serial
  const timeout=setTimeout(failChecks,25000)
  pending.set(id,result=>{clearTimeout(timeout);resolve(result)})
  engine.postMessage({id,s})
 })
}
function basics(s){
 const errors=[]
 function rule(pattern,fix,sMessage){
  for(const m of s.matchAll(pattern)){
   const replacement=fix(m)
   errors.push({nStart:m.index,nEnd:m.index+m[0].length,sMessage,
    aSuggestions:[m[0][0]===m[0][0].toUpperCase()?replacement[0].toUpperCase()+replacement.slice(1):replacement]})
  }
 }
 rule(/\bje +(?=(?:ai\b|aim|habit|étudi|écout|ador|arriv|apprend|utilis|allais|irai|étais|espère|oubli|entre|écri|ouvr))/gi,()=> 'j’','Vor einem Vokal oder stummen h wird «je» zu «j’».')
 rule(/\bje suis(?= +(?:\d+|onze|douze|treize|quatorze|quinze|seize|dix[- ](?:sept|huit|neuf)|vingt) ans\b)/gi,()=> 'j’ai','Das Alter gibst du mit «avoir» an.')
 rule(/\bà le (?=(?:cinéma|musée|parc|restaurant|marché|collège|lycée|lac|théâtre|stade)\b)/gi,()=> 'au ','«À» und «le» werden zu «au».')
 rule(/\b(?:le|la) +(?=(?:école|ami|hôtel|histoire|affiche|après-midi|activit|endroit|acteur|actrice))/gi,()=> 'l’','Vor einem Vokal oder stummen h wird der Artikel zu «l’».')
 rule(/\bje me l[eé]ve\b/gi,()=> 'je me lève','Bei «je me lève» trägt das erste e einen accent grave.')
 return errors
}
function loadVoice(){
 if(!modelPromise){
  const script=new Promise((resolve,reject)=>{
   if(window.Vosk)return resolve()
   const tag=document.createElement('script')
   tag.src='vendor/vosk.js';tag.onload=resolve;tag.onerror=reject
   document.head.append(tag)
  })
  modelPromise=script.then(()=>Vosk.createModel(new URL('vendor/fr-022.tar.gz',document.baseURI).href,-1))
   .catch(e=>{modelPromise=null;throw e})
 }
 return modelPromise
}
async function transcribe(blob){
 const ctx=new OfflineAudioContext(1,16000,16000)
 const audio=await ctx.decodeAudioData(await blob.arrayBuffer())
 const samples=audio.getChannelData(0)
 let peak=0
 for(const v of samples)peak=Math.max(peak,Math.abs(v))
 if(peak<.004)return []
 const model=await loadVoice()
 const rec=new model.KaldiRecognizer(16000)
 try{
  return await new Promise((resolve,reject)=>{
   const words=[]
   const timeout=setTimeout(()=>reject(Error('Timeout')),60000)
   rec.setWords(true)
   rec.on('error',()=>{clearTimeout(timeout);reject(Error('Vosk'))})
   rec.on('result',({result})=>{
    clearTimeout(timeout)
    words.push(...(result.result||[]))
    resolve(words)
   })
   const padded=new Float32Array(samples.length+9600)
   padded.set(samples,4800)
   rec.acceptWaveformFloat(padded,16000)
   rec.retrieveFinalResult()
  })
 }finally{rec.remove()}
}
const tokens=s=>s.toLowerCase().match(/[\p{L}\d]+(?:[’'-][\p{L}\d]+)*/gu)||[]
const norm=s=>s.replaceAll('’',"'").normalize('NFD').replace(/\p{M}/gu,'')
// Align words in order so a missing word does not shift every subsequent comparison.
function compare(expected,words){
 const a=tokens(expected),b=words.map(w=>w.word)
 const dp=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1))
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--){
  dp[i][j]=norm(a[i])===norm(b[j])?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1])
 }
 let i=0,j=0
 const practice=[]
 while(i<a.length){
  if(j<b.length&&norm(a[i])===norm(b[j])){
   if(words[j].conf<.65)practice.push(a[i])
   i++;j++
  }else if(j===b.length||dp[i+1][j]>=dp[i][j+1])practice.push(a[i++])
  else j++
 }
 return {practice:[...new Set(practice)],matched:dp[0][0],total:a.length}
}
function tip(word){
 for(const [pattern,hint] of [
  [/^(vais|fais|mais)$/,'Achte auf den Vokal. «Vais» und «fais» enden auf einen offenen e-Laut, das s bleibt stumm.'],
  [/^(les|mes|des)$/,'Sprich den geschlossenen e-Laut. Vor einem Vokal folgt oft ein stimmhaftes s, wie in «mes amis».'],
  [/^(plage|nage|village|voyage|personnage)$/,'Das «g» klingt wie ein stimmhaftes sch. Das letzte e bleibt meist stumm.'],
  [/^(suis|nuit|huit)$/,'Runde die Lippen wie für ü und gehe direkt zum i über.'],
  [/^(habite|j.habite|heure|heures|hôtel|histoire)$/,'Das h ist stumm. Beginne den Wortteil direkt mit dem Vokal.'],
  [/^(amis|amies|ami|amie)$/,'Betone beim Nachsprechen das i am Ende. Alle vier Formen klingen gleich.'],
  [/^(région|régions)$/,'Sprich «ré» geschlossen und das Ende «ion» nasal, ohne ein separates n.'],
  [/^(cinéma|école|préféré|préférée)$/,'Sprich «é» geschlossen wie das e in «See».'],
  [/^nous$|^vous$/,'Vor einem Vokal hörst du oft ein verbindendes stimmhaftes s, etwa in «mes amis».'],
  [/eau|au/,'Sprich «eau» oder «au» als einen einzigen o-Laut.'],
  [/ou/,'Sprich «ou» wie das deutsche u.'],
  [/oi/,'Verbinde «oi» zu einem kurzen «wa».'],
  [/on(?![aeiouyén])/,'Sprich «on» nasal. Lass das n nicht einzeln hören.'],
  [/(an|en)(?![aeiouyénm])/,'Achte auf den Nasallaut. Sprich das n nicht einzeln aus.'],
  [/ch/,'In vielen Wörtern klingt «ch» wie «sch» in «Schule».'],
  [/u/,'Achte auf das französische «u». Es klingt oft wie ein deutsches ü.'],
  [/é/,'Sprich «é» geschlossen wie das e in «See».'],
  [/^j/,'Beginne mit einem weichen, stimmhaften sch-Laut.']
 ])if(pattern.test(word))return hint
 return 'Hör dir das Wort langsam an und sprich es dann im ganzen Satz nach.'
}
function node(tag,text,cls){
 const el=document.createElement(tag)
 el.textContent=text
 if(cls)el.className=cls
 return el
}
function action(label,handler){
 const btn=node('button',label)
 btn.onclick=handler
 return btn
}
function listenTo(s,onError=statusMsg){
 document.querySelectorAll('audio').forEach(a=>a.pause())
 if(!window.speechSynthesis)return statusMsg('Vorlesen ist nicht verfügbar.')
 speechSynthesis.cancel()
 const msg=new SpeechSynthesisUtterance(s)
 msg.lang='fr-FR';msg.rate=.76
 const local=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('fr'))
 if(local)msg.voice=local
 else if(!confirm('Keine lokale französische Stimme gefunden. Der Browser kann den Text an einen Sprachdienst senden. Trotzdem vorlesen?'))return
 msg.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))onError('Französische Stimme nicht verfügbar.')}
 speechSynthesis.speak(msg)
}
function pronunciation(box,r,i,s){
 const result=r.speech[i]
 if(!result)return ''
 const {words,error}=result
 if(!words?.length){
  const note=error||'Keine Wörter erkannt. Sprich näher am Mikrofon und versuche es erneut.'
  box.append(node('div',note,'warn'))
  return note
 }
 const heard=words.map(w=>w.word).join(' ')
 box.append(node('div','Erkannt · '+heard))
 const {practice,matched,total}=compare(s,words)
 const note=!total?'Gib deinen Zielsatz für den Vergleich ein.':
  result.free&&norm(s)===norm(result.initial)?'Frei gesprochen · '+(practice.length?'Unsicher erkannt':'Keine auffälligen Unsicherheiten'):
  matched+' von '+total+' Zielwörtern erkannt'
 box.append(node('b',note))
 for(const w of practice.slice(0,3)){
  const item=node('div','','practice')
  item.append(action('▷ '+w,()=>listenTo(w)),node('span',tip(w)))
  box.append(item)
 }
 if(total&&matched===total&&words.length>total)box.append(node('div','Die Erkennung hat zusätzliche Wörter gehört. Vergleiche beide Fassungen.'))
 return note+(practice.length?' · Übe «'+practice.slice(0,3).join('», «')+'»':'')
}
function checkLine(container,field,r,i){
 const box=node('div','','feedback')
 box.setAttribute('aria-live','polite')
 container.append(box)
 let version=0,timer
 function run(delay){
  const current=++version
  clearTimeout(timer)
  const s=field.value.normalize('NFC').trim()
  box.replaceChildren()
  r.notes[i]={grammar:'Prüfung läuft …',voice:r.clips[i]?'Auswertung läuft …':'Keine Aufnahme'}
  if(!s&&!r.clips[i])return
  timer=setTimeout(async()=>{
   if(!container.isConnected)return
   const notes=r.notes[i]
   const voice=node('div','','voice')
   if(r.clips[i])notes.voice=pronunciation(voice,r,i,s)
   const result=node('div','Grammatik wird geprüft …')
   box.append(result,voice)
   if(r.clips[i])soundFeedback(container,voice,r,i,s,notes)
   if(!s){
    notes.grammar=result.textContent='Für die Grammatikprüfung fehlt der Wortlaut.'
    return
   }
   const errors=await grammar(s.replaceAll("'",'’'))
   if(current!==version||!container.isConnected)return
   const extra=basics(s)
   const list=[...extra,...(errors||[]).filter(e=>!extra.some(x=>x.nStart<e.nEnd&&x.nEnd>e.nStart))]
   result.replaceChildren()
   const info=!errors?'Grammatikprüfung eingeschränkt.':!valid(s)?'Ergänze einen vollständigen Satz.':list.length?'Grammatik und Schreibweise':'Keine Auffälligkeit gefunden'
   result.append(node('b',info,!errors||list.length||!valid(s)?'warn':'good'))
   notes.grammar=list.length?list.map(e=>s.slice(e.nStart,e.nEnd)+(e.aSuggestions?.length?' → '+e.aSuggestions.slice(0,3).join(' / '):' prüfen')).join(' · '):info
   for(const e of list){
    const item=node('div','','issue')
    const text=s.slice(e.nStart,e.nEnd)
    item.append(node('b','«'+text+'» '),node('span',e.sMessage))
    for(const fix of (e.aSuggestions||[]).slice(0,5)){
     const replacement=s.slice(0,e.nStart)+fix+s.slice(e.nEnd)
     const btn=action('→ '+(fix||'Entfernen'),()=>{
      field.value=replacement
      field.dispatchEvent(new Event('input'))
     })
     btn.title=replacement
     item.append(btn)
    }
    result.append(item)
   }
   result.append(action('▷ Satz anhören',()=>listenTo(s)))
   if($('dialog').open)summary()
   update()
  },delay)
 }
 field.oninput=()=>{r.texts[i]=field.value;save();update();run(430)}
 run(0)
}
function summary(){
 const r=rounds[index]
 by('summary').replaceChildren()
 soundSummary(r)
 r.notes.forEach((note,i)=>{
  const entry=node('div','','entry')
  entry.append(node('b',(i+1)+'. '+(r.texts[i]||'Aufnahme')),node('div',note.grammar),node('div',note.voice))
  if(note.sounds)entry.append(node('div','Laute · '+note.sounds.note))
  by('summary').append(entry)
 })
}
