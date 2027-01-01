import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const script=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8')
const tag='francais-examen-oral-daily'
function background(){
 const calls=[],events={}
 const old={endpoint:'old'}
 let state={active:true,updated:Date.now(),time:'17:10',zone:'Europe/Zurich',done:'2027-01-01',mute:'',sub:old}
 let subscription={toJSON:()=>old,unsubscribe:async()=>{subscription=null}}
 const context=vm.createContext({
  URL,Response,AbortSignal,atob,navigator:{},Notification:{permission:'granted'},
  caches:{open:async()=>({match:async()=>Response.json(state),put:async(_,res)=>{state=await res.json()}})},
  self:{
   location:{href:'https://example.org/app/sw.js'},clients:{matchAll:async()=>[]},
   addEventListener:(type,fn)=>{events[type]=fn},
   registration:{pushManager:{getSubscription:async()=>subscription,subscribe:async()=>({toJSON:()=>({endpoint:'new'})})}}
  },
  importScripts:()=>vm.runInContext(script('maintenance.js'),context),
  fetch:async(url,opts)=>{
   const path=new URL(url).pathname
   calls.push([path,opts.body&&JSON.parse(opts.body)])
   if(path==='/key')return Response.json({key:'A'.repeat(87)})
   if(path==='/status')return new Response(null,{status:410})
   return Response.json({})
  }
 })
 vm.runInContext(script('sw.js'),context)
 return {calls,state,context,run(type){
  let task
  events[type]({tag:tag+(type==='sync'?'-retry':'-check'),waitUntil:p=>{task=p}})
  return task
 }}
}
test('closed app renews a dead endpoint without sending a test or losing completion',async()=>{
 for(const type of ['periodicsync','pushsubscriptionchange','sync']){
  const {calls,run}=background()
  await run(type)
  assert.deepEqual(calls.map(([p])=>p),['/key','/status','/sync','/delete'])
  assert.equal(calls[2][1].sub.endpoint,'new')
  assert.equal(calls[2][1].done,'2027-01-01')
  assert.equal(calls[2][1].time,'17:10')
  assert.equal(calls[3][1].sub.endpoint,'old')
 }
})
test('no background activity for disabled, blocked or stale subscriptions',async()=>{
 for(const mode of ['disabled','blocked','stale']){
  const {calls,run,state,context}=background()
  if(mode==='disabled')state.active=false
  if(mode==='blocked')context.Notification.permission='denied'
  if(mode==='stale')state.updated=Date.now()-91*86400000
  await run('periodicsync')
  assert.deepEqual(calls,[])
 }
})
