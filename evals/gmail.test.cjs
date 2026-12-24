const test=require('node:test'),assert=require('node:assert/strict')
const {check}=require('../push/check-gmail')
test('Gmail check only delivers on explicit request to the authenticated address',async()=>{
 const sent=[],env={SMTP_USER:'me@example.org',SMTP_PASS:'fake',PARTNER_EMAIL:'other@example.org'}
 const mock=()=>({verify:async()=>true,close(){},sendMail:async msg=>{sent.push(msg);return {accepted:[msg.to]}}})
 await check(env,mock)
 assert.equal(sent.length,0)
 await check({...env,TEST_SELF:'true'},mock)
 assert.equal(sent.length,1)
 assert.deepEqual(sent[0].envelope.to,[env.SMTP_USER])
 await assert.rejects(check({...env,SMTP_USER:'a@example.org,b@example.org'},mock))
})
