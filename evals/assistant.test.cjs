const test=require('node:test'),assert=require('node:assert/strict')
Object.assign(process.env,{TELEGRAM_BOT_TOKEN:'fake',TELEGRAM_CHAT_ID:'123',SMTP_USER:'test',SMTP_PASS:'fake',DATA_REPO:'example/private',DATA_TOKEN:'fake'})
const tg=require('../push/telegram'),T=require('../js/tracks'),C=require('../js/content'),A=require('../js/assistant'),jobs=require('../js/jobs')
const n={date:'2026-12-24',hm:'06:00',mins:360}
const state=()=>({settings:{},days:{},reminders:{},outreachQueue:{}})
const post={title:'Product Intern',company:'Example',text:'Research customer feedback. Apply at jobs@example.com',source:'Test'}
test('local plan adapts to a new reminder',()=>{
 const env={C,S:state(),today:n.date,hmNow:n.hm,nowMins:n.mins}
 assert(A.local('remind me at 18:00 to review outreach',env,T).mutated)
 assert.match(A.local('/plan',env,T).reply,/18:00 · review outreach/)
 assert(A.local('move study to 20:00',env,T).mutated)
})
test('429 falls back, keys stay scoped to their own service',async()=>{
 const keys=[]
 const router=A.router([{provider:'Groq',key:'one'},{provider:'OpenAI',key:'two'}],async(u,o)=>{
 keys.push([new URL(u).host,o.headers.Authorization])
 return keys.length===1?{ok:false,status:429}:{ok:true,json:async()=>({choices:[{message:{content:'ok'}}]})}
 },[])
 assert.equal((await router({messages:[]})).content,'ok')
 assert.deepEqual(keys,[['api.groq.com','Bearer one'],['api.openai.com','Bearer two']])
})
test('application contacts only, no guessed recipients, no duplicate drafts',()=>{
 const S=state(),r=[{status:'fulfilled',value:[post,post]}]
 jobs.add(S,r,1);jobs.add(S,r,2)
 assert.equal(Object.keys(S.outreachQueue).length,1)
 const d=jobs.draft(post)
 assert.equal(d.email,'jobs@example.com');assert.match(d.body,/PulseToPRD/)
 assert(!jobs.draft({...post,title:'Senior Product Manager'}))
 assert(!jobs.hiringAddress('For help contact support@example.com'))
 assert(!jobs.draft({...post,text:'Apply on our site'}))
 assert(!tg.sendable({...d,status:'sent'}))
 assert.notEqual(tg.approval(d),tg.approval({...d,body:'changed'}))
})
test('morning once, delivery failure leaves reminder due, retry works',async()=>{
 const S=state(),log={},out=[]
 T.ensureContainers(S)
 global.fetch=async(u,o)=>{out.push(JSON.parse(o.body));return {json:async()=>({ok:true})}}
 await tg.sendProactivePushes(S,log,n,'123')
 await tg.sendProactivePushes(S,log,n,'123')
 assert.equal(out.length,1)
 const r=T.addReminder(S,{text:'Call',dueDate:n.date,dueTime:'05:55'},n.date,n.mins).reminder
 global.fetch=async()=>({json:async()=>({ok:false})})
 await assert.rejects(tg.sendProactivePushes(S,log,n,'123'))
 assert(!r.tgSent)
 global.fetch=async()=>({json:async()=>({ok:true})})
 await tg.sendProactivePushes(S,log,n,'123')
 assert(r.tgSent)
})
test('paused outreach never sends, even with an old approval',async()=>{
 const d=jobs.draft(post),S=state(),data=tg.approval(d)
 S.outreachQueue[d.id]=d
 const cb=(id,action)=>({update_id:id,callback_query:{id:String(id),message:{chat:{type:'private',id:123}},from:{id:id===1?456:123},data:action}})
 let sent=0,claims=0
 require('nodemailer').createTransport=()=>({sendMail:async()=>{sent++}})
 global.fetch=async url=>{
 if(url.includes('/delivery/')){claims++;return {ok:true}}
 return {json:async()=>({ok:true,result:url.endsWith('getUpdates')?[cb(1,data),cb(2,data+'x'),cb(3,data),cb(4,data)]:[]})}
 }
 await tg.processUpdates(S,{},n)
 assert.equal(sent,0);assert.equal(claims,0);assert.equal(d.status,'pending_approval')
})
