const test=require('node:test'),assert=require('node:assert/strict')
test('Monday report works once without push, only for the account owner',async()=>{
 Object.assign(process.env,{SMTP_USER:'owner@example.org',SMTP_PASS:'fake',DATA_TOKEN:'test',DATA_REPO:'test/private',NOW:'2026-12-28T01:00:00Z'})
 for (const k of ['VAPID_PRIVATE','VAPID_PUBLIC','STATE_FILE','DRY_RUN','MY_EMAIL','PARTNER_EMAIL'])delete process.env[k]
 const data={'state.json':{settings:{},days:{},reminders:{a:{id:'a',text:'test',dueDate:'2026-12-28',dueTime:'05:00'}}}}
 const sent=[]
 require('nodemailer').createTransport=()=>({sendMail:async msg=>sent.push(msg)})
 global.fetch=async(url,opts={})=>{
   assert(url.startsWith('https://api.github.com/repos/test/private'))
   if(url.endsWith('/private'))return Response.json({private:true})
   const file=url.split('/').pop()
   if(opts.method==='PUT'){
     assert.equal(file,'push-log.json')
     data[file]=JSON.parse(Buffer.from(JSON.parse(opts.body).content,'base64').toString())
     return Response.json({})
   }
   return data[file]?Response.json({sha:'stub',content:Buffer.from(JSON.stringify(data[file])).toString('base64')}):new Response(null,{status:404})
 }
 const {run}=require('../push/send')
 await run();await run()
 assert.equal(sent.length,1)
 assert.equal(sent[0].to,'owner@example.org')
 assert.equal(data['push-log.json'].selfSent,'2026-12-21')
 assert(!data['state.json'].reminders.a.pushed)
})
