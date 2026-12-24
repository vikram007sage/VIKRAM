/* VIKRAM v3 · 2-Way Proactive Telegram Assistant (@Vikram_sage_bot).
   Runs in GitHub Actions every ~15 min (`node push/telegram.js --once`) OR locally (`node push/telegram.js --once` / `--daemon`).
   Secrets come ONLY from environment variables: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, GROQ_API_KEY, DATA_TOKEN, DATA_REPO, SMTP_USER, SMTP_PASS. */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('../js/content.js');
const T = require('../js/tracks.js');
const CP = require('../js/copilot.js');

const args = process.argv.slice(2);
const IS_DAEMON = args.includes('--daemon');
const IS_DRY = args.includes('--dry-run') || !!process.env.DRY_RUN;
const LOCAL_STATE = process.env.STATE_FILE || path.join(__dirname, '.local-state.json');
const LOCAL_LOG = path.join(__dirname, '.tg-offset.json');

const {
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID,
  GROQ_API_KEY,
  DATA_TOKEN,
  DATA_REPO,
  SMTP_USER,
  SMTP_PASS
} = process.env;

const TG_API = TELEGRAM_BOT_TOKEN ? `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}` : '';
const GH_API = DATA_REPO ? `https://api.github.com/repos/${DATA_REPO}/contents/` : '';
const GH_H = DATA_TOKEN ? {
  Authorization: `Bearer ${DATA_TOKEN}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'vikram-telegram-bot'
} : null;

function nowIST() {
  const d = process.env.NOW ? new Date(process.env.NOW) : new Date();
  const t = new Date(d.getTime() + 330 * 60000);
  const hm = String(t.getUTCHours()).padStart(2, '0') + ':' + String(t.getUTCMinutes()).padStart(2, '0');
  return { date: t.toISOString().slice(0, 10), hm, mins: t.getUTCHours() * 60 + t.getUTCMinutes(), ts: d.getTime() };
}

function defaultState(today) {
  const S = { v: 3, days: {}, tasks: {}, taskDue: {}, settings: {}, tracks: {}, reminders: {}, memory: {}, outreachQueue: {}, contacts: {}, sent: [], focus: [], practice: [], math: [] };
  T.ensureSeedTracks(S, today);
  return S;
}

async function loadRemoteOrLocal(filename, fallbackObj) {
  if (DATA_REPO && DATA_TOKEN && !process.env.STATE_FILE) {
    const r = await fetch(GH_API + filename, { headers: GH_H });
    if (r.status === 404) return { json: fallbackObj, sha: null, remote: true };
    if (!r.ok) throw new Error(`GitHub read ${filename}: ${r.status}`);
    const j = await r.json();
    let txt = j.content ? Buffer.from(j.content, 'base64').toString('utf8') : '';
    if (!txt && j.size) {
      const rr = await fetch(GH_API + filename, { headers: Object.assign({}, GH_H, { Accept: 'application/vnd.github.raw' }) });
      txt = await rr.text();
    }
    return { json: txt ? JSON.parse(txt) : fallbackObj, sha: j.sha, remote: true };
  }
  const p = filename === 'state.json' ? LOCAL_STATE : LOCAL_LOG;
  if (fs.existsSync(p)) {
    return { json: JSON.parse(fs.readFileSync(p, 'utf8')), sha: null, remote: false };
  }
  return { json: fallbackObj, sha: null, remote: false };
}

async function saveRemoteOrLocal(filename, obj, sha, remote, commitMsg) {
  if (IS_DRY) return;
  if (remote && DATA_REPO && DATA_TOKEN) {
    const body = { message: commitMsg || ('vikram telegram ' + filename), content: Buffer.from(JSON.stringify(obj)).toString('base64') };
    if (sha) body.sha = sha;
    const r = await fetch(GH_API + filename, { method: 'PUT', headers: GH_H, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`GitHub write ${filename}: ${r.status}`);
    return;
  }
  const p = filename === 'state.json' ? LOCAL_STATE : LOCAL_LOG;
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

async function tgCall(method, payload) {
  if (!TELEGRAM_BOT_TOKEN) return null;
  if (IS_DRY && method !== 'getMe' && method !== 'getUpdates') {
    console.log(`[dry-run] Telegram ${method}:`, JSON.stringify(payload).slice(0, 220));
    return { ok: true, result: { message_id: 0 } };
  }
  const r = await fetch(`${TG_API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  });
  const j = await r.json().catch(() => ({ ok: false }));
  if (!j.ok) console.error(`Telegram ${method} warning:`, j.description || r.status);
  return j;
}

async function sendEmailViaSmtp(draft) {
  if (!SMTP_USER || !SMTP_PASS || !draft.email) return { sent: false, reason: 'SMTP_USER/SMTP_PASS or recipient email not configured' };
  if (IS_DRY) return { sent: false, reason: 'dry-run' };
  const nodemailer = require('nodemailer');
  const transport = nodemailer.createTransport({ service: 'gmail', auth: { user: SMTP_USER, pass: SMTP_PASS } });
  await transport.sendMail({
    from: `Aryan Rajak <${SMTP_USER}>`,
    to: draft.email,
    subject: draft.subject,
    text: draft.body
  });
  return { sent: true };
}

async function draftFromPastedPost(postText, S, today) {
  if (!GROQ_API_KEY) return { ok: false, error: 'GROQ_API_KEY is not set.' };
  const guard = await CP.checkPromptGuard(GROQ_API_KEY, postText);
  if (guard.blocked) {
    return { ok: false, blocked: true, error: `Prompt Guard blocked suspicious instructions in that job post (score ${guard.score || 'flagged'}).` };
  }
  const profilePath = path.join(__dirname, '..', 'tools', 'scout', 'profile.json');
  const profile = fs.existsSync(profilePath) ? JSON.parse(fs.readFileSync(profilePath, 'utf8')) : {};
  const emailM = postText.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
  const explicitEmail = emailM ? emailM[0].toLowerCase() : '';
  const sys = [
    'Extract hiring details from the job post and write a 95-130 word plain-English cold email from Aryan Rajak.',
    'GROUND ONLY IN THIS VERIFIED PROFILE JSON (zero unverified claims, zero dropped items like CheQ/Open IIT/Flipkart Minutes/Bikaji/tourist/One Health, zero buzzwords):',
    JSON.stringify(profile),
    'Return strict JSON: {"company":"...","role":"...","contact_name":"...","subject":"...","body":"..."}'
  ].join('\n');
  const r = await fetch(CP.GROQ_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + GROQ_API_KEY },
    body: JSON.stringify({
      model: 'openai/gpt-oss-20b',
      messages: [{ role: 'system', content: sys }, { role: 'user', content: postText.slice(0, 2200) }],
      temperature: 0.2,
      max_tokens: 900
    })
  });
  if (!r.ok) return { ok: false, error: 'Groq drafting failed: ' + r.status };
  const j = await r.json();
  const raw = ((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '').trim();
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return { ok: false, error: 'Could not parse JSON draft from model.' };
  const d = JSON.parse(m[0]);
  if (CP.DROPPED_CV_RE.test((d.subject || '') + ' ' + (d.body || ''))) {
    return { ok: false, error: 'Anti-fabrication check rejected ungrounded CV claim.' };
  }
  const id = T.uid('oq');
  const rec = {
    id,
    company: d.company || 'Target Company',
    role: d.role || 'Product / Strategy Intern',
    contactName: d.contact_name || '',
    email: explicitEmail,
    emailStatus: explicitEmail ? 'verified_in_post' : 'unverified',
    source: 'telegram_post',
    subject: d.subject || `IIT KGP student — ${d.role || 'Summer 2027 Internship'}`,
    body: d.body || '',
    status: 'pending_approval',
    tgNotified: 0,
    ts: Date.now()
  };
  S.outreachQueue = S.outreachQueue || {};
  S.outreachQueue[id] = rec;
  return { ok: true, draft: rec };
}

function formatOutreachCard(d) {
  return [
    `✉ Outreach Draft (Pending Approval)`,
    `Company: ${d.company} — ${d.role}`,
    `To: ${d.email || '(no email in post — open in app)'} [${d.emailStatus || 'unverified'}]`,
    `Subject: ${d.subject}`,
    ``,
    d.body
  ].join('\n').slice(0, 3800);
}

async function processUpdates(S, tgLog, n) {
  if (!TELEGRAM_BOT_TOKEN) return { stateDirty: false, logDirty: false, chatId: TELEGRAM_CHAT_ID || tgLog.chatId || '' };
  const offset = (tgLog.offset || 0) + 1;
  const res = await tgCall('getUpdates', { offset, timeout: IS_DAEMON ? 4 : 0, allowed_updates: ['message', 'callback_query'] });
  const updates = (res && res.result) || [];
  let stateDirty = false, logDirty = false;
  let activeChatId = TELEGRAM_CHAT_ID || tgLog.chatId || '';

  for (const u of updates) {
    tgLog.offset = u.update_id;
    logDirty = true;

    // 1. Inline button callbacks (Approve & Send, Skip, Reminder Done/Snooze, Shift block)
    if (u.callback_query) {
      const cb = u.callback_query;
      const fromChat = String(cb.message && cb.message.chat && cb.message.chat.id || '');
      if (TELEGRAM_CHAT_ID && fromChat !== String(TELEGRAM_CHAT_ID)) {
        await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'Unauthorized chat.' });
        continue;
      }
      const data = String(cb.data || '');
      if (data.startsWith('out_approve:')) {
        const id = data.split(':')[1];
        const d = S.outreachQueue && S.outreachQueue[id];
        if (!d) {
          await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'Draft not found.' });
        } else {
          const mailRes = await sendEmailViaSmtp(d);
          d.status = mailRes.sent ? 'sent' : 'approved';
          d.ts = Date.now();
          if (mailRes.sent) {
            S.sent = S.sent || [];
            S.sent.push({ id: 's' + Date.now(), cid: 'c-' + id, tpl: 'scout', d: n.date, ts: Date.now() });
          }
          stateDirty = true;
          const note = mailRes.sent ? `✓ Sent to ${d.email} via Gmail SMTP.` : `✓ Marked approved in VIKRAM (${mailRes.reason} — open Outreach tab to send in 1 tap).`;
          await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: mailRes.sent ? 'Sent!' : 'Approved!' });
          await tgCall('sendMessage', { chat_id: fromChat, text: note });
        }
      } else if (data.startsWith('out_skip:')) {
        const id = data.split(':')[1];
        const d = S.outreachQueue && S.outreachQueue[id];
        if (d) { d.status = 'skipped'; d.ts = Date.now(); stateDirty = true; }
        await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'Skipped draft.' });
        await tgCall('sendMessage', { chat_id: fromChat, text: `Skipped outreach draft${d ? ' for ' + d.company : ''}.` });
      } else if (data.startsWith('rem_done:')) {
        const id = data.split(':')[1];
        const r = T.completeReminder(S, id);
        if (r.ok) stateDirty = true;
        await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'Marked done ✓' });
      } else if (data.startsWith('rem_snooze:')) {
        const id = data.split(':')[1];
        const r = S.reminders && S.reminders[id];
        if (r) {
          const tot = n.mins + 60;
          r.dueDate = T.addDays(n.date, Math.floor(tot / 1440));
          r.dueTime = T.hm(tot % 1440);
          r.tgSent = 0; r.notified = 0; r.ts = Date.now();
          stateDirty = true;
        }
        await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'Snoozed 1 hour.' });
      } else if (data === 'shift_study_8pm') {
        const sh = T.updateTodayBlock(S, C, { block_match: 'study', new_start: '20:00', new_end: '21:15' }, n.date);
        if (sh.ok) stateDirty = true;
        await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: sh.ok ? 'Moved to 20:00' : 'Conflict' });
        await tgCall('sendMessage', { chat_id: fromChat, text: sh.ok ? sh.summary : sh.error });
      }
      continue;
    }

    // 2. Text messages
    const msg = u.message;
    if (!msg || !msg.text) continue;
    const chatId = String(msg.chat.id);
    const text = msg.text.trim();

    if (/^\/start\b/i.test(text)) {
      console.log(`Detected TELEGRAM_CHAT_ID: ${chatId} (user: @${(msg.from && msg.from.username) || 'unknown'})`);
      if (!TELEGRAM_CHAT_ID) { tgLog.chatId = chatId; activeChatId = chatId; logDirty = true; }
      if (TELEGRAM_CHAT_ID && chatId !== String(TELEGRAM_CHAT_ID)) continue;
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: [
          `Namaste Aryan. @Vikram_sage_bot is live (chat_id: ${chatId}).`,
          ``,
          `Reply naturally any time:`,
          `• "push study block to 8pm"`,
          `• "remind me tomorrow 11am to submit form"`,
          `• "rebalance my CS229 track"`,
          `• "paste job post: <LinkedIn/X hiring post>"`
        ].join('\n')
      });
      continue;
    }

    if (TELEGRAM_CHAT_ID && chatId !== String(TELEGRAM_CHAT_ID)) {
      console.log(`Ignored message from unauthorized chat_id ${chatId}`);
      continue;
    }
    if (!activeChatId) { activeChatId = chatId; tgLog.chatId = chatId; logDirty = true; }

    // Direct pasted job post handler
    if (/^(?:paste\s+job\s+post|job\s+post|hiring\s+post)\s*:/i.test(text)) {
      const postBody = text.replace(/^(?:paste\s+job\s+post|job\s+post|hiring\s+post)\s*:\s*/i, '');
      const dr = await draftFromPastedPost(postBody, S, n.date);
      if (!dr.ok) {
        await tgCall('sendMessage', { chat_id: chatId, text: `⚠ ${dr.error}` });
      } else {
        dr.draft.tgNotified = Date.now();
        stateDirty = true;
        await tgCall('sendMessage', {
          chat_id: chatId,
          text: formatOutreachCard(dr.draft),
          reply_markup: {
            inline_keyboard: [[
              { text: 'Approve & Send', callback_data: `out_approve:${dr.draft.id}` },
              { text: 'Skip', callback_data: `out_skip:${dr.draft.id}` }
            ]]
          }
        });
      }
      continue;
    }

    // Natural-language assistant via Groq tool calling
    if (!GROQ_API_KEY) {
      await tgCall('sendMessage', { chat_id: chatId, text: 'Set GROQ_API_KEY in environment secrets to enable natural-language tool calls.' });
      continue;
    }
    try {
      const turn = await CP.runAssistantTurn({
        apiKey: GROQ_API_KEY,
        model: 'openai/gpt-oss-20b',
        messages: [{ role: 'user', content: text }],
        env: { S, C, today: n.date, hmNow: n.hm, nowMins: n.mins }
      });
      if (turn.mutated) stateDirty = true;
      const badgeLine = (turn.badges && turn.badges.length) ? `\n\n${turn.badges.join(' · ')}` : '';
      await tgCall('sendMessage', { chat_id: chatId, text: (turn.reply + badgeLine).slice(0, 4000) });
    } catch (e) {
      await tgCall('sendMessage', { chat_id: chatId, text: `Assistant error: ${e.message}` });
    }
  }

  return { stateDirty, logDirty, chatId: activeChatId };
}

async function sendProactivePushes(S, tgLog, n, chatId) {
  if (!TELEGRAM_BOT_TOKEN || !chatId) return { stateDirty: false, logDirty: false };
  let stateDirty = false, logDirty = false;
  T.ensureSeedTracks(S, n.date);

  // 1. Morning plan briefing (once per IST date after wake-up time)
  const blocks = C.blocksOf(S.settings, n.date);
  const wakeMins = C.wakeOf(blocks);
  if (n.mins >= wakeMins && n.mins <= wakeMins + 240 && tgLog.morningDate !== n.date) {
    const q = T.todayStudyQueue(S, n.date);
    const rems = T.listReminders(S, n.date, n.mins, false).filter(r => r.dueDate <= n.date);
    const pendingOut = T.listOutreachQueue(S, 'pending_approval').length;
    const lines = [
      `☀ Morning plan · ${n.date} (${C.SCHEDULES[C.dayTypeOf(S.settings, n.date)].name.split(' (')[0]})`,
      ``,
      q.queue.length ? `Study blocks today:\n` + q.queue.map(x => `• [${x.shortTrack}] ${x.title} (${x.estMins}m)`).join('\n') : `• All active track items caught up.`,
      q.overdueCount ? '\nReply "rebalance week" for a fresh schedule.' : '',
      rems.length ? `\nReminders today:\n` + rems.map(r => `• ${r.dueTime} — ${r.text}`).join('\n') : '',
      pendingOut ? `\n✉ ${pendingOut} internship outreach draft(s) waiting approval.` : ''
    ].filter(Boolean).join('\n');
    await tgCall('sendMessage', { chat_id: chatId, text: lines });
    tgLog.morningDate = n.date;
    logDirty = true;
  }

  // 2. Due reminders
  const dueRems = T.listReminders(S, n.date, n.mins, false).filter(r => r.isDue && !S.reminders[r.id].tgSent);
  for (const r of dueRems) {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `⏰ Reminder (${r.dueTime} IST)\n${r.text}`,
      reply_markup: {
        inline_keyboard: [[
          { text: '✓ Done', callback_data: `rem_done:${r.id}` },
          { text: 'Snooze 1h', callback_data: `rem_snooze:${r.id}` }
        ]]
      }
    });
    S.reminders[r.id].tgSent = Date.now();
    S.reminders[r.id].ts = Date.now();
    stateDirty = true;
  }

  // 3. Missed deep-work nudge (once per day around 11:15+ shifted by wake-up)
  const off = wakeMins - 300;
  const deepCheckMin = 675 + off; // 11:15 AM default
  const deep1Done = !!(S.days && S.days[n.date] && S.days[n.date].items && S.days[n.date].items.deep1 && S.days[n.date].items.deep1.v);
  const fMins = (S.focus || []).filter(f => f.d === n.date && f.kind === 'study').reduce((a, f) => a + (f.mins || 0), 0);
  if (C.dayTypeOf(S.settings, n.date) !== 'sunday' && n.mins >= deepCheckMin && n.mins <= deepCheckMin + 120 && !deep1Done && fMins < 25 && tgLog.deepNudgeDate !== n.date) {
    const q0 = T.todayStudyQueue(S, n.date).queue[0];
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `Deep study block 1 isn't logged yet${q0 ? ` (up next: ${q0.shortTrack} — ${q0.title})` : ''}. Start a 25-min timer now or shift the block to evening?`,
      reply_markup: {
        inline_keyboard: [[{ text: 'Move study block to 20:00', callback_data: 'shift_study_8pm' }]]
      }
    });
    tgLog.deepNudgeDate = n.date;
    logDirty = true;
  }

  // 4. Pending outreach drafts needing inline HITL approval buttons
  const unnotifiedDrafts = T.listOutreachQueue(S, 'pending_approval').filter(d => !d.tgNotified).slice(0, 3);
  for (const d of unnotifiedDrafts) {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: formatOutreachCard(d),
      reply_markup: {
        inline_keyboard: [[
          { text: 'Approve & Send', callback_data: `out_approve:${d.id}` },
          { text: 'Skip', callback_data: `out_skip:${d.id}` }
        ]]
      }
    });
    S.outreachQueue[d.id].tgNotified = Date.now();
    S.outreachQueue[d.id].ts = Date.now();
    stateDirty = true;
  }

  return { stateDirty, logDirty };
}

async function runCycle() {
  if (!TELEGRAM_BOT_TOKEN) {
    console.log('TELEGRAM_BOT_TOKEN not set — skipping Telegram cycle.');
    return;
  }
  const n = nowIST();
  if (IS_DRY) {
    const me = await tgCall('getMe');
    if (me && me.ok) console.log(`Verified Telegram bot: @${me.result.username} (id: ${me.result.id})`);
  }
  const stObj = await loadRemoteOrLocal('state.json', defaultState(n.date));
  const S = stObj.json || defaultState(n.date);
  T.ensureContainers(S);
  T.ensureSeedTracks(S, n.date);

  const logObj = await loadRemoteOrLocal('tg-log.json', { offset: 0, chatId: TELEGRAM_CHAT_ID || '' });
  const tgLog = logObj.json || { offset: 0, chatId: TELEGRAM_CHAT_ID || '' };

  const uRes = await processUpdates(S, tgLog, n);
  const pRes = await sendProactivePushes(S, tgLog, n, uRes.chatId);

  if (uRes.stateDirty || pRes.stateDirty) {
    await saveRemoteOrLocal('state.json', S, stObj.sha, stObj.remote, 'vikram telegram state update');
  }
  if (uRes.logDirty || pRes.logDirty) {
    await saveRemoteOrLocal('tg-log.json', tgLog, logObj.sha, logObj.remote, 'vikram telegram offset');
  }
  console.log(`[${n.date} ${n.hm} IST] Telegram cycle ok (chat_id: ${uRes.chatId || 'awaiting /start'}, dirty: ${uRes.stateDirty || pRes.stateDirty})`);
}

(async () => {
  if (IS_DAEMON) {
    console.log('Starting VIKRAM Telegram daemon (@Vikram_sage_bot)…');
    while (true) {
      try { await runCycle(); } catch (e) { console.error('Daemon cycle error:', e.message); }
      await new Promise(r => setTimeout(r, 4000));
    }
  } else {
    await runCycle();
  }
})().catch(e => {
  console.error('Telegram assistant failed:', e.message);
  process.exit(1);
});
