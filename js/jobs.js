const VikramJobs=(()=>{
// Stable cross-device listing identifier, independent of the provider credentials.
function hash(s){
  let n=14695981039346656037n
  for(const c of s)n=BigInt.asUintN(64,(n^BigInt(c.codePointAt(0)))*1099511628211n)
  return n.toString(16)
}
const clean=s=>String(s||'').replace(/\s+/g,' ').trim()
function hiringAddress(text){
  const emails=[...text.matchAll(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi)].filter(m=>
    !/no.?reply|unsubscribe|support@|privacy@|accessibility|accommodation|security@|legal@|@linkedin\.com/i.test(m[0]) &&
    /\b(?:apply|applications?|send|email|reach out|resume|cv|contact)\b[^.!?\n]{0,90}$/i.test(text.slice(Math.max(0,m.index-110),m.index)))
  const unique=[...new Set(emails.map(m=>m[0].toLowerCase()))]
  return unique.length===1?unique[0]:''
}
function draft({title,company,url,text,source}) {
  const role=clean(title).slice(0,125)
  company=clean(company).slice(0,75)
  if(!/\b(product|apm|strategy|founder.?s office|growth|business analyst|data analyst|venture capital|investment analyst|finance)\b/i.test(role) ||
    /\b(senior|sr\.?|staff|principal|vp|director|head|lead|manager [2-9]|manager II)\b/i.test(role))return
  if(!/\b(intern(?:ship)?s?|graduate|entry.level|junior|apm|associate|analyst|new grad|trainee)\b/i.test(role))return
  const email=hiringAddress(text)
  if(!email&&!/^https:\/\/[^\s]+$/i.test(url||''))return
  const choices=[
    [/user research|customer (insights|feedback)|interviews|discovery/i,'customer research','I built PulseToPRD to trace a product proposal back to the app reviews that prompted it. I can walk you through a search failure that changed how I check relevance.'],
    [/sql|analytics|experiments?|data analysis/i,'analysis','I used SQL to investigate repeat purchases in the Olist marketplace dataset. I can share the queries and explain how I defined the customer groups.'],
    [/finance|investments?|venture capital/i,'financial analysis','I conducted investment and sector research for Oister Global through IFSA, including startup IPO risk assessments. I would be glad to discuss how I evaluate a business.'],
    [/founder|operations|growth/i,'building a business','I co-founded KiFayti at IIT Kharagpur and worked on low-cost soil and water sensors. I can share how we narrowed the product scope.'],
    [/product|apm/i,'product development','I built Vikram to plan study sessions around a changing schedule. Using it myself helped me spot where a fixed plan failed after a missed day.']
  ]
  const match=(/finance|investment/i.test(role)?choices[2]:null) || choices.slice(0,2).find(([re])=>re.test(text)) || choices.find(([re])=>re.test(role)) || choices.find(([re])=>re.test(text))
  if(!match)return
  const [,skill,proof]=match
  const id='sc'+hash((url||email)+'|'+role.toLowerCase())
  const subject=('Application for '+role).slice(0,150)
  const body=['Hello,','I’m Aryan Rajak, a student at IIT Kharagpur. I saw the '+role+' opening'+(company?' at '+company:'')+' and was interested in the work on '+skill+'.',proof,'Would you be open to a short conversation about what you need from the person joining the team?','Best,\nAryan Rajak\nhttps://aryan-rajak-product.vercel.app/'].join('\n\n')
  return {id,role,company:company||'Check source',url,email,emailStatus:email?'published':'no address',subject,body,source,status:'pending_approval',ts:Date.now()}
}
async function board(name){
  if(!/^[a-z0-9_-]{1,48}$/i.test(name))throw Error('Invalid board name')
  const res=await fetch('https://boards-api.greenhouse.io/v1/boards/'+name+'/jobs?content=true',{signal:AbortSignal.timeout(18000),redirect:'error'})
  if(!res.ok)throw Error('Board unavailable')
  const jobs=(await res.json()).jobs
  return jobs.filter(j=>/\bIndia\b|Bengaluru|Bangalore|Mumbai|Hyderabad|Gurugram|Gurgaon|Delhi|Pune|^Remote$/i.test(j.location?.name||'')).map(j=>({
    title:j.title,company:name,url:j.absolute_url,source:'Greenhouse · '+j.location.name,
    text:j.content.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&')
  }))
}
function add(S,results,now){
  let added=0
  for(const result of results)if(result.status==='fulfilled'){
    for(const row of result.value){
      const d=draft(row)
      if(!d||S.outreachQueue[d.id]||added>=8)continue
      S.outreachQueue[d.id]=d;added++
    }
  }
  S.scout={ts:now,added,failed:results.filter(x=>x.status==='rejected').length}
  return true
}

return {draft,board,hiringAddress,add}
})()
if(typeof module!=='undefined')module.exports=VikramJobs
