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
  X.boot.push(kit => { K = kit; });
})();
