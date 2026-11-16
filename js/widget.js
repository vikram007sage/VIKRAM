/* VIKRAM · Phone widgets + system health.
   A web app cannot place a real home-screen widget on Android or iPhone (the platforms do not allow it), so VIKRAM gives the same
   information three ways that do work: (1) two pinned, silent notifications that stay in the notification shade and on the lock
   screen: "Day" (now, next, progress) and "Tasks" (what is left today); the server refreshes them at every block start even when
   the app is closed; (2) widget.html, a small always-current page (also the "Now" and "Tasks" app shortcuts); (3) long-press shortcuts.
   Health: a self-check that tells you when sync, push or the server reminders have stopped, so the system never fails silently. */
(function () {
  const X = window.VK_EXT = window.VK_EXT || { views: {}, binds: {}, acts: {}, tabs: [], boot: [] };
  X.boot = X.boot || []; X.moreCards = X.moreCards || []; X.after = X.after || []; let K = null, last = '', HL = null; const C = VK_CONTENT;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cfg = () => Object.assign({ day: false, tasks: false }, K.S().settings.widget || {});
  const can = () => typeof Notification !== 'undefined' && Notification.permission === 'granted' && 'serviceWorker' in navigator && location.protocol === 'https:';
  async function pin(force) {
    if (!K || K.SIM || !can()) return; const c = cfg(); if (!c.day && !c.tasks) return;
    const n = K.nowIST(), w = C.widgetText(K.S(), n.date, n.mins), sig = JSON.stringify([c, w.day, w.tasks]); if (sig === last && !force) return; last = sig;
    try { const reg = await navigator.serviceWorker.ready, base = { icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', silent: true, renotify: false, requireInteraction: true };
      if (c.day) reg.showNotification(w.day.title, Object.assign({}, base, { body: w.day.body, tag: 'vk-day', actions: (w.day.tick.length ? [{ action: 'tick', title: 'Done ✓' }] : []).concat([{ action: 'focus', title: '▶ Focus' }]), data: { url: './#today', tick: './?tick=' + w.day.tick.join(',') + '#today', focus: './?go=focus#today' } }));
      if (c.tasks) reg.showNotification(w.tasks.title, Object.assign({}, base, { body: w.tasks.body, tag: 'vk-tasks', data: { url: './#today' } }));
    } catch (e) { }
  }
  async function unpin(tag) { try { const reg = await navigator.serviceWorker.ready; (await reg.getNotifications({ tag })).forEach(n => n.close()); } catch (e) { } }
  let t = null; const soon = () => { clearTimeout(t); t = setTimeout(() => pin(), 1200); };

  // ---------- system health ----------
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
  async function health(loud) {
    const S = K.S(), c = K.LS.get(K.SYNCKEY, {}), dev = K.LS.get('vikram_device_v1', ''), n = K.nowIST(), out = [], bad = [];
    const row = (ok, t, d) => { out.push([ok, t, d]); if (ok === false) bad.push(t); };
    row(K.Sync.status === 'ok' ? true : c.token ? (K.Sync.status === 'error' ? false : null) : false, 'Sync', c.token ? (K.Sync.status === 'error' ? 'failing: ' + (K.Sync.err || 'check the token') : 'connected' + (K.Sync.last ? ', last ' + ago(K.Sync.last) : '')) : 'not set up: data lives only on this device');
    const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported', sub = S.subs && S.subs[dev];
    row(perm === 'granted' && !!sub, 'Reminders on this device', perm !== 'granted' ? 'notifications are ' + perm : sub ? 'subscribed' : 'not subscribed: tap "Enable push" below');
    const size = JSON.stringify(S).length; row(size < 3.5e6, 'Storage', (size / 1e6).toFixed(2) + ' MB of about 5 MB' + (size >= 3.5e6 ? ': export a backup and ask for an archive' : ''));
    const snap = K.LS.get('vikram_snap', ''); row(c.token ? !!snap : null, 'Weekly snapshot', snap ? 'saved for the week of ' + K.fmtD(snap) : 'made on the next sync');
    if (c.token && navigator.onLine) { try {
      const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/push-log.json?t=${Date.now()}`, { headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github.raw' }, cache: 'no-store' });
      if (r.status === 401 || r.status === 403) row(false, 'GitHub token', 'rejected (expired?). Make a new fine-grained token and paste it in Sync.');
      else if (r.ok) { const log = await r.json(), lr = log.lastRun ? Date.parse(log.lastRun) : 0, lim = n.date >= C.START ? 6 : 40;
        row(!!lr && Date.now() - lr < lim * 3600000, 'Server reminders', lr ? 'last sent ' + ago(lr) + (Date.now() - lr >= lim * 3600000 ? ': the GitHub Action may be paused. Open the VIKRAM repo → Actions → enable "VIKRAM nudges".' : '') : 'no record yet');
        row(null, 'Weekly email', log.selfSent ? 'last for the week of ' + K.fmtD(log.selfSent) : 'not sent yet (needs SMTP_USER and SMTP_PASS secrets)'); }
      else row(null, 'Server reminders', 'no log yet: the first reminder creates it');
    } catch (e) { row(null, 'Server reminders', 'could not check (offline?)'); } }
    HL = { at: Date.now(), out, bad }; K.LS.set('vikram_health', { at: HL.at, bad });
    if (loud) K.render(); else if (bad.length) K.toast('VIKRAM needs attention: ' + bad[0] + '. See More → System health.');
    return HL;
  }
  X.moreCards.push(function () {
    const c = cfg(), perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    return `<div class="card"><h3>Phone widgets</h3><p class="small muted">Two pinned, silent notifications that stay in your notification shade and on the lock screen. They update at every block start, even with VIKRAM closed.${perm !== 'granted' ? ' <b>Turn on notifications first (below).</b>' : ''}</p>
      <label class="switch"><input type="checkbox" data-wg="day" ${c.day ? 'checked' : ''}> Day widget: now, next, progress, a "Done ✓" button</label><br>
      <label class="switch"><input type="checkbox" data-wg="tasks" ${c.tasks ? 'checked' : ''}> Tasks widget: what is left today</label>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-act="wg-now">Show them now</button><a class="btn sm ghost" href="widget.html" target="_blank" rel="noopener">Open the widget page</a></div>
      <details class="small"><summary>Put it on the home screen</summary><ol class="plain small"><li><b>Shortcuts:</b> long-press the VIKRAM icon → drag "Now" or "Tasks" to the home screen.</li><li><b>Widget page:</b> open it, then browser menu → Add to Home screen. It refreshes itself every minute.</li><li><b>A true widget box</b> needs any "web page widget" app from the Play Store pointed at the link below. That app will hold your sync token, so only use one you trust.<br><button class="btn sm ghost" data-act="wg-link">Copy widget link (includes your token)</button></li></ol></details></div>
    <div class="card"><h3>System health</h3>${HL ? `<div class="hl">${HL.out.map(([ok, t, d]) => `<div class="hlr"><span class="hld ${ok === true ? 'ok' : ok === false ? 'bad' : ''}"></span><b>${esc(t)}</b><small>${esc(d)}</small></div>`).join('')}</div><small class="muted">Checked ${ago(HL.at)}.</small>` : '<p class="small muted">VIKRAM checks itself every three days and tells you if sync, push or the server reminders have stopped.</p>'}
      <div class="row" style="margin-top:8px"><button class="btn sm" data-act="hl-check">Check now</button></div></div>`;
  });
  X.after.push(tab => { if (tab === 'today') soon(); if (tab === 'more') document.querySelectorAll('[data-wg]').forEach(i => i.onchange = async () => {
    const S = K.S(), c = cfg(); c[i.dataset.wg] = i.checked; c.ts = K.ts(); S.settings.widget = c; K.save();
    if (i.checked) { if (typeof Notification !== 'undefined' && Notification.permission === 'default') await Notification.requestPermission(); if (!can()) K.toast('Install VIKRAM and allow notifications first.'); else { pin(true); K.toast('Pinned. Swipe it away any time; it comes back at the next block.'); } } else unpin(i.dataset.wg === 'day' ? 'vk-day' : 'vk-tasks'); }); });
  Object.assign(X.acts, {
    'wg-now'() { if (!can()) return K.toast('Needs the installed app with notifications allowed.'); const c = cfg(); if (!c.day && !c.tasks) return K.toast('Switch on a widget first.'); pin(true); K.toast('Check your notification shade.'); },
    'wg-link'() { const c = K.LS.get(K.SYNCKEY, {}); if (!c.token) return K.toast('Set up Sync first.'); const u = location.origin + location.pathname.replace(/[^/]*$/, '') + 'widget.html#o=' + encodeURIComponent(c.owner) + '&r=' + encodeURIComponent(c.repo) + '&t=' + encodeURIComponent(c.token); try { navigator.clipboard.writeText(u).then(() => K.toast('Copied. Treat this link like a password.')); } catch (e) { K.toast('Copy blocked on this browser.'); } },
    'hl-check'() { K.toast('Checking…'); health(true); }
  });
  X.boot.push(kit => { K = kit; HL = null;
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') pin(); });
    setInterval(() => { if (document.visibilityState === 'visible') pin(); }, 60000); setTimeout(() => pin(), 3000);
    const h = K.LS.get('vikram_health', null); if (!K.SIM && (!h || Date.now() - h.at > 3 * 864e5)) setTimeout(() => health(false), 9000);
  });
})();
