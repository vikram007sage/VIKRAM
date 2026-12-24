const test=require('node:test'), assert=require('node:assert/strict')
const T=require('../js/tracks'),A=require('../js/assistant'),review=require('../js/weekly')
const date='2026-12-24'
const track=(id,due=date)=>({id,title:id,dailyMins:90,deadline:due,items:[{id:'1',t:'First',estMins:60,due:'2026-12-22'},{id:'2',t:'Second',estMins:30,due}]})
const setup=()=>({settings:{},tracks:{a:track('a'),b:track('b','2026-12-27')}})
const C={blocksOf:()=>[{s:'09:00',e:'11:00',k:'prep'},{s:'09:30',e:'10:15',k:'lab'},{s:'10:15',e:'10:50',k:'prep'}]}
test('two courses share one clock, allowing for a late start, overlap and lab',()=>{
 const s=setup(),p=T.planWeek(s,C,date,555)
 assert.equal(p.days[0].used,60)
 assert.deepEqual(p.queue.map(x=>[x.start,x.end]),[['09:15','09:30'],['10:15','11:00']])
 assert.equal(p.risks[0].minutes,30)
 assert(p.queue.every(x=>x.trackId==='a'))
 T.rebalanceTrack(s,'all',date,555,C)
 assert.equal(s.tracks.a.deadline,date)
})
test('a 25 minute limit schedules part of a lesson and respects the limit after logging it',()=>{
 const s=setup(),env={S:s,C,today:date,nowMins:540,hmNow:'09:00'}
 assert(A.local('I only have 25 minutes today',env,T).mutated)
 let p=T.planWeek(s,C,date,540)
 assert.equal(p.queue[0].estMins,25);assert(p.queue[0].partial)
 Object.assign(s.tracks.a.items[0],{progress:25,parts:{[date]:25}})
 p=T.planWeek(s,C,date,540)
 assert.equal(p.queue.length,0)
 assert.equal(p.days[1].queue[0].estMins,30)
 assert.equal(p.days[1].queue[1].estMins,5)
})
test('priority breaks ties, paused courses are skipped, completed items remain unchanged',()=>{
 const s=setup();s.tracks.b.deadline=date;s.tracks.b.priority='high'
 assert.equal(T.planWeek(s,C,date).queue[0].trackId,'b')
 s.tracks.b.status='paused'
 Object.assign(s.tracks.a.items[0],{done:true,doneAt:date})
 const p=T.planWeek(s,C,date);assert.equal(p.days[0].used,30)
 assert(!p.days.some(day=>day.queue.some(row=>row.trackId==='b')))
 T.rebalanceTrack(s,'all',date,0,C)
 assert.equal(s.tracks.a.items[0].due,'2026-12-22')
})
test('no time left never claims work is complete',()=>{
 const p=T.planWeek(setup(),C,date,1150)
 assert.equal(p.queue.length,0);assert.equal(p.openCount,4)
 assert.equal(p.risks[0].minutes,90)
})
test('Thursday compares only four days and counts progress separately',()=>{
 const rows=[45,0,30,0].map((studyMinutes,i)=>({studyMinutes,day:'2026-12-'+(21+i),todayOpened:true}))
 const prior=[60,0,0,0,120,120,120].map(studyMinutes=>({studyMinutes}))
 const s=setup();s.tracks.a.items[0].parts={[date]:20}
 const r=review(s,rows,prior,[{h:{t:'Read'},n:3,k:2,pct:67}])
 assert.match(r.summary.join(' '),/15 minutes more/);assert.match(r.goals[0],/20 min/)
 assert.match(r.suggestion,/10-minute/)
})
test('untracked days and zero-history weeks are distinguished',()=>{
 const r=review({},[{day:date,studyMinutes:0}],[],[])
 assert.match(r.summary.join(' '),/no planner/)
 assert.equal(review({},[],[],[]).suggestion,'')
})
