// French speech-to-phoneme inference, isolated from the UI.
importScripts('ort.wasm.min.js')
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths=new URL('.',self.location.href).href
let engine,lex,alphabet,last
async function asset(name){
 const response=await fetch(name)
 if(!response.ok)throw Error(name)
 return response
}
async function load(){
 const bytes=new Uint8Array(126*1024*1024)
 let offset=0
 for(let i=0;i<3;i++){
  const part=new Uint8Array(await (await asset('fr'+i+'.bin')).arrayBuffer())
  bytes.set(part,offset)
  offset+=part.length
 }
 engine=await ort.InferenceSession.create(bytes.subarray(0,offset),{executionProviders:['wasm']})
 alphabet=[]
 for(const [c,id] of Object.entries(await (await asset('vocab.json')).json()))alphabet[id]=c
 lex=await (await asset('lexique.json')).json()
 lex.parce='paʁs'
}
async function recognize(x){
 // Pad both edges, then normalize over the complete utterance.
 const a=new Float32Array(x.length+6400)
 a.set(x,3200)
 let sum=0,power=0,clipped=0
 for(const v of x){sum+=v;power+=v*v;if(Math.abs(v)>.99)clipped++}
 const mean=sum/a.length,sd=Math.sqrt(power/a.length-mean*mean)
 if(sd<.002||clipped>x.length*.05)return []
 for(let i=0;i<a.length;i++)a[i]=(a[i]-mean)/sd
 const {logits}=await engine.run({audio:new ort.Tensor('float32',a,[1,a.length])})
 const out=[],data=logits.data,n=logits.dims[2]
 let prev=-1
 for(let t=0;t<data.length;t+=n){
  let best=0,total=0
  for(let j=1;j<n;j++)if(data[t+j]>data[t+best])best=j
  for(let j=0;j<n;j++)total+=Math.exp(data[t+j]-data[t+best])
  const p=alphabet[best],conf=1/total
  if(best!==prev&&p&&best<57&&best!==0&&p!=='ː'){
   if(p==='̃'){
    if(out.length&&/^[aeɛɑɔœo]$/.test(out.at(-1).p)){
     out.at(-1).p+='̃'
     out.at(-1).conf=Math.min(out.at(-1).conf,conf)
    }
   }else out.push({p,conf,time:Math.max(0,t/n*.02-.19)})
  }
  prev=best
 }
 return out
}
const variants=[['œ̃','ɛ̃'],['a','ɑ'],['o','ɔ'],['e','ɛ'],['ø','œ','ə'],['ʁ','r','ɹ','ɾ','ɣ']]
function same(a,b){return a===b||variants.some(group=>group.includes(a)&&group.includes(b))}
function align(words,heard){
 const target=[],unknown=[]
 for(const [k,word] of words.entries()){
  const parts=word.replaceAll('’',"'").split("'")
  let ipa=Object.hasOwn(lex,word)?lex[word]:parts.every(x=>Object.hasOwn(lex,x))?parts.map(x=>lex[x]).join(''):''
  if(word==='neuf'&&/^heure|^ans/.test(words[k+1]))ipa='nœv'
  if(word==='dix'&&/^heure|^ans/.test(words[k+1]))ipa='diz'
  if(!ipa){unknown.push(word);target.push({p:'…',k,word});continue}
  for(const p of ipa.match(/.̃?/gu))target.push({p,k,word})
 }
 // Weighted edit distance. Ignore missing schwas, tolerate extra liaison consonants.
 const n=target.length,m=heard.length
 if(!n||!m||n>350||m>500)return {unknown,items:[]}
 const cost=Array.from({length:n+1},()=>new Float32Array(m+1))
 const path=Array.from({length:n+1},()=>new Uint8Array(m+1))
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  if(!i&&!j)continue
  const a=target[i-1]?.p,b=heard[j-1]?.p
  const sub=i&&j?cost[i-1][j-1]+ (a==='…' ? .2 : same(a,b)?0:1):Infinity
  const del=i?cost[i-1][j]+(a==='ə' ? .3 : 1):Infinity
  const add=j?cost[i][j-1]+(a==='…' ? .15 : ['z','t','n'].includes(b)&&target[i]?.k!==target[i-1]?.k ? .5 : 1):Infinity
  const best=Math.min(sub,del,add)
  cost[i][j]=best
  path[i][j]=best===sub?1:best===del?2:3
 }
 const items=[]
 let i=n,j=m
 while(i||j){
  const step=path[i][j]
  if(step===3){j--;continue}
  const t=target[--i],h=step===1?heard[--j]:null
  items.unshift({...t,heard:h?.p,time:h?.time,conf:h?.conf,match:!!h&&same(t.p,h.p)})
 }
 const anchors=items.filter(t=>t.match&&t.conf>=.55).length
 if(anchors<Math.min(3,n-1)||anchors<Math.max(m,n)*.5||n<2)return {unknown,items:[]}
 for(const [k,t] of items.entries()){
  const anchored=[items[k-1],items[k+1]].filter(Boolean).every(x=>x.match&&x.conf>=.6)
  const glide=(t.p==='y'&&items[k+1]?.p==='i')
  if(glide)t.p='ɥ'
  t.state=['…','ə','ː','ʊ','x','ɪ'].includes(t.p)||glide||!t.heard?'skip':t.match&&t.conf>=.55?'ok':
    !t.match&&anchored&&t.conf>=.82&&t.heard!=='ə'?'practice':'skip'
 }
 return {unknown,items}
}
let queue=Promise.resolve()
onmessage=e=>{queue=queue.then(()=>processClip(e))}
async function processClip({data:{id,words,x,clip}}){
 try{
  if(!engine)await load()
  if(last?.clip!==clip)last={clip,heard:await recognize(x)}
  postMessage({id,...align(words,last.heard)})
 }catch(e){postMessage({id,error:String(e)})}
}
