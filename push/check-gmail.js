'use strict'
async function check(env, createTransport = require('nodemailer').createTransport) {
  const user=(env.SMTP_USER||'').trim()
  const pass=(env.SMTP_PASS||'').replace(/\s/g,'')
  if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(user)||!pass)throw Error('configuration')
  const t=createTransport({service:'gmail',auth:{user,pass},connectionTimeout:20000,socketTimeout:25000})
  try{
    await t.verify()
    console.log('Gmail authenticated.')
    if(env.TEST_SELF!=='true')return
    const result=await t.sendMail({from:user,to:user,envelope:{from:user,to:[user]},subject:'Vikram · Gmail connection test',
      text:'Your Gmail account can send Vikram reports. This is a one-time connection check. No personal activity is included.'})
    if(result.accepted?.length!==1 || result.rejected?.length)throw Error('delivery')
    console.log('Gmail accepted one message for the same account.')
  }finally{t.close()}
}
module.exports={check}
if(require.main===module)check(process.env).catch(e=>{
  const reason=e.code==='EAUTH'?'Authentication failed. Check the Gmail app password.':
    ['configuration','delivery'].includes(e.message)?e.message:'Connection or delivery failed. Inspect Gmail account settings.'
  console.error(reason)
  process.exitCode=1
})
