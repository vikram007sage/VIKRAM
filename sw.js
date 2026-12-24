/* VIKRAM service worker: offline cache + push notifications. Bump VERSION on every deploy. */
const VERSION = 'vikram-v3.3.1';
const CORE = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/content.js', 'js/practice.js', 'js/cards.js', 'js/library.js', 'js/french.js', 'js/chess.js', 'js/chess_puzzles.js', 'js/words.js', 'js/stories.js', 'js/story_img.js', 'js/land.js', 'js/resources.js', 'js/companies.js', 'js/outreach.js', 'js/gita.js', 'js/live.js', 'js/seasons.js', 'js/desk.js', 'js/extras.js', 'js/schedule.js', 'js/widget.js', 'js/notes_index.js', 'js/tracks.js', 'js/jobs.js', 'js/assistant.js', 'js/copilot.js', 'js/weekly.js', 'js/app.js', 'widget.html', 'docs/MAINTENANCE.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'notes/S1_Guesstimates_Structured_Thinking.html', 'notes/A1_Mental_Maths_Speed.html', 'notes/A2_Quant_Aptitude.html', 'notes/A3_DI_Logical_Reasoning.html', 'notes/A4_Probability_Puzzles.html', 'notes/S6_Outreach_Email_Playbook.html', 'notes/X1_Final_Revision_Pack.html', 'notes/X2_Company_Dossiers.html', 'notes/F5_Markets_Finance_QBank.html', 'notes/Q1_Quant_Trading.html', 'notes/M5_ML_System_Design_Projects.html', 'notes/D4_DSA_Lite.html', 'notes/F3_MA_LBO.html', 'notes/P4_Deck_PRD_Teardown.html', 'notes/M3_RAG_Agents_Evals.html', 'notes/M2_LLM_Internals.html', 'notes/P3_Tech_AI_Product.html', 'notes/F4_VC_PE_Investment_Memo.html', 'notes/A5_Verbal_Psychometric_GD.html', 'notes/P2_Metrics_RCA_AB.html', 'notes/F2_Valuation.html', 'notes/P1_Product_Sense_Design.html', 'notes/F1_Accounting_3_Statements.html', 'notes/M1_Classical_ML.html', 'notes/S5_Business_Unit_Economics.html', 'notes/D3_Statistics_AB_Testing.html', 'notes/D2_Python_Pandas.html', 'notes/B1_Banking_Card_Business.html', 'notes/S4_CV_From_Scratch.html', 'notes/S3_Story_Bank_HR.html', 'notes/D1_SQL_Zero_to_Interview.html', 'notes/S2_Case_Frameworks.html', 'docs/PRD.html'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(p => new Request(new URL(p, self.location.href), {cache:'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('vikram-v') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname === 'api.github.com') return; // never cache sync traffic
  e.respondWith(caches.match(e.request, { ignoreSearch: u.origin === location.origin }).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok && (u.origin === location.origin || u.hostname.includes('fonts.g'))) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'VIKRAM', body: e.data && e.data.text() }; }
  // silent + sticky = the pinned "widget" notifications (vk-day, vk-tasks): they replace themselves quietly instead of buzzing
  const o = { body: d.body || 'Check your plan.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'vikram', renotify: !d.silent, silent: !!d.silent, requireInteraction: !!d.sticky, data: { url: d.url || './#today', tick: d.tick, focus: d.focus } };
  if (d.actions && d.actions.length) o.actions = d.actions;
  e.waitUntil(self.registration.showNotification(d.title || 'VIKRAM', o));
});
self.addEventListener('notificationclick', e => {
  const data = e.notification.data || {}, url = (e.action && data[e.action]) || data.url || './#today';
  if (!/^vk-/.test(e.notification.tag || '') || e.action) e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) { if ('focus' in c && !/widget\.html/.test(c.url)) { c.navigate(url).catch(() => {}); return c.focus(); } } return self.clients.openWindow(url); }));
});
