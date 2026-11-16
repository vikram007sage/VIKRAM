/* VIKRAM · Schedule editor. Nothing about the day is hardcoded: wake-up time, bedtime, every block, its reminder and the habit it ticks
   can be changed here, either for every day of a type or for today only. Today, the checklist, the wake-up proof, the calendar file,
   the phone widgets and the server reminders all read the same saved blocks (content.js → blocksOf). */
(function () {
  const X = window.VK_EXT = window.VK_EXT || { views: {}, binds: {}, acts: {}, tabs: [], boot: [] };
  X.boot = X.boot || []; X.tabs.push('schedule'); let K = null, D = null; const C = VK_CONTENT;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ok = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  const clone = l => JSON.parse(JSON.stringify(l));
  const st = () => K.S().settings;
  const order = l => { const w = C.wakeOf(l); return l.slice().sort((a, b) => ((C.tm(a.s) - w + 1440) % 1440) - ((C.tm(b.s) - w + 1440) % 1440)); };
  // the draft survives background re-renders; it is rebuilt only when you switch day type or save
  function draft(type) {
    const ds = K.nowIST().date; type = type || (D && D.type) || K.dayType(ds);
    if (D && D.type === type) return D;
    const today = type === K.dayType(ds) && st().dayBlocks && st().dayBlocks[ds] && st().dayBlocks[ds].list;
    const base = today || (st().blocks && st().blocks[type] && st().blocks[type].list) || C.SCHEDULES[type].blocks;
    return (D = { type, list: clone(base), dirty: false, todayOnly: !!today });
  }
  const habitName = id => (C.habit(K.S(), id) || {}).t || id;
  X.views.schedule = function () {
    const ds = K.nowIST().date, tNow = K.dayType(ds), d = draft(), L = d.list;
    const types = [...new Set(C.seasonAt(ds).types.concat([tNow]))];
    const wake = C.wakeOf(L), bed = C.bedOf(L);
    const habits = C.HABITS.map(h => [h.id, h.t]).concat(Object.keys((K.S().my && K.S().my.habits) || {}).filter(k => K.S().my.habits[k].v).map(k => [k, K.S().my.habits[k].t]));
    return `<section class="hero small"><div class="eyebrow">Schedule · ${esc(C.SCHEDULES[d.type].name)}</div><h1>Up at ${C.hm(wake)}${bed != null ? ', bed at ' + C.hm(bed) : ''}</h1><p>Change anything. Today, the checklist, the wake-up proof, the phone widgets and the reminders all follow what you save here.</p></section>
    <div class="card"><div class="eyebrow">Which day</div><div class="chips">${types.map(t => `<button class="chip ${t === d.type ? 'on' : ''}" data-act="sc-type" data-k="${t}">${esc(C.SCHEDULES[t].name.split(' (')[0])}${t === tNow ? ' · today' : ''}</button>`).join('')}</div>
      <div class="row xs"><label class="small muted" style="flex:1">Today is a
        <select id="scDay">${types.map(t => `<option value="${t}" ${t === tNow ? 'selected' : ''}>${esc(C.SCHEDULES[t].name)}</option>`).join('')}</select></label></div>
      ${d.todayOnly ? '<p class="small"><b>You are looking at today\'s one-day version.</b> <button class="chip" data-act="sc-untoday">Go back to the usual day</button></p>' : ''}</div>
    <button class="card nextcard gcont" data-act="go-tab" data-k="timetable"><span><b>Class timetable${(() => { const t = st().timetable; const n = t && t.days ? Object.values(t.days).reduce((x, l) => x + (l || []).length, 0) : 0; return n ? ': ' + n + ' classes a week' : ''; })()}</b><small>${st().timetable && st().timetable.days ? 'Term ' + K.fmtD(st().timetable.from) + ' to ' + K.fmtD(st().timetable.to) + '. Each weekday follows its own classes.' : 'Classes start in January? Enter the week once and each weekday follows it.'}</small></span><span class="go">▶</span></button>
    ${d.type === 'class' && C.ttOn(st(), ds) ? '<p class="small muted">Today follows your class timetable. Below is the base class day that the classes are placed into ("Classes" and "Lab" here are placeholders that your real classes replace).</p>' : ''}
    <div class="card"><div class="eyebrow">Quick changes</div>
      <div class="scq"><label>Wake up<input type="time" id="scWake" value="${C.hm(wake)}"></label>${bed != null ? `<label>In bed<input type="time" id="scBed" value="${C.hm(bed)}"></label>` : ''}</div>
      <p class="small muted">Wake-up moves the morning routine with it. Bedtime moves the end of your evening. Or slide the whole day:</p>
      <div class="row">${[-60, -30, -15, 15, 30, 60].map(m => `<button class="btn sm ghost" data-act="sc-shift" data-m="${m}">${m > 0 ? '+' : '−'}${Math.abs(m)} min</button>`).join('')}</div></div>
    <h3 class="h">Blocks</h3>
    <div class="card sced">${L.map((b, i) => `<div class="scb k-${esc(b.k || 'free')}"><div class="sct"><input type="time" data-i="${i}" data-f="s" value="${esc(b.s)}"><span>→</span><input type="time" data-i="${i}" data-f="e" value="${esc(b.e)}"><button class="scbell ${b.mute || !b.nudge ? 'off' : ''}" data-act="sc-bell" data-i="${i}" aria-label="Reminder on or off" title="Reminder">${b.mute || !b.nudge ? '🔕' : '🔔'}</button><button class="scx" data-act="sc-del" data-i="${i}" aria-label="Delete block">✕</button></div>
      <input class="scn" data-i="${i}" data-f="t" value="${esc(b.t)}" maxlength="60">${(b.items || []).length ? `<small class="muted">ticks: ${b.items.map(id => esc(habitName(id))).join(' · ')}</small>` : ''}</div>`).join('')}
      <details class="scadd"><summary>＋ Add a block</summary><div class="sct"><input type="time" id="scNs" value="${C.hm(wake + 60)}"><span>→</span><input type="time" id="scNe" value="${C.hm(wake + 120)}"></div><input class="scn" id="scNt" placeholder="What happens in this block?" maxlength="60">
        <label class="small muted">Ticks a habit (optional) <select id="scNh"><option value="">none</option>${habits.map(([id, t]) => `<option value="${esc(id)}">${esc(t)}</option>`).join('')}</select></label>
        <button class="btn sm" data-act="sc-add">Add block</button></details></div>
    <div class="scsave"><button class="btn" data-act="sc-save" data-k="always">Save for every ${esc(C.SCHEDULES[d.type].name.split(' (')[0].toLowerCase())}</button>${d.type === tNow ? '<button class="btn ghost" data-act="sc-save" data-k="today">Save for today only</button>' : ''}<button class="btn sm ghost" data-act="sc-reset">Reset to the original</button></div>
    <p class="muted small center">${d.dirty ? '<b>Unsaved changes.</b> ' : ''}🔔 = you get a reminder when the block starts. Removing a block also removes the habits it ticks from that day.</p>`;
  };
  const read = () => { document.querySelectorAll('.sced [data-f]').forEach(inp => { const b = D.list[+inp.dataset.i]; if (b) b[inp.dataset.f] = inp.value.trim(); }); };
  const touch = () => { D.dirty = true; K.render(); };
  // move the wake-up time: the morning ritual chain moves with it, the first non-ritual block absorbs the difference
  function setWake(v) {
    const L = D.list, old = C.wakeOf(L), dl = C.tm(v) - old; if (!dl) return;
    const seq = order(L), sl = L.find(b => b.k === 'sleep'); let i = 0; const moved = [];
    while (i < seq.length && seq[i].k === 'ritual' && seq[i] !== sl) { moved.push(seq[i]); i++; }
    const next = seq[i] && seq[i] !== sl ? seq[i] : null;
    if (next && (C.tm(next.e) - (C.tm(next.s) + dl) + 1440) % 1440 < 10 && dl > 0) return K.toast('That leaves no time for "' + next.t + '". Move that block first.');
    if (!moved.length) { const f = seq[0]; if (f && f !== sl) f.s = v; } else { moved.forEach(b => { b.s = C.hm(C.tm(b.s) + dl); b.e = C.hm(C.tm(b.e) + dl); }); if (next) next.s = C.hm(C.tm(next.s) + dl); }
    if (sl) sl.e = v; touch();
  }
  function setBed(v) {
    const L = D.list, sl = L.find(b => b.k === 'sleep'); if (!sl) return; const seq = order(L), prev = seq[seq.indexOf(sl) - 1];
    if (prev && (C.tm(v) - C.tm(prev.s) + 1440) % 1440 < 5) return K.toast('Bedtime would be before "' + prev.t + '" starts. Move that block first.');
    if (prev && prev.e === sl.s) prev.e = v; sl.s = v; touch();
  }
  X.binds.schedule = function () {
    const w = document.getElementById('scWake'), b = document.getElementById('scBed'), sd = document.getElementById('scDay');
    document.querySelectorAll('.sced [data-f]').forEach(inp => inp.oninput = () => { read(); D.dirty = true; });
    if (w) w.onchange = () => { read(); if (ok(w.value)) setWake(w.value); };
    if (b) b.onchange = () => { read(); if (ok(b.value)) setBed(b.value); };
    if (sd) sd.onchange = () => { const ds = K.nowIST().date; st().dayType = st().dayType || {}; st().dayType[ds] = { v: sd.value, ts: K.ts() }; K.save(); D = null; K.toast('Today set to ' + C.SCHEDULES[sd.value].name); K.render(); };
  };
  Object.assign(X.acts, {
    'sc-type'(a) { if (D && D.dirty && !confirm('Leave without saving your changes?')) return; D = null; draft(a.dataset.k); K.render(); },
    'sc-shift'(a) { read(); const m = +a.dataset.m; D.list.forEach(b => { b.s = C.hm(C.tm(b.s) + m); b.e = C.hm(C.tm(b.e) + m); (b.extra || []).forEach(x => x.at = C.hm(C.tm(x.at) + m)); }); touch(); },
    'sc-bell'(a) { read(); const b = D.list[+a.dataset.i]; if (!b.nudge) { b.nudge = 'Time for: ' + b.t; b.mute = false; } else b.mute = !b.mute; touch(); },
    'sc-del'(a) { read(); const b = D.list[+a.dataset.i]; if (D.list.length <= 2) return K.toast('Keep at least two blocks.'); if ((b.items || []).length && !confirm('Delete "' + b.t + '"? It also removes from this day: ' + b.items.map(habitName).join(', '))) return; D.list.splice(+a.dataset.i, 1); touch(); },
    'sc-add'() { read(); const s = document.getElementById('scNs').value, e = document.getElementById('scNe').value, t = document.getElementById('scNt').value.trim(), h = document.getElementById('scNh').value;
      if (!ok(s) || !ok(e) || s === e) return K.toast('Give the block a start and an end time.'); if (!t) return K.toast('Name the block.');
      D.list.push({ s, e, t: t.slice(0, 60), k: h ? 'prep' : 'free', items: h ? [h] : [], nudge: 'Time for: ' + t.slice(0, 60) }); D.list = order(D.list); touch(); },
    'sc-save'(a) { read(); const ds = K.nowIST().date, L = D.list;
      for (const b of L) { if (!ok(b.s) || !ok(b.e)) return K.toast('Fix the time on "' + (b.t || 'a block') + '" (use 24-hour HH:MM).'); if (b.s === b.e) return K.toast('"' + b.t + '" starts and ends at the same time.'); if (!b.t) return K.toast('One block has no name.'); }
      const list = order(L).map(b => { if (b.nudge && /^Time for: /.test(b.nudge)) b.nudge = 'Time for: ' + b.t; return b; });
      if (a.dataset.k === 'today') { st().dayBlocks = st().dayBlocks || {}; st().dayBlocks[ds] = { list, ts: K.ts() }; }
      else { st().blocks = st().blocks || {}; st().blocks[D.type] = { list, ts: K.ts() }; if (st().dayBlocks && st().dayBlocks[ds] && D.type === K.dayType(ds)) st().dayBlocks[ds] = { list: null, ts: K.ts() }; }
      K.save(); D = null; K.toast(a.dataset.k === 'today' ? 'Saved for today only' : 'Schedule saved. Reminders follow within 15 minutes.'); K.go('today'); },
    'sc-reset'() { if (!confirm('Go back to the original schedule for this day type?')) return; const ds = K.nowIST().date; st().blocks = st().blocks || {}; st().blocks[D.type] = { list: null, ts: K.ts() }; if (st().dayBlocks && st().dayBlocks[ds] && D.type === K.dayType(ds)) st().dayBlocks[ds] = { list: null, ts: K.ts() }; K.save(); D = null; K.toast('Back to the original'); K.render(); },
    'sc-untoday'() { const ds = K.nowIST().date; st().dayBlocks[ds] = { list: null, ts: K.ts() }; K.save(); D = null; K.render(); }
  });
  // ================= class timetable: type or paste the week once; every Monday becomes your Monday, every Tuesday your Tuesday =================
  X.tabs.push('timetable'); let TD = null, TSEL = 1;
  const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const tdraft = () => { if (TD) return TD; const t = st().timetable || {}; TD = { from: t.from || '2027-01-04', to: t.to || '2027-04-30', remind: t.remind !== false, days: {} }; for (let d = 0; d < 7; d++) TD.days[d] = clone((t.days && t.days[d]) || []); return TD; };
  const p2 = n => String(n).padStart(2, '0');
  // "Mon 8-8:55 Bioprocess", "Tuesday 2pm-5pm Biochem Lab", "wed 10:00 to 10:55 Genetics (NR121)"
  function parseTT(text) {
    const out = [], bad = []; let day = null;
    text.split(/\n+/).map(l => l.trim()).filter(Boolean).forEach(line => {
      const dm = line.match(/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b[\s:,-]*/i); if (dm) { day = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(dm[1].toLowerCase()); line = line.slice(dm[0].length); if (!line) return; }
      const m = line.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/i); if (!m || day == null) return bad.push(line);
      const fix = (h, ap, ref) => { h = +h; if (ap) { ap = ap.toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; } else if (h >= 1 && h <= 7) h += 12; return h; }; // bare 1–7 means afternoon in a college timetable
      let h1 = fix(m[1], m[3] || (m[6] && +m[1] <= +m[4] ? m[6] : null)), h2 = fix(m[4], m[6]); if (h2 * 60 + +(m[5] || 0) <= h1 * 60 + +(m[2] || 0) && h2 < 12) h2 += 12;
      const t = (line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length)).replace(/^[\s:,|-]+|[\s:,|-]+$/g, '').replace(/\s+/g, ' ');
      if (h1 > 23 || h2 > 23 || h2 * 60 + +(m[5] || 0) <= h1 * 60 + +(m[2] || 0)) return bad.push(line);
      out.push({ d: day, s: p2(h1) + ':' + (m[2] || '00'), e: p2(h2) + ':' + (m[5] || '00'), t: t || 'Class', kind: /\blab\b|practical/i.test(t) ? 'lab' : 'class' }); });
    return { out, bad };
  }
  X.parseTT = parseTT;
  X.views.timetable = function () {
    const d = tdraft(), ds = K.nowIST().date, L = d.days[TSEL], total = Object.values(d.days).reduce((a, l) => a + l.length, 0);
    // preview: the next date that falls on the chosen weekday inside the term
    let pv = ds < d.from ? d.from : ds; for (let i = 0; i < 7 && new Date(pv + 'T00:00:00Z').getUTCDay() !== TSEL; i++) pv = K.addDays(pv, 1);
    const valid = L.filter(x => ok(x.s) && ok(x.e) && C.tm(x.e) > C.tm(x.s)), base = (st().blocks && st().blocks.class && st().blocks.class.list) || C.SCHEDULES.class.blocks;
    const prev = valid.length ? C.weave(base, valid.slice().sort((a, b) => C.tm(a.s) - C.tm(b.s)), d.remind) : null;
    return `<section class="hero small"><div class="eyebrow">Class timetable · ${total} class${total === 1 ? '' : 'es'} a week</div><h1>Your week of classes</h1><p>Enter it once. From the first day of term VIKRAM builds each day around that weekday's classes: study before, free slots between, the evening routine after. Days with no classes stay study days.</p></section>
    <div class="card"><div class="eyebrow">Term</div><div class="scq"><label>First day<input type="date" id="ttFrom" value="${esc(d.from)}"></label><label>Last day<input type="date" id="ttTo" value="${esc(d.to)}"></label></div>
      <label class="switch"><input type="checkbox" id="ttRem" ${d.remind ? 'checked' : ''}> Remind me when each class starts</label>
      <p class="small muted">After the last day VIKRAM goes back to the normal study day by itself. Next semester: change the dates and the classes here.</p></div>
    <div class="card"><div class="eyebrow">Fast way: paste or type the whole week</div><textarea id="ttPaste" rows="5" placeholder="Mon 8-8:55 Bioprocess Engg&#10;Mon 11-11:55 Genetics&#10;Mon 2-5 Biochem Lab&#10;Tue 9-9:55 Thermodynamics"></textarea><div class="row"><button class="btn sm" data-act="tt-parse">Read it</button><small class="muted">One class per line: day, time, name. "Lab" in the name marks a lab.</small></div></div>
    <div class="card"><div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button class="chip ${i === TSEL ? 'on' : ''}" data-act="tt-day" data-i="${i}">${DN[i].slice(0, 3)}${d.days[i].length ? ' · ' + d.days[i].length : ''}</button>`).join('')}</div>
      <div class="tted">${L.length ? L.map((x, i) => `<div class="scb k-${x.kind === 'lab' ? 'lab' : 'class'}"><div class="sct"><input type="time" data-ti="${i}" data-f="s" value="${esc(x.s)}"><span>→</span><input type="time" data-ti="${i}" data-f="e" value="${esc(x.e)}"><button class="scbell" data-act="tt-kind" data-i="${i}" title="Class or lab">${x.kind === 'lab' ? 'Lab' : 'Cls'}</button><button class="scx" data-act="tt-del" data-i="${i}" aria-label="Delete">✕</button></div><input class="scn" data-ti="${i}" data-f="t" value="${esc(x.t)}" maxlength="50" placeholder="Subject, room"></div>`).join('') : `<p class="muted small">No classes on ${DN[TSEL]}.</p>`}</div>
      <div class="row"><button class="btn sm" data-act="tt-add">＋ Add a class on ${DN[TSEL]}</button>${L.length ? `<button class="btn sm ghost" data-act="tt-copy">Copy ${DN[TSEL].slice(0, 3)} to…</button>` : ''}</div></div>
    ${prev ? `<h3 class="h">${DN[TSEL]}s will look like this</h3><div class="timeline">${prev.filter(b => b.k !== 'sleep').map(b => `<div class="blk k-${b.k} ${b.tt && b.k !== 'free' ? 'cur' : ''}"><span class="tm">${b.s}</span><span class="bt">${esc(b.t)}</span></div>`).join('')}</div><p class="small muted">Example date: ${K.fmtD(pv)}. The blocks around your classes come from the "Class day" schedule, which you can edit in Schedule.</p>` : ''}
    <div class="scsave"><button class="btn" data-act="tt-save">Save timetable</button><button class="btn sm ghost" data-act="go-tab" data-k="schedule">Back to schedule</button>${st().timetable && st().timetable.days ? '<button class="btn sm ghost" data-act="tt-clear">Remove timetable</button>' : ''}</div>`;
  };
  const tread = () => { if (!TD) return; document.querySelectorAll('.tted [data-ti]').forEach(inp => { const x = TD.days[TSEL][+inp.dataset.ti]; if (x) x[inp.dataset.f] = inp.value.trim(); }); const f = document.getElementById('ttFrom'), t = document.getElementById('ttTo'), r = document.getElementById('ttRem'); if (f) TD.from = f.value; if (t) TD.to = t.value; if (r) TD.remind = r.checked; };
  X.binds.timetable = function () { document.querySelectorAll('.tted [data-ti][type=time]').forEach(i => i.onchange = () => { tread(); K.render(); }); const r = document.getElementById('ttRem'); if (r) r.onchange = tread; };
  Object.assign(X.acts, {
    'tt-day'(a) { tread(); TSEL = +a.dataset.i; K.render(); },
    'tt-add'() { tread(); const L = TD.days[TSEL], last = L[L.length - 1], s = last ? C.hm(Math.min(C.tm(last.e) + 5, 22 * 60)) : '08:00'; L.push({ s, e: C.hm(C.tm(s) + 55), t: '', kind: 'class' }); K.render(); },
    'tt-del'(a) { tread(); TD.days[TSEL].splice(+a.dataset.i, 1); K.render(); },
    'tt-kind'(a) { tread(); const x = TD.days[TSEL][+a.dataset.i]; x.kind = x.kind === 'lab' ? 'class' : 'lab'; K.render(); },
    'tt-copy'() { tread(); const to = prompt('Copy ' + DN[TSEL] + ' to which days? e.g. tue thu'); if (!to) return; let n = 0; ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].forEach((k, i) => { if (i !== TSEL && new RegExp('\\b' + k, 'i').test(to)) { TD.days[i] = clone(TD.days[TSEL]); n++; } }); K.toast(n ? 'Copied to ' + n + ' day' + (n > 1 ? 's' : '') : 'Type day names like "tue thu"'); K.render(); },
    'tt-parse'() { tread(); const r = parseTT(document.getElementById('ttPaste').value); if (!r.out.length) return K.toast('Could not read any class. Example: Mon 8-8:55 Bioprocess'); const days = [...new Set(r.out.map(x => x.d))]; days.forEach(d => TD.days[d] = []); r.out.forEach(x => TD.days[x.d].push({ s: x.s, e: x.e, t: x.t, kind: x.kind })); TSEL = days[0]; K.toast(r.out.length + ' classes read' + (r.bad.length ? ', ' + r.bad.length + ' line(s) skipped' : '') + '. Check them, then Save.'); K.render(); },
    'tt-save'() { tread(); const days = {}; let n = 0; if (!/^\d{4}-\d\d-\d\d$/.test(TD.from) || !/^\d{4}-\d\d-\d\d$/.test(TD.to) || TD.to < TD.from) return K.toast('Check the term dates.');
      for (let d = 0; d < 7; d++) { for (const x of TD.days[d]) { if (!ok(x.s) || !ok(x.e) || C.tm(x.e) <= C.tm(x.s)) return K.toast(DN[d] + ': fix the time of "' + (x.t || 'a class') + '".'); } days[d] = TD.days[d].slice().sort((a, b) => C.tm(a.s) - C.tm(b.s)).map(x => ({ s: x.s, e: x.e, t: (x.t || 'Class').slice(0, 50), kind: x.kind === 'lab' ? 'lab' : 'class' })); n += days[d].length; }
      if (!n) return K.toast('Add at least one class.'); st().timetable = { days, from: TD.from, to: TD.to, remind: TD.remind, ts: K.ts() }; K.save(); TD = null; D = null; K.toast('Timetable saved: ' + n + ' classes a week from ' + K.fmtD(st().timetable.from) + '.'); K.go('schedule'); },
    'tt-clear'() { if (!confirm('Remove the class timetable? Days go back to the standard schedule.')) return; st().timetable = { days: null, ts: K.ts() }; K.save(); TD = null; D = null; K.render(); }
  });
  X.boot.push(kit => { K = kit; });
})();
