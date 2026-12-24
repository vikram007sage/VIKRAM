// Shared weekly feedback. Only compare elapsed weekdays and explicitly recorded events.
function weeklyEvidence(S,days,previous,habits) {
  const dates=new Set(days.map(d=>d.day))
  const total=rows=>rows.reduce((n,r)=>n+r.studyMinutes,0)
  const minutes=total(days),prior=previous.slice(0,days.length)
  const logged=days.filter(d=>d.studyMinutes>0)
  const gaps=days.filter(d=>d.todayOpened&&!d.studyMinutes)
  const peak=logged.slice().sort((a,b)=>b.studyMinutes-a.studyMinutes)[0]
  const priorTotal=total(prior)
  const summary=[]
  if(!days.length)return {summary:['This week has not started.'],goals:[],habits:[],suggestion:''}
  if(peak){
    summary.push(minutes+' study minutes on '+logged.length+' of '+days.length+' days. Your highest total was on '+peak.day+' ('+peak.studyMinutes+' min).')
    if(priorTotal>0&&prior.length===days.length){
      const delta=minutes-priorTotal
      summary.push('Compared with the same days last week, you logged '+(!delta?'the same amount.':Math.abs(delta)+' minutes '+(delta>0?'more.':'less.')))
    }else summary.push('No comparable timer record from last week.')
  }else summary.push('No study timer ran in the saved history for these days. Work away from the timer may be missing.')
  const goals=[]
  for(const tr of Object.values(S.tracks||{})){
    if(!tr||tr.del)continue
    const items=tr.items||[]
    const completed=items.filter(i=>i.done&&dates.has(i.doneAt)).length
    const partial=items.reduce((n,it)=>n+Object.entries(it.parts||{}).reduce((a,[d,v])=>a+(dates.has(d)?v:0),0),0)
    if(completed||partial)goals.push(tr.title+' · '+completed+' completed'+(partial?' · '+partial+' min marked as partial work':''))
  }
  const pledges=days.flatMap(d=>S.days?.[d.day]?.pledge?.items||[])
  if(pledges.length)summary.push(pledges.filter(i=>i.done).length+' of '+pledges.length+' commitments checked off.')
  const recorded=days.filter(d=>d.todayOpened||d.timerMinutes||S.days?.[d.day]?.pledge||Object.keys(S.days?.[d.day]?.items||{}).length)
  if(recorded.length<days.length)summary.push((days.length-recorded.length)+' days have no planner or timer record. I left them out of habit rates.')
  const usable=habits.filter(h=>h.n>0).sort((a,b)=>b.pct-a.pct)
  const strong=usable[0],weak=usable.filter(h=>h.n>=2&&h.k<h.n).at(-1)
  const notes=[]
  if(strong?.k)notes.push(strong.h.t+' · '+strong.k+' of '+strong.n+' recorded days')
  if(weak&&(weak!==strong||!strong.k))notes.push(weak.h.t+' · '+weak.k+' of '+weak.n+' recorded days')
  let suggestion='Repeat the first study block from '+(peak?.day||'your next free morning')+' once next week.'
  if(!peak)suggestion='Time one study session next week so I can compare it with the following week.'
  else if(gaps.length>=2)suggestion='Start a 10-minute study timer when you open Today on your next two study days.'
  else if(weak)suggestion='Try “'+weak.h.t+'” after your first scheduled break on two days next week.'
  else if(pledges.length>=3&&pledges.filter(i=>i.done).length*2<pledges.length)suggestion='Choose one commitment each morning and check it off before adding another.'
  if(gaps.length)summary.push('Today was opened without a study timer on '+gaps.length+' of these days.')
  return {summary,goals,habits:notes,suggestion}
}
if(typeof module!=='undefined')module.exports=weeklyEvidence
