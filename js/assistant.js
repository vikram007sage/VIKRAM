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
    if(/^(plan|today|morning|what should i (do|study)( today| now)?\??)$/i.test(cmd)) {
      T.ensureSeedTracks(S,today)
      const blocks=C.blocksOf(S.settings,today).filter(b=>b.e>hmNow&&!S.days?.[today]?.items?.[b.id]?.v)
      const queue=T.todayStudyQueue(S,today).queue.slice(0,5)
      const due=T.listReminders(S,today,nowMins,false).filter(x=>x.dueDate<=today)
      const pending=T.listOutreachQueue(S,'pending_approval').length
      return result(['Today · '+today+' IST',...blocks.slice(0,5).map(b=>b.s+'  '+b.t),
        ...queue.map(x=>'• '+x.title+' ('+x.estMins+' min)'),
        ...due.slice(0,8).map(x=>'Reminder '+x.dueTime+' · '+x.text),
        pending?pending+' outreach drafts to review':'',
        'Reply “move study to 20:00” or “remind me at 18:00 to review outreach”.'].filter(Boolean).join('\n').slice(0,3500))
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
