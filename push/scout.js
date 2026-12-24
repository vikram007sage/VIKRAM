'use strict'
const {createHash}=require('node:crypto')
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,18)
const {draft,board,hiringAddress,add}=require('../js/jobs.js')
async function parseAlert(source){
  // Ignore attachments and markup. Keep only a bounded text preview for review.
  if(!source || source.length > 250000) return {subject:'',text:''}
  const {subject,text}=await require('postal-mime').parse(source,{maxNestingDepth:12})
  return {subject:(subject||'').slice(0,250),text:(text||'').slice(0,24000)}
}
async function alerts(env){
  const {ImapFlow}=require('imapflow')
  const mail=new ImapFlow({host:'imap.gmail.com',port:993,secure:true,logger:false,
    auth:{user:env.SMTP_USER,pass:env.SMTP_PASS},socketTimeout:25000})
  mail.on('error',()=>{})
  await mail.connect()
  try{
    const folder=await mail.mailboxOpen('Vikram-Hiring',{readOnly:true})
    const posts=[]
    if(!folder.exists)return posts
    for await(const m of mail.fetch(Math.max(1,folder.exists-29)+':*',{source:{start:0,maxLength:250000}})){
      if(!m.source)continue
      const msg=await parseAlert(m.source)
      const text=msg.text||''
      const url=text.match(/https:\/\/(?:[a-z]+\.)?linkedin\.com\/(?:jobs\/view|posts)\/[^\s<>?]+/i)?.[0]
      posts.push({title:msg.subject,text,url,source:'Vikram-Hiring'})
    }
    return posts
  } finally {await mail.logout()}
}
async function scan(S,env=process.env,now=Date.now()){
  if(S.scout?.ts>now-30*60000)return false
  const sources=(env.HIRING_BOARDS||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,6).map(board)
  if(env.HIRING_LABEL==='enabled')sources.push(alerts(env))
  if(!sources.length)return false
  const results=await Promise.allSettled(sources)
  return add(S,results,now)
}
module.exports={parseAlert,scan,board,draft,hiringAddress,hash}
