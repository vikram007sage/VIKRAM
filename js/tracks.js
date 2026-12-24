/* VIKRAM v3 · Dynamic Goals & Study Tracks + Persistent Reminders & Memory.
   Works in both browser (window.VK_TRACKS + VK_EXT UI) and Node (module.exports for push/telegram.js & evals). */
var VK_TRACKS = (function () {
  'use strict';

  const addDays = (ds, n) => { const d = new Date(ds + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diffDays = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
  const toMin = hm => { const p = String(hm || '09:00').split(':').map(Number); return (p[0] || 0) * 60 + (p[1] || 0); };
  const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const uid = pfx => pfx + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function ensureContainers(S) {
    S.tracks = S.tracks || {};
    S.reminders = S.reminders || {};
    S.memory = S.memory || {};
    S.outreachQueue = S.outreachQueue || {};
    S.settings = S.settings || {};
    return S;
  }

  // Distribute unfinished items starting from startDate respecting dailyMins (and spreading evenly up to deadline if deadline leaves slack)
  function distributeDates(items, startDate, dailyMins, deadline) {
    const budget = Math.max(15, +dailyMins || 60);
    const open = items.filter(it => !it.done);
    if (!open.length) return 0;
    // First calculate minimum days needed at dailyMins budget
    const slots = [];
    let dayIdx = 0, used = 0;
    open.forEach(it => {
      const est = Math.max(15, +it.estMins || Math.min(45, budget));
      if (used > 0 && used + est > budget) { dayIdx++; used = 0; }
      slots.push(dayIdx);
      used += est;
    });
    const minSpan = dayIdx + 1;
    const availSpan = deadline && deadline >= startDate ? Math.max(1, diffDays(startDate, deadline) + 1) : minSpan;
    const scale = availSpan > minSpan && minSpan > 1 ? (availSpan - 1) / (minSpan - 1) : 1;
    open.forEach((it, idx) => {
      const offset = Math.round(slots[idx] * scale);
      it.due = addDays(startDate, offset);
    });
    return Math.max(minSpan, availSpan);
  }

  function parseSyllabusLines(text, defaultEst) {
    const estDefault = Math.max(15, +defaultEst || 45);
    return String(text || '')
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean)
      .map((line, i) => {
        let clean = line.replace(/^(?:[-*•]+|\d+[.)]|\[[ xX]?\])\s*/, '').trim();
        let est = estDefault;
        const m = clean.match(/(?:\(|\[|—|-)\s*(\d{2,3})\s*(?:m|min|mins|minutes)\s*(?:\)|\])?$/i);
        if (m) {
          est = Math.max(15, Math.min(240, +m[1]));
          clean = clean.slice(0, m.index).trim();
        }
        return { id: 'it' + (i + 1) + '-' + Math.random().toString(36).slice(2, 5), t: clean.slice(0, 140), estMins: est, due: '', done: false, doneAt: null };
      })
      .filter(it => it.t.length > 0);
  }

  function ensureSeedTracks(S, today) {
    ensureContainers(S);
    today = today || '2026-12-23';
    if (S.settings.tracksSeeded && S.settings.tracksSeeded.v) return S.tracks;
    if (Object.keys(S.tracks).length > 0) {
      S.settings.tracksSeeded = { v: true, ts: Date.now() };
      return S.tracks;
    }
    const now = Date.now();
    const cs229Items = parseSyllabusLines([
      'Lec 1–2: Supervised learning & linear regression (45m)',
      'Lec 3–4: Weighted least squares, logistic regression & GLMs (45m)',
      'Problem Set 1: Linear models & GDA implementation (60m)',
      'Lec 5–6: Generative learning algorithms & Naive Bayes (45m)',
      'Lec 7–8: Kernel methods & Support Vector Machines (45m)',
      'Problem Set 2: Kernels, SVM & spam classifier (60m)',
      'Lec 9–10: Bias-variance tradeoff, regularization & model selection (45m)',
      'Lec 11–12: Neural networks & backpropagation (50m)',
      'Problem Set 3: Deep learning & k-means clustering (60m)',
      'Lec 13–15: EM algorithm, PCA & Independent Component Analysis (50m)',
      'Lec 16–18: Reinforcement learning & Markov Decision Processes (50m)',
      'Problem Set 4: EM, PCA & RL control (60m)'
    ].join('\n'), 45);
    const d229 = addDays(today, 28);
    distributeDates(cs229Items, today, 90, d229);

    const cs224nItems = parseSyllabusLines([
      'Lec 1–2: Word vectors, Word2Vec & GloVe (45m)',
      'Assignment 1: Exploring word vectors in PyTorch (60m)',
      'Lec 3–4: Backprop, neural networks & dependency parsing (45m)',
      'Assignment 2: Neural transition-based dependency parser (60m)',
      'Lec 5–6: Recurrent networks, vanishing gradients, LSTMs & GRUs (45m)',
      'Lec 7–8: Machine translation, seq2seq & attention mechanisms (45m)',
      'Assignment 3: Neural machine translation with attention (60m)',
      'Lec 9–10: Self-attention, Transformers & pretraining (50m)',
      'Assignment 4: Pretraining & finetuning Transformer models (60m)',
      'Lec 11–13: Instruction tuning, alignment & RLHF (45m)',
      'Lec 14–16: Retrieval-augmented generation, tool-use agents & evals (45m)',
      'Final synthesis: LLM evaluation rubric & error analysis note (60m)'
    ].join('\n'), 45);
    const d224 = addDays(today, 35);
    distributeDates(cs224nItems, today, 60, d224);

    S.tracks['tr-cs229'] = {
      id: 'tr-cs229',
      title: 'Stanford CS229 Machine Learning',
      status: 'active',
      dailyMins: 90,
      deadline: d229,
      items: cs229Items,
      ts: now
    };
    S.tracks['tr-cs224n'] = {
      id: 'tr-cs224n',
      title: 'Stanford CS224N NLP with Deep Learning',
      status: 'active',
      dailyMins: 60,
      deadline: d224,
      items: cs224nItems,
      ts: now + 1
    };
    S.settings.tracksSeeded = { v: true, ts: now };
    return S.tracks;
  }

  function allTracks(S) {
    ensureContainers(S);
    return Object.values(S.tracks).filter(t => t && !t.del).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  }

  function activeTracks(S) {
    return allTracks(S).filter(t => (t.status || 'active') === 'active');
  }

  function findTrack(S, queryOrId) {
    if (!queryOrId) return null;
    ensureContainers(S);
    if (S.tracks[queryOrId] && !S.tracks[queryOrId].del) return S.tracks[queryOrId];
    const q = String(queryOrId).toLowerCase().trim();
    const list = allTracks(S);
    return list.find(t => t.id.toLowerCase() === q) ||
      list.find(t => t.title.toLowerCase().includes(q)) ||
      list.find(t => q.split(/\s+/).every(w => t.title.toLowerCase().includes(w))) ||
      null;
  }

  function createTrack(S, opts, today) {
    ensureContainers(S);
    today = today || '2026-12-23';
    const title = String((opts && opts.title) || '').trim();
    if (!title) return { ok: false, error: 'Track title is required.' };
    const dailyMins = Math.max(15, Math.min(360, +(opts && (opts.dailyMins || opts.daily_mins)) || 60));
    let items = [];
    if (Array.isArray(opts.items) && opts.items.length) {
      items = parseSyllabusLines(opts.items.map(x => typeof x === 'string' ? x : x.t).join('\n'), Math.min(45, dailyMins));
    } else if (opts.syllabusText || opts.syllabus) {
      items = parseSyllabusLines(opts.syllabusText || opts.syllabus, Math.min(45, dailyMins));
    }
    if (!items.length) {
      // Create sensible milestone items if user only gave a count or general topic
      const count = Math.max(3, Math.min(30, +(opts && opts.num_items) || 5));
      for (let i = 1; i <= count; i++) {
        items.push({ id: 'it' + i + '-' + Math.random().toString(36).slice(2, 5), t: `${title} · Part ${i}`, estMins: Math.min(45, dailyMins), due: '', done: false, doneAt: null });
      }
    }
    let deadline = (opts && opts.deadline && /^\d{4}-\d{2}-\d{2}$/.test(opts.deadline)) ? opts.deadline : '';
    if (deadline && deadline < today) {
      return { ok: false, error: `Target deadline (${deadline}) is in the past (today is ${today}). Please pick a future date.` };
    }
    const span = distributeDates(items, today, dailyMins, deadline || null);
    if (!deadline) deadline = items[items.length - 1].due || addDays(today, span);
    const id = uid('tr');
    const rec = { id, title: title.slice(0, 100), status: 'active', dailyMins, deadline, items, ts: Date.now() };
    S.tracks[id] = rec;
    return { ok: true, track: rec, summary: `Created track "${rec.title}" with ${items.length} items (${dailyMins} min/day, target ${rec.deadline}).` };
  }

  // Reserve shared time once. Exclude fixed commitments even in overlapping custom schedules.
  function windows(S,C,date,now) {
    const calendar=new Uint8Array(1440)
    const blocks=C.blocksOf(S.settings,date)
    for(const block of blocks){
      const a=toMin(block.s), b=toMin(block.e)
      const finished=block.items?.length && block.items.every(id=>S.days?.[date]?.items?.[id]?.v)
      const value=block.k==='prep'&&!finished?1:block.k==='free'?0:2
      const mark=(start,end)=>{for(let i=Math.max(now,start);i<Math.min(end,1440);i++)calendar[i]=Math.max(calendar[i],value)}
      if(a>b){mark(a,1440);mark(0,b)}else mark(a,b)
    }
    const result=[]
    for(let i=now;i<1440;){
      if(calendar[i]!==1){i++;continue}
      const start=i
      while(calendar[i]===1)i++
      if(i-start>=5)result.push({start,end:i})
    }
    return result
  }

  function setCapacity(S,date,minutes){
    ensureContainers(S)
    S.settings.studyLimits ||= {}
    const baseline=activeTracks(S).flatMap(tr=>tr.items||[]).reduce((n,i)=>n+(i.doneAt===date&&i.done?Math.max(0,(i.estMins||45)-(i.progress||0)):0)+(i.parts?.[date]||0),0)
    S.settings.studyLimits[date]={minutes,baseline,ts:Date.now()}
  }

  function planWeek(S,C,today,now=0,horizon=7) {
    ensureSeedTracks(S,today)
    const tracks=activeTracks(S).map(tr=>{
      const items=tr.items||[]
      return {tr,open:items.filter(i=>!i.done).map(item=>({item,left:Math.max(0,(+item.estMins||45)-(+item.progress||0))})),
        already:items.reduce((n,i)=>n+(i.doneAt===today&&i.done?Math.max(0,(i.estMins||45)-(i.progress||0)):0)+(i.parts?.[today]||0),0)}
    })
    const all=tracks.flatMap(t=>t.open)
    const overdueCount=all.filter(o=>o.item.due&&o.item.due<today).length
    const days=[],risks=[],finish=new Map()
    for(let offset=0;offset<horizon;offset++){
      const date=addDays(today,offset),slots=windows(S,C,date,offset?0:now)
      const available=slots.reduce((n,s)=>n+s.end-s.start,0)
      const limit=S.settings.studyLimits?.[date]?.minutes
      const doneSinceLimit=tracks.reduce((sum,t)=>sum+t.already,0)-(S.settings.studyLimits?.[date]?.baseline||0)
      const cap=Math.min(available,limit==null?available:Math.max(0,limit-Math.max(0,doneSinceLimit)))
      let left=cap
      const queue=[]
      for(const t of tracks)t.budget=Math.max(0,(t.tr.dailyMins||60)-(offset?0:t.already))
      for(const slot of slots){
        let start=slot.start
        while(start<slot.end && left>0){
          const candidates=tracks.filter(t=>t.open.length&&t.budget>0)
          // Deadlines take precedence, then user priority, overdue dates and stable IDs.
          const key=t=>[t.tr.deadline||'9999',t.tr.priority==='high'?0:1,t.open[0].item.due||date,t.tr.id].join('|')
          candidates.sort((a,b)=>key(a).localeCompare(key(b)))
          const t=candidates.find(x=>Math.min(slot.end-start,left,x.budget)>=Math.min(5,x.open[0].left))
          if(!t)break
          const {tr}=t,part=t.open[0],it=part.item
          const minutes=Math.min(slot.end-start,left,t.budget,part.left)
          part.left-=minutes
          queue.push({trackId:tr.id,itemId:it.id,title:it.t,trackTitle:tr.title,
            shortTrack:tr.title.replace(/^Stanford\s+/i,'').split(/\s+/).slice(0,2).join(' '),
            start:hm(start),end:hm(start+minutes),estMins:minutes,partial:part.left>0,
            due:it.due||date,overdue:!!it.due&&it.due<date})
          left-=minutes;t.budget-=minutes;start+=minutes
          if(!part.left){finish.set(it,date);t.open.shift()}
        }
      }
      days.push({date,cap,available,queue,used:cap-left})
      for(const t of tracks){
        if(t.tr.deadline && (t.tr.deadline===date||(!offset&&t.tr.deadline<date)) && t.open.length)
          risks.push({title:t.tr.title,deadline:t.tr.deadline,minutes:t.open.reduce((n,o)=>n+o.left,0)})
      }
    }
    return {days,finish,queue:days[0].queue,risks,activeCount:tracks.length,overdueCount,openCount:all.length}
  }

  function rebalanceTrack(S, trackIdOrMatch, today, now=0,C=typeof VK_CONTENT!=='undefined'?VK_CONTENT:require('./content.js')) {
    const plan=planWeek(S,C,today,now)
    const targets=trackIdOrMatch&&trackIdOrMatch!=='all'?[findTrack(S,trackIdOrMatch)].filter(Boolean):activeTracks(S)
    if(!targets.length)return {ok:false,error:'No matching track.'}
    let itemsMoved=0,overdueCleared=0
    for(const tr of targets){
      for(const it of tr.items){
        const due=plan.finish.get(it)
        if(!due||it.done||it.due===due)continue
        if(it.due&&it.due<today)overdueCleared++
        it.due=due;itemsMoved++;tr.ts=Date.now()
      }
    }
    return {ok:true,itemsMoved,overdueCleared,tracksRebalanced:targets.length,
      summary:itemsMoved+' item dates updated for the next seven days. Targets unchanged.'+(plan.risks.length?' Check the deadline warnings.':'')}
  }

  function completeTrackItem(S, queryOrId, today) {
    ensureContainers(S);
    today = today || '2026-12-23';
    const q = String(queryOrId || '').trim().toLowerCase();
    if (!q) return { ok: false, error: 'Specify which item to mark complete.' };
    for (const tr of allTracks(S)) {
      for (const it of (tr.items || [])) {
        const key = (tr.id + ':' + it.id).toLowerCase();
        if (key === q || it.id.toLowerCase() === q || it.t.toLowerCase().includes(q) || (tr.title + ' ' + it.t).toLowerCase().includes(q)) {
          const already = !!it.done;
          it.done = true;
          if(!already)it.doneAt = today;
          tr.ts = Date.now();
          return { ok: true, already, track: tr.title, item: it.t, summary: already ? `"${it.t}" (${tr.title}) was already marked done.` : `Marked "${it.t}" (${tr.title}) done.` };
        }
      }
    }
    return { ok: false, error: `Could not find a track item matching "${queryOrId}".` };
  }

  function todayStudyQueue(S,today,now=0,C=typeof VK_CONTENT!=='undefined'?VK_CONTENT:require('./content.js')){
    return planWeek(S,C,today,now)
  }

  // ---------- Natural-language IST Date & Time Parser (English + Hinglish) ----------
  const WDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  function parseWhenIST(raw, today, nowMins) {
    today = today || '2026-12-23';
    nowMins = nowMins != null ? nowMins : 540;
    const s = String(raw || '').trim();
    const low = s.toLowerCase();
    let date = null;

    const iso = low.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    if (iso) date = iso[1];
    else if (/\b(day after tomorrow|parso|parson)\b/.test(low)) date = addDays(today, 2);
    else if (/\b(tomorrow|tmrw|kal)\b/.test(low)) date = addDays(today, 1);
    else if (/\b(today|tonight|aaj)\b/.test(low)) date = today;
    else {
      const curWd = new Date(today + 'T00:00:00Z').getUTCDay();
      for (let i = 0; i < 7; i++) {
        const full = WDAYS[i], sh = full.slice(0, 3);
        if (new RegExp('\\b(next\\s+)?(' + full + '|' + sh + ')\\b', 'i').test(low)) {
          let diff = (i - curWd + 7) % 7;
          if (diff === 0 || /\bnext\s+/.test(low)) diff = diff === 0 ? 7 : diff;
          date = addDays(today, diff);
          break;
        }
      }
    }

    let time = null, ambiguousTime = false;
    const inMin = low.match(/\bin\s+(\d{1,3})\s*(min|mins|minute|minutes|hr|hrs|hour|hours)\b/);
    if (inMin) {
      const mult = /^h/.test(inMin[2]) ? 60 : 1;
      const tot = nowMins + (+inMin[1]) * mult;
      date = date || addDays(today, Math.floor(tot / 1440));
      time = hm(tot % 1440);
    } else {
      // Check Hinglish / English explicit time: "5 pm", "5:30pm", "17:00", "subah 8 baje", "shaam 6 baje", "raat 9 baje", "at 7"
      const periodHint = /\b(subah|morning)\b/.test(low) ? 'am' : /\b(shaam|evening|raat|night|tonight|afternoon|dopahar)\b/.test(low) ? 'pm' : null;
      const tm12 = low.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/);
      const tm24 = low.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
      const tmBaje = low.match(/\b(\d{1,2})(?::(\d{2}))?\s*baje\b/);
      const tmAt = low.match(/\b(?:at|by|around)\s+(\d{1,2})(?::(\d{2}))?\b/);

      if (tm12) {
        let h = +tm12[1], m = +(tm12[2] || 0), ap = tm12[3][0];
        if (ap === 'p' && h < 12) h += 12;
        if (ap === 'a' && h === 12) h = 0;
        time = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
      } else if (tm24 && (+tm24[1] >= 13 || tm24[1].startsWith('0'))) {
        time = String(+tm24[1]).padStart(2, '0') + ':' + tm24[2];
      } else if (tmBaje || tmAt || tm24) {
        const m0 = tmBaje || tmAt || tm24;
        let h = +m0[1], mn = +(m0[2] || 0);
        if (periodHint === 'pm' && h < 12) h += 12;
        else if (periodHint === 'am' && h === 12) h = 0;
        else if (!periodHint && h >= 1 && h <= 12) {
          ambiguousTime = true;
          if (h <= 7) h += 12; // tentative default PM for 1-7, caller can ask clarification
        }
        time = String(h).padStart(2, '0') + ':' + String(mn).padStart(2, '0');
      } else if (periodHint === 'am') {
        time = '08:00';
      } else if (periodHint === 'pm') {
        time = /\b(raat|night|tonight)\b/.test(low) ? '21:00' : '18:00';
      }
    }

    if (!date && time) {
      date = toMin(time) > nowMins ? today : addDays(today, 1);
    }
    return { date: date || today, hasExplicitDate: !!date, time: time || '09:00', hasExplicitTime: !!time, ambiguousTime };
  }

  function cleanReminderText(raw) {
    let t = String(raw || '').trim();
    t = t.replace(/^(?:please\s+)?(?:remind\s+me\s+(?:to\s+)?|set\s+a?\s*reminder\s+(?:for\s+|to\s+)?|yaad\s+dilana\s+(?:ki\s+)?)/i, '');
    t = t.replace(/\b(?:on\s+)?(?:tomorrow|tmrw|today|tonight|day after tomorrow|aaj|kal|parso|next\s+(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|(?:mon|tue|wed|thu|fri|sat|sun)(?:day)?)\b/ig, ' ');
    t = t.replace(/\b(?:at|by|around)?\s*(?:subah|shaam|raat|dopahar)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|baje)\b/ig, ' ');
    t = t.replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ');
    t = t.replace(/^\s*(?:to|ki|for|that)\s+/i, '').replace(/\s+/g, ' ').trim();
    return t || String(raw || '').trim();
  }

  function addReminder(S, opts, today, nowMins) {
    ensureContainers(S);
    today = today || '2026-12-23';
    nowMins = nowMins != null ? nowMins : 540;
    let text = String((opts && opts.text) || '').trim();
    let dueDate = opts && (opts.dueDate || opts.due_date);
    let dueTime = opts && (opts.dueTime || opts.due_time);
    if ((!dueDate || !dueTime) && (opts && (opts.rawInput || opts.when || text))) {
      const parsed = parseWhenIST((opts.when || '') + ' ' + (opts.rawInput || text), today, nowMins);
      dueDate = dueDate || parsed.date;
      dueTime = dueTime || parsed.time;
      if (opts.rawInput && !opts.text) text = cleanReminderText(opts.rawInput);
    }
    if (!text) return { ok: false, error: 'Reminder text is required.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate || '')) dueDate = today;
    if (!/^\d{2}:\d{2}$/.test(dueTime || '')) {
      const p = parseWhenIST(String(dueTime || '09:00'), today, nowMins);
      dueTime = p.time;
    }
    const id = uid('rem');
    const rec = { id, text: text.slice(0, 180), dueDate, dueTime, done: false, notified: 0, tgSent: 0, pushed: 0, ts: Date.now() };
    S.reminders[id] = rec;
    return { ok: true, reminder: rec, summary: `Reminder set for ${rec.dueDate} at ${rec.dueTime} IST: "${rec.text}".` };
  }

  function listReminders(S, today, nowMins, includeDone) {
    ensureContainers(S);
    return Object.values(S.reminders)
      .filter(r => r && !r.del && (includeDone || !r.done))
      .map(r => Object.assign({}, r, {
        isDue: !r.done && (r.dueDate < today || (r.dueDate === today && toMin(r.dueTime || '09:00') <= (nowMins != null ? nowMins : 1440)))
      }))
      .sort((a, b) => (a.dueDate + ' ' + a.dueTime).localeCompare(b.dueDate + ' ' + b.dueTime));
  }

  function completeReminder(S, idOrMatch) {
    ensureContainers(S);
    const q = String(idOrMatch || '').trim().toLowerCase();
    if (S.reminders[idOrMatch] && !S.reminders[idOrMatch].del) {
      S.reminders[idOrMatch].done = true;
      S.reminders[idOrMatch].ts = Date.now();
      return { ok: true, reminder: S.reminders[idOrMatch] };
    }
    const hit = Object.values(S.reminders).find(r => r && !r.del && !r.done && (r.id.toLowerCase() === q || r.text.toLowerCase().includes(q)));
    if (!hit) return { ok: false, error: `No active reminder matching "${idOrMatch}".` };
    hit.done = true;
    hit.ts = Date.now();
    return { ok: true, reminder: hit };
  }

  // ---------- Persistent Personal Memory ----------
  function rememberFact(S, factText, category) {
    ensureContainers(S);
    const text = String(factText || '').trim().slice(0, 220);
    if (!text) return { ok: false, error: 'Fact text is empty.' };
    const existing = Object.values(S.memory).find(m => m && !m.del && m.text.toLowerCase() === text.toLowerCase());
    if (existing) {
      existing.cat = category || existing.cat || 'preference';
      existing.ts = Date.now();
      return { ok: true, memory: existing, summary: `Updated memory: "${existing.text}".` };
    }
    const id = uid('mem');
    const rec = { id, text, cat: category || 'preference', ts: Date.now() };
    S.memory[id] = rec;
    return { ok: true, memory: rec, summary: `Saved to memory: "${rec.text}".` };
  }

  function listMemory(S) {
    ensureContainers(S);
    return Object.values(S.memory).filter(m => m && !m.del).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  }

  function forgetFact(S, idOrMatch) {
    ensureContainers(S);
    const q = String(idOrMatch || '').toLowerCase();
    const hit = S.memory[idOrMatch] || Object.values(S.memory).find(m => m && !m.del && (m.id.toLowerCase() === q || m.text.toLowerCase().includes(q)));
    if (!hit) return { ok: false, error: 'Memory item not found.' };
    hit.del = true;
    hit.ts = Date.now();
    return { ok: true, summary: `Removed memory: "${hit.text}".` };
  }

  // ---------- Schedule Block Update Helper (checks conflicts with blocks & memory) ----------
  function updateTodayBlock(S, C, opts, today) {
    ensureContainers(S);
    today = today || '2026-12-23';
    const match = String((opts && (opts.block_match || opts.blockMatch)) || 'study').trim().toLowerCase();
    const rawStart = opts && (opts.new_start || opts.newStart);
    const rawEnd = opts && (opts.new_end || opts.newEnd);
    const newTitle = opts && (opts.new_title || opts.newTitle);
    const force = !!(opts && opts.force);

    const pStart = rawStart ? (/^\d{2}:\d{2}$/.test(rawStart) ? rawStart : parseWhenIST(rawStart, today, 540).time) : null;
    if (!pStart) return { ok: false, error: 'new_start time (HH:MM) is required.' };

    const base = C.blocksOf(S.settings, today).map(b => JSON.parse(JSON.stringify(b)));
    let idx = base.findIndex(b => b.t.toLowerCase().includes(match) || (b.k && b.k.toLowerCase() === match));
    if (idx < 0 && /study|deep|prep/.test(match)) idx = base.findIndex(b => b.k === 'prep');
    const sMin = toMin(pStart);
    const oldDur = idx >= 0 ? Math.max(30, (toMin(base[idx].e) - toMin(base[idx].s) + 1440) % 1440) : 60;
    const pEnd = rawEnd ? (/^\d{2}:\d{2}$/.test(rawEnd) ? rawEnd : parseWhenIST(rawEnd, today, sMin).time) : hm(sMin + Math.min(oldDur, 120));
    const eMin = toMin(pEnd);

    // Check memory constraints (e.g. lab 2-5 PM / 14:00-17:00) & fixed lab/class blocks unless forced
    if (!force) {
      const conflicts = [];
      base.forEach((b, i) => {
        if (i === idx || b.k === 'sleep' || b.k === 'free' || b.k === 'break') return;
        const bs = toMin(b.s), be = toMin(b.e);
        if (be > bs && Math.max(sMin, bs) < Math.min(eMin, be) && (b.k === 'lab' || b.k === 'class')) {
          conflicts.push(`${b.s}–${b.e} ${b.t}`);
        }
      });
      listMemory(S).forEach(m => {
        const mt = m.text;
        if (/\b(lab|class|meeting|busy|unavailable)\b/i.test(mt)) {
          const rng = mt.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
          if (rng) {
            let h1 = +rng[1], m1 = +(rng[2] || 0), ap1 = (rng[3] || rng[6] || '').toLowerCase();
            let h2 = +rng[4], m2 = +(rng[5] || 0), ap2 = (rng[6] || '').toLowerCase();
            if (ap1 === 'pm' && h1 < 12) h1 += 12; else if (!ap1 && h1 >= 1 && h1 <= 6) h1 += 12;
            if (ap2 === 'pm' && h2 < 12) h2 += 12; else if (!ap2 && h2 <= h1 && h2 < 12) h2 += 12;
            const ms = h1 * 60 + m1, me = h2 * 60 + m2;
            if (Math.max(sMin, ms) < Math.min(eMin, me)) conflicts.push(`Memory constraint: "${mt}" (${hm(ms)}–${hm(me)})`);
          }
        }
      });
      if (conflicts.length) {
        return {
          ok: false,
          conflict: true,
          conflicts,
          error: `Time ${pStart}–${pEnd} conflicts with ${conflicts.join('; ')}. Ask user to confirm or pick another slot.`
        };
      }
    }

    let updatedBlock;
    if (idx >= 0) {
      base[idx].s = pStart;
      base[idx].e = pEnd;
      if (newTitle) base[idx].t = String(newTitle).slice(0, 60);
      if (base[idx].nudge) base[idx].nudge = 'Time for: ' + base[idx].t;
      updatedBlock = base[idx];
    } else {
      updatedBlock = { s: pStart, e: pEnd, t: String(newTitle || opts.block_match || 'Study block').slice(0, 60), k: 'prep', items: [], nudge: 'Time for: ' + (newTitle || 'Study block') };
      base.push(updatedBlock);
    }
    const wake = C.wakeOf(base);
    base.sort((a, b) => ((toMin(a.s) - wake + 1440) % 1440) - ((toMin(b.s) - wake + 1440) % 1440));
    S.settings.dayBlocks = S.settings.dayBlocks || {};
    S.settings.dayBlocks[today] = { list: base, ts: Date.now() };
    return {
      ok: true,
      block: updatedBlock,
      summary: `Updated today's (${today}) schedule: "${updatedBlock.t}" is now ${updatedBlock.s}–${updatedBlock.e}.`
    };
  }

  function listOutreachQueue(S, statusFilter) {
    ensureContainers(S);
    const items = Object.values(S.outreachQueue).filter(d => d && !d.del && (!statusFilter || d.status === statusFilter));
    items.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return items;
  }

  const api = {
    addDays, diffDays, toMin, hm, uid, ensureContainers,
    ensureSeedTracks, allTracks, activeTracks, findTrack,
    createTrack, planWeek, setCapacity, rebalanceTrack, completeTrackItem, todayStudyQueue, parseSyllabusLines, distributeDates,
    parseWhenIST, cleanReminderText, addReminder, listReminders, completeReminder,
    rememberFact, listMemory, forgetFact,
    updateTodayBlock, listOutreachQueue
  };

  // ================= Browser UI Extension (window.VK_EXT) =================
  if (typeof window !== 'undefined') {
    const X = window.VK_EXT = window.VK_EXT || { views: {}, binds: {}, acts: {}, tabs: [], boot: [] };
    X.boot = X.boot || [];
    X.moreCards = X.moreCards || [];
    X.after = X.after || [];
    X.tabs.push('tracks');
    let K = null;

    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function renderPlan(plan,S,date){
      const day=plan.days[0],limit=S.settings.studyLimits?.[date]?.minutes
      let html='<p class="small"><b>'+day.used+' min planned</b> · '+day.available+' min of study time left in your schedule'+(limit!=null?' · capped at '+limit+' min':'')+'</p>'
      html+='<div class="row xs"><input type="number" id="vkCapacity" aria-label="Minutes left for study" min="0" max="1440" placeholder="Minutes left today" value="'+(limit??'')+'"><button data-act="vk-cap" class="btn sm">Adjust today</button><button data-act="vk-reset" class="btn sm ghost">Reset</button></div>'
      for(const r of plan.risks)html+='<p class="small late">'+esc(r.title)+' · '+r.minutes+' min won’t fit by '+esc(r.deadline)+'. Change the daily allowance or target in Tracks.</p>'
      if(!day.queue.length)return html+'<p class="small">'+(!plan.openCount?'All active items are complete.':'No more work fits today. Check the week below or change your study blocks.')+'</p>'
      const shown=new Set()
      for(const item of day.queue){
        const id=esc(item.trackId+':'+item.itemId)
        const later=shown.has(id)
        shown.add(id)
        html+='<div class="item"><span><small>'+item.start+'–'+item.end+' · '+esc(item.shortTrack)+'</small><b>'+esc(item.title)+'</b><small>'+item.estMins+' min'+(item.partial?' · partial session':'')+(item.overdue?' · carried over':'')+'</small></span>'+
          (later?'Continue':item.partial?'<button class="btn sm ghost" data-act="vk-part" data-key="'+id+'" data-duration="'+item.estMins+'">Log '+item.estMins+' min</button>':'<label><input aria-label="Mark complete" type="checkbox" data-tritem="'+id+'"> Done</label>')+'</div>'
      }
      return html
    }
    X.todayCard = function () {
      if (!K) return '';
      const S = K.S(), n = K.nowIST(), ds = n.date;
      ensureSeedTracks(S, ds);
      const q = todayStudyQueue(S, ds,n.mins,K.C);
      const rems = listReminders(S, ds, n.mins, false).filter(r => r.isDue || r.dueDate === ds);
      const pendingOut = listOutreachQueue(S, 'pending_approval').length;

      let html = '';
      // Reminders card (always quick-accessible when due/today, or compact bar)
      if (rems.length) {
        html += `<div class="card tr-remcard"><div class="row-between"><span class="eyebrow">Reminders · today & due (${rems.length})</span><button class="btn sm ghost" data-act="go-tab" data-k="tracks">All reminders ›</button></div>
          <div class="list">${rems.map(r => `<label class="item ${r.isDue ? 'late' : ''}"><input type="checkbox" data-remdone="${esc(r.id)}"><span><b>${esc(r.text)}</b><small>${r.isDue ? 'due now · ' : ''}${r.dueDate === ds ? 'today' : K.fmtD(r.dueDate)} at ${esc(r.dueTime)}</small></span></label>`).join('')}</div></div>`;
      }

      // Dynamic Study Tracks card for Today's study blocks
      html += `<div class="card tr-today"><div class="row-between"><div><div class="eyebrow">Active study tracks · ${q.activeCount} active</div><h3>Today's study queue</h3></div>
        <div class="row" style="margin:0">${q.overdueCount ? `<button class="btn sm tr-rebal" data-act="tr-rebalance-all">⇄ Rebalance week</button>` : `<button class="btn sm ghost" data-act="tr-rebalance-all" title="Spread unfinished items evenly">⇄ Rebalance</button>`}<button class="btn sm ghost" data-act="go-tab" data-k="tracks">Tracks ›</button></div></div>
        ${renderPlan(q,S,ds)}
        <details class="mt"><summary>Preview the next seven days</summary>
        <p class="small">This uses your remaining study blocks. Other activities stay in place. Rebalance saves the projected completion dates for items that fit this week.</p>
        ${q.days.map(day=>'<p class="small"><b>'+esc(K.fmtD(day.date))+' · '+day.used+' of '+day.cap+' min</b><br>'+ (day.queue.map(row=>row.start+'–'+row.end+' '+esc(row.title)+(row.partial?' (part)':'')).join('<br>')||'Nothing scheduled')+'</p>').join('')}</details>
        <div class="row xs"><input id="trQuickRem" placeholder="Quick reminder, e.g. Friday 5 PM email Rohan"><button class="btn sm ghost" data-act="tr-quickrem">+ Remind</button></div>
      </div>`;
      return html;
    };

    X.moreCards.push(function () {
      if (!K) return '';
      const S = K.S(), ds = K.nowIST().date;
      ensureSeedTracks(S, ds);
      const act = activeTracks(S).length, mem = listMemory(S).length, rem = listReminders(S, ds, K.nowIST().mins, false).length;
      return `<button class="card nextcard gcont" data-act="go-tab" data-k="tracks"><span><b>Study tracks, reminders & memory</b><small>${act} active track(s) · ${rem} open reminder(s) · ${mem} saved personal fact(s)</small></span><span class="go">▶</span></button>`;
    });

    X.views.tracks = function () {
      const S = K.S(), n = K.nowIST(), ds = n.date;
      ensureSeedTracks(S, ds);
      const tracks = allTracks(S);
      const active = tracks.filter(t => (t.status || 'active') === 'active');
      const inactive = tracks.filter(t => (t.status || 'active') !== 'active');
      const rems = listReminders(S, ds, n.mins, false);
      const mems = listMemory(S);

      const renderTrack = tr => {
        const items = tr.items || [], doneN = items.filter(x => x.done).length, pct = items.length ? Math.round(100 * doneN / items.length) : 0;

        return `<div class="card tr-card"><div class="row-between"><div><span class="tag">${esc(tr.status || 'active')}</span><h3>${esc(tr.title)}</h3>
          <small class="muted">${doneN}/${items.length} done (${pct}%) · ${tr.dailyMins || 60} min/day · target ${tr.deadline ? K.fmtD(tr.deadline) + ' ' + tr.deadline.slice(0, 4) : 'flexible'}</small></div>
          <div class="row" style="margin:0">${(tr.status || 'active') === 'active' ? `<button class="btn sm" data-act="tr-rebal-one" data-id="${esc(tr.id)}">⇄ Rebalance week</button><button class="btn sm ghost" data-act="tr-status" data-id="${esc(tr.id)}" data-st="paused">Pause</button>` : `<button class="btn sm" data-act="tr-status" data-id="${esc(tr.id)}" data-st="active">Resume</button>`}
          <button class="btn sm ghost" data-act="tr-status" data-id="${esc(tr.id)}" data-st="archived">Archive</button></div></div>
          <div class="qbar"><i style="width:${pct}%"></i></div>
          <div class="scq mt"><label>Daily minutes<input type="number" min="15" max="360" step="15" data-trmins="${esc(tr.id)}" value="${tr.dailyMins || 60}" style="width:96px;font-size:14px"></label>
            <button class="btn sm ghost" data-act="vk-priority" data-id="${esc(tr.id)}">${tr.priority==='high'?'High priority':'Normal priority'}</button><label>Target deadline<input type="date" data-trdead="${esc(tr.id)}" value="${esc(tr.deadline || '')}" style="font-size:14px"></label></div>
          <details ${items.length <= 14 ? 'open' : ''}><summary>Syllabus items (${doneN}/${items.length})</summary>
            <div class="list">${items.map(it => `<label class="item ${it.done ? 'done' : ''} ${!it.done && it.due && it.due < ds ? 'late' : ''}"><input type="checkbox" data-tritem="${esc(tr.id + ':' + it.id)}" ${it.done ? 'checked' : ''}><span><b>${esc(it.t)}</b><small>${it.estMins || 45} min · ${it.done ? 'done ' + (it.doneAt ? K.fmtD(it.doneAt) : '') : 'due ' + (it.due ? K.fmtD(it.due) : 'unscheduled')}</small></span></label>`).join('')}</div>
            <div class="row xs"><input data-traddinp="${esc(tr.id)}" placeholder="Add item, e.g. Lec 19: Variational autoencoders (45m)"><button class="btn sm ghost" data-act="tr-additem" data-id="${esc(tr.id)}">+ Add</button></div>
          </details></div>`;
      };

      return `<section class="hero small"><div class="eyebrow">Dynamic goals · Stanford courses & custom syllabi</div><h1>Tracks & Commitments</h1><p>Paste any course syllabus one item per line. Today's study blocks pull from active tracks automatically, and 1-click Rebalance spreads unfinished work cleanly when a week slips.</p>
        <div class="meta"><button class="pill" data-act="tr-rebalance-all">⇄ Rebalance week across all active tracks</button></div></section>

        <h3 class="h">Active study tracks (${active.length})</h3>
        ${active.length ? active.map(renderTrack).join('') : '<div class="card"><p class="muted">No active tracks right now. Start one below or resume a paused track.</p></div>'}

        <div class="card"><h3>+ Add a new study track</h3><p class="small muted">Paste lectures, chapters, or project milestones (one per line). Add <code>(45m)</code> or <code>(60m)</code> at the end of a line to set custom item length.</p>
          <div class="form row2"><input id="ntTitle" placeholder="Track title, e.g. Stanford CS231n Computer Vision"><div class="row" style="margin:0;flex-wrap:nowrap"><input id="ntMins" type="number" min="15" max="360" value="60" placeholder="Min/day" title="Daily minutes"><input id="ntDead" type="date" value="${addDays(ds, 30)}" title="Target deadline"></div></div>
          <textarea id="ntLines" rows="6" class="mt" placeholder="Lec 1: Image classification & kNN (45m)&#10;Lec 2: Linear classifiers & SVM loss (45m)&#10;Lec 3: Regularization & optimization (45m)&#10;Assignment 1: Two-layer neural net (90m)"></textarea>
          <div class="row"><button class="btn" data-act="tr-create">Create track & schedule</button></div></div>

        ${inactive.length ? `<details><summary>Paused & archived tracks (${inactive.length})</summary><div>${inactive.map(renderTrack).join('')}</div></details>` : ''}

        <h3 class="h">Reminders & commitments (${rems.length})</h3>
        <div class="card"><p class="small muted">Type naturally in IST (e.g. <i>"Remind me Friday 5 PM to email Rohan"</i>) or pick an exact date and time. Due reminders trigger on Today, browser notifications, and Telegram.</p>
          <div class="row xs"><input id="remText" placeholder="Remind me Friday 5 PM to email Rohan"><button class="btn sm" data-act="rem-add-nl">Add</button></div>
          <div class="form row3 mt"><input id="remDate" type="date" value="${ds}"><input id="remTime" type="time" value="17:00"><button class="btn sm ghost" data-act="rem-add-exact">Set exact date/time</button></div>
          <div class="list mt">${rems.length ? rems.map(r => `<div class="item ${r.isDue ? 'late' : ''}"><input type="checkbox" data-remdone="${esc(r.id)}"><span style="flex:1"><b>${esc(r.text)}</b><small>${r.isDue ? 'due now · ' : ''}${r.dueDate} at ${r.dueTime} IST</small></span><button class="btn sm ghost" data-act="rem-snooze" data-id="${esc(r.id)}">+1h</button><button class="btn sm ghost" data-act="rem-del" data-id="${esc(r.id)}">✕</button></div>`).join('') : '<p class="muted small">No open reminders.</p>'}</div>
        </div>

        <h3 class="h">Personal memory (${mems.length})</h3>
        <div class="card"><p class="small muted">Persistent facts about your routine, constraints, and preferences. Vikram Copilot and the Telegram assistant check these before suggesting or shifting blocks.</p>
          <div class="list">${mems.length ? mems.map(m => `<div class="snrow"><span>${esc(m.text)} <small class="muted">(${esc(m.cat || 'fact')})</small></span><button class="btn sm ghost" data-act="mem-del" data-id="${esc(m.id)}">✕</button></div>`).join('') : '<p class="muted small">No saved facts yet. Add constraints like "Prefers studying 6–8 AM" or "Biotech lab Tue/Thu 2–5 PM".</p>'}</div>
          <div class="row xs"><input id="memInp" placeholder="e.g. Prefers deep math 6–8 AM, Biotech lab 2–5 PM weekdays"><button class="btn sm" data-act="mem-add">Remember</button></div>
        </div>`;
    };

    function wireCheckboxes() {
      if (!K) return;
      const S = K.S(), ds = K.nowIST().date;
      document.querySelectorAll('[data-tritem]').forEach(cb => {
        cb.onchange = () => {
          const [tid, iid] = cb.dataset.tritem.split(':');
          const tr = S.tracks && S.tracks[tid];
          const it = tr && (tr.items || []).find(x => x.id === iid);
          if (it) { it.done = cb.checked; it.doneAt = cb.checked ? ds : null; tr.ts = K.ts(); K.save(); if (cb.checked) K.burst(cb); K.render(); }
        };
      });
      document.querySelectorAll('[data-remdone]').forEach(cb => {
        cb.onchange = () => {
          const r = S.reminders && S.reminders[cb.dataset.remdone];
          if (r) { r.done = cb.checked; r.ts = K.ts(); K.save(); if (cb.checked) K.burst(cb); K.render(); }
        };
      });
    }

    X.binds.tracks = function () {
      wireCheckboxes();
      const S = K.S(), ds = K.nowIST().date;
      document.querySelectorAll('[data-trmins]').forEach(inp => {
        inp.onchange = () => {
          const tr = S.tracks[inp.dataset.trmins];
          if (tr) { tr.dailyMins = Math.max(15, Math.min(360, +inp.value || 60)); tr.ts = K.ts(); K.save(); K.toast('Daily minutes updated'); }
        };
      });
      document.querySelectorAll('[data-trdead]').forEach(inp => {
        inp.onchange = () => {
          const tr = S.tracks[inp.dataset.trdead];
          if (tr && inp.value >= ds) { tr.deadline = inp.value; tr.ts = K.ts(); K.save(); K.toast('Target deadline updated'); }
        };
      });
    };

    X.after.push(tab => {
      if (tab === 'today') wireCheckboxes();
      if (tab === 'prep') {
        // Inject a clean banner at top of Prep pointing to Dynamic Study Tracks
        const hero = document.querySelector('#view .hero');
        if (hero && !document.getElementById('prepTracksLink')) {
          const S = K.S(), ds = K.nowIST().date;
          ensureSeedTracks(S, ds);
          const act = activeTracks(S);
          hero.insertAdjacentHTML('afterend', `<button id="prepTracksLink" class="card nextcard gcont" data-act="go-tab" data-k="tracks"><span><b>Active Study Tracks (${act.length}): ${esc(act.map(t => t.title).join(' · ') || 'Add a course')}</b><small>Manage Stanford courses, paste syllabi, or 1-click Rebalance Week</small></span><span class="go">▶</span></button>`);
        }
      }
    });

    Object.assign(X.acts, {
      'vk-cap'(){
        const input=document.getElementById('vkCapacity')
        if(!input.value||!input.checkValidity())return K.toast('Enter 0 to 1440 minutes.')
        setCapacity(K.S(),K.nowIST().date,Number(input.value));K.save();K.render()
      },
      'vk-reset'(){setCapacity(K.S(),K.nowIST().date,null);K.save();K.render()},
      'vk-part'(a){
        const [tid,id]=a.dataset.key.split(':'),tr=K.S().tracks[tid],it=tr.items.find(o=>o.id===id)
        if(!it||it.done)return
        const minutes=Number(a.dataset.duration),date=K.nowIST().date
        if(minutes<1||minutes+(it.progress||0)>=(it.estMins||45))return
        it.progress=(it.progress||0)+minutes
        it.parts ||= {};it.parts[date]=(it.parts[date]||0)+minutes
        tr.ts=K.ts();K.save();K.render();K.toast('Progress recorded. Timer totals stay separate.')
      },
      'vk-priority'(a){
        const tr=K.S().tracks[a.dataset.id];tr.priority=tr.priority==='high'?'normal':'high'
        tr.ts=K.ts();K.save();K.render()
      },
      'tr-rebalance-all'() {
        const res = rebalanceTrack(K.S(), 'all', K.nowIST().date,K.nowIST().mins,K.C);
        if (!res.ok) return K.toast(res.error);
        K.save(); K.toast(res.summary); K.render();
      },
      'tr-rebal-one'(a) {
        const res = rebalanceTrack(K.S(), a.dataset.id, K.nowIST().date,K.nowIST().mins,K.C);
        if (!res.ok) return K.toast(res.error);
        K.save(); K.toast(res.summary); K.render();
      },
      'tr-status'(a) {
        const tr = K.S().tracks[a.dataset.id];
        if (!tr) return;
        tr.status = a.dataset.st; tr.ts = K.ts();
        K.save(); K.toast(`Track ${tr.status}`); K.render();
      },
      'tr-additem'(a) {
        const tr = K.S().tracks[a.dataset.id];
        const inp = document.querySelector(`[data-traddinp="${a.dataset.id}"]`);
        if (!tr || !inp || !inp.value.trim()) return;
        const parsed = parseSyllabusLines(inp.value.trim(), 45);
        if (!parsed.length) return;
        const lastDue = (tr.items || []).filter(x => !x.done).map(x => x.due).sort().pop() || K.nowIST().date;
        parsed[0].due = lastDue;
        tr.items.push(parsed[0]);
        tr.ts = K.ts();
        K.save(); K.render();
      },
      'tr-create'() {
        const title = (document.getElementById('ntTitle').value || '').trim();
        const dailyMins = +document.getElementById('ntMins').value || 60;
        const deadline = document.getElementById('ntDead').value;
        const syllabusText = document.getElementById('ntLines').value;
        if (!title) return K.toast('Give the study track a title.');
        const res = createTrack(K.S(), { title, dailyMins, deadline, syllabusText }, K.nowIST().date);
        if (!res.ok) return K.toast(res.error);
        K.save(); K.toast(res.summary); K.render();
      },
      'tr-quickrem'() {
        const inp = document.getElementById('trQuickRem');
        if (!inp || !inp.value.trim()) return;
        const n = K.nowIST(), res = addReminder(K.S(), { rawInput: inp.value.trim() }, n.date, n.mins);
        if (!res.ok) return K.toast(res.error);
        K.save(); K.toast(res.summary); K.render();
      },
      'rem-add-nl'() {
        const inp = document.getElementById('remText');
        if (!inp || !inp.value.trim()) return K.toast('Type a reminder first.');
        const n = K.nowIST(), res = addReminder(K.S(), { rawInput: inp.value.trim() }, n.date, n.mins);
        if (!res.ok) return K.toast(res.error);
        K.save(); K.toast(res.summary); K.render();
      },
      'rem-add-exact'() {
        const inp = document.getElementById('remText');
        const text = inp ? cleanReminderText(inp.value.trim()) : '';
        const dueDate = document.getElementById('remDate').value;
        const dueTime = document.getElementById('remTime').value;
        if (!text) return K.toast('Type what to remind you about above.');
        const n = K.nowIST(), res = addReminder(K.S(), { text, dueDate, dueTime }, n.date, n.mins);
        if (!res.ok) return K.toast(res.error);
        K.save(); K.toast(res.summary); K.render();
      },
      'rem-snooze'(a) {
        const r = K.S().reminders[a.dataset.id];
        if (!r) return;
        const n = K.nowIST(), tot = n.mins + 60;
        r.dueDate = addDays(n.date, Math.floor(tot / 1440));
        r.dueTime = hm(tot % 1440);
        r.notified = 0; r.tgSent = 0; r.ts = K.ts();
        K.save(); K.toast('Snoozed 1 hour'); K.render();
      },
      'rem-del'(a) {
        const r = K.S().reminders[a.dataset.id];
        if (r) { r.del = true; r.ts = K.ts(); K.save(); K.render(); }
      },
      'mem-add'() {
        const inp = document.getElementById('memInp');
        if (!inp || !inp.value.trim()) return;
        const res = rememberFact(K.S(), inp.value.trim(), 'routine');
        if (!res.ok) return K.toast(res.error);
        K.save(); K.toast(res.summary); K.render();
      },
      'mem-del'(a) {
        const res = forgetFact(K.S(), a.dataset.id);
        if (res.ok) { K.save(); K.render(); }
      }
    });

    // Browser Notification watcher for due reminders
    function checkDueReminders() {
      if (!K || K.SIM) return;
      const S = K.S(), n = K.nowIST();
      const due = listReminders(S, n.date, n.mins, false).filter(r => r.isDue && !r.notified);
      if (!due.length) return;
      due.forEach(r => {
        if (S.reminders[r.id]) { S.reminders[r.id].notified = K.ts(); S.reminders[r.id].ts = K.ts(); }
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('VIKRAM · Reminder', { body: `${r.text} (${r.dueTime})`, icon: 'icons/icon-192.png', tag: 'rem-' + r.id });
          }
        } catch (e) { }
        K.toast('⏰ Reminder: ' + r.text);
      });
      K.save();
      if (K.tab() === 'today' || K.tab() === 'tracks') K.render();
    }

    X.boot.push(kit => {
      K = kit;
      ensureSeedTracks(K.S(), K.nowIST().date);
      setInterval(checkDueReminders, 20000);
      setTimeout(checkDueReminders, 2500);
    });
  }

  return api;
})();
if (typeof module !== 'undefined') module.exports = VK_TRACKS;
