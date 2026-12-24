/* Shared by the PWA and private Telegram worker. No credentials in synced state. */
const VikramAssistant = (() => {
  const providers = {
    Groq: ['https://api.groq.com/openai/v1/chat/completions','openai/gpt-oss-20b'],
    OpenAI: ['https://api.openai.com/v1/chat/completions','gpt-4.1-mini'],
    Gemini: ['https://generativelanguage.googleapis.com/v1beta/openai/chat/completions','gemini-2.5-flash']
  }
  function router(accounts, fetchImpl, badges) {
    let current = 0
    return async payload => {
      while(current < accounts.length) {
        const {provider,key,model} = accounts[current]
        const [url,defaultModel] = providers[provider]
        try {
          const res = await fetchImpl(url, {
            method:'POST', redirect:'error', credentials:'omit', signal:AbortSignal.timeout(24000),
            headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
            body:JSON.stringify({...payload, model:model||defaultModel})
          })
          if(res.ok) {
            const data=await res.json()
            if(data.choices?.[0]?.message) {
              if(!badges.includes(provider))badges.push(provider)
              return data.choices[0].message
            }
          }
          badges.push(provider+' '+res.status)
        } catch { badges.push(provider+' unreachable') }
        current++
      }
      throw new Error('No model replied. '+badges.join(' · ')+'. Try “plan” or “remind me at 18:00 to call home”.')
    }
  }
  function local(text,env,T) {
    const {S,C,today,hmNow,nowMins}=env
    const result=(reply,mutated=false)=>({reply,mutated,badges:['Planner']})
    const cmd=text.trim().replace(/^\//,'')
    const cap=cmd.match(/^(?:i (?:only )?have |plan for |limit today to )(?:only )?(\d{1,4})\s*(?:m|min|minutes?)(?: left)?(?: today)?[.!]?$/i)
    if(cap||/^reset today'?s limit$/i.test(cmd)){
      if(cap&&Number(cap[1])>1440)return result('Use 0 to 1440 minutes.')
      T.setCapacity(S,today,cap?Number(cap[1]):null)
      const plan=local('plan',env,T)
      return result((cap?'Today’s limit is '+cap[1]+' minutes.':'Limit removed.')+'\n'+plan.reply,true)
    }
    if(/^rebalance(?: my)? week$/i.test(cmd)){
      const r=T.rebalanceTrack(S,'all',today,nowMins,C)
      return result(r.summary||r.error,r.ok)
    }
    if(/^(plan|today|morning|what should i (do|study)( today| now)?\??)$/i.test(cmd)) {
      T.ensureSeedTracks(S,today)
      const blocks=C.blocksOf(S.settings,today).filter(b=>b.e>hmNow&&b.k!=='sleep'&&!(b.items?.length&&b.items.every(i=>S.days?.[today]?.items?.[i]?.v)))
      const plan=T.todayStudyQueue(S,today,nowMins,C),queue=plan.queue.slice(0,6)
      const due=T.listReminders(S,today,nowMins,false).filter(x=>x.dueDate<=today)
      const pending=T.listOutreachQueue(S,'pending_approval').length
      return result(['Today · '+today+' IST',...blocks.slice(0,5).map(b=>b.s+'  '+b.t),
        'Study · '+plan.days[0].used+' min planned today',
        ...queue.map(x=>x.start+'–'+x.end+' '+x.title+(x.partial?' (part)':'')),
        ...plan.risks.map(r=>r.title+' needs another '+r.minutes+' min by '+r.deadline),
        ...due.slice(0,8).map(x=>'Reminder '+x.dueTime+' · '+x.text),
        pending?pending+' outreach drafts to review':'',
        'Reply “move study to 20:00” or “remind me at 18:00 to read a chapter”.'].filter(Boolean).join('\n').slice(0,3500))
    }
    if(/^remind(?: me)?\b/i.test(cmd) && /\b(?:(?:2[4-9]|[3-9]\d):\d\d|\d\d?:[6-9]\d)\b/.test(cmd))return result('Use a valid time, such as 18:30.')
    if(/^remind(?: me)?\b/i.test(cmd) && /\b(?:\d{1,2}:\d\d|\d{1,2}\s*(?:am|pm))\b/i.test(cmd)){
      const value=cmd.match(/^remind me (?:today |tomorrow )?(?:at )?\d{1,2}(?::\d\d)?(?:\s*[ap]m)?\s+to\s+(.+)/i)
      const r=T.addReminder(S,value?{text:value[1],when:cmd}:{rawInput:cmd},today,nowMins)
      return result(r.summary||r.error,r.ok)
    }
    const shift=cmd.match(/^(?:move|shift) (.+?) to ((?:[01]\d|2[0-3]):[0-5]\d)$/i)
    if(shift){
      const r=T.updateTodayBlock(S,C,{block_match:shift[1],new_start:shift[2]},today)
      return result(r.summary||r.error,r.ok)
    }
    return null
  }
  return {providers,router,local}
})()
if(typeof module!=='undefined')module.exports=VikramAssistant
