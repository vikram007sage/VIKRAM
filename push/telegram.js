/* VIKRAM v3 · 2-Way Proactive Telegram Assistant (@Vikram_sage_bot).
   Runs in GitHub Actions every ~15 min (`node push/telegram.js --once`) OR locally (`node push/telegram.js --once` / `--daemon`).
   Secrets come ONLY from environment variables: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, GROQ_API_KEY, DATA_TOKEN, DATA_REPO, SMTP_USER, SMTP_PASS. */
'use strict';

const outreachEnabled=process.env.ENABLE_OUTREACH==='true';
const Scout=require('./scout.js');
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
  if (IS_DRY && method === 'getUpdates') return {ok:true,result:[]};
  if (IS_DRY && method !== 'getMe') {
    console.log(`[dry-run] Telegram ${method}:`, JSON.stringify(payload).slice(0, 220));
    return { ok: true, result: { message_id: 0 } };
  }
  const r = await fetch(`${TG_API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal:AbortSignal.timeout(15000), body: JSON.stringify(payload || {})
  });
  const j = await r.json().catch(() => ({ ok: false }));
  if (!j.ok && method!=='answerCallbackQuery') throw Error('Telegram '+method+' failed ('+r.status+')');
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

function formatOutreachCard(d){
  return [d.company+' · '+d.role,d.url||d.source,'To '+(d.email||'No published address. Use the application link.'),d.subject,'',d.body].join('\n')
}
function approval(d){
  return 'out_approve:'+d.id+':'+Scout.hash(formatOutreachCard(d))
}
function sendable(d){
  return d && d.status==='pending_approval' && !d.del && d.emailStatus==='published' &&
    /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(d.email) && !/[\r\n]/.test(d.subject) && formatOutreachCard(d).length<=3800
}
// Reserve once before SMTP. A crash afterwards requires checking Sent manually.
async function reserve(id){
  if(IS_DRY || !DATA_TOKEN || !DATA_REPO || process.env.STATE_FILE)return false
  const r=await fetch(GH_API+'delivery/'+Scout.hash(id)+'.json',{method:'PUT',headers:GH_H,
    body:JSON.stringify({message:'Reserve reviewed application',content:Buffer.from(JSON.stringify({at:Date.now()})).toString('base64')})})
  return r.ok
}

async function processUpdates(S, tgLog, n) {
  if (!TELEGRAM_BOT_TOKEN) return { stateDirty: false, logDirty: false, chatId: TELEGRAM_CHAT_ID || tgLog.chatId || '' };
  const offset = Math.max((tgLog.offset || 0) + 1,Number(process.env.TELEGRAM_INITIAL_OFFSET || 0));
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
      if (!TELEGRAM_CHAT_ID || fromChat !== TELEGRAM_CHAT_ID || String(cb.from?.id)!==fromChat || cb.message?.chat?.type!=='private') {
        await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'Unauthorized chat.' });
        continue;
      }
      const data = String(cb.data || '');
      if (!outreachEnabled && data.startsWith('out_')) {
        await tgCall('answerCallbackQuery',{callback_query_id:cb.id,text:'Outreach is paused.'});
        continue;
      }
      if (data.startsWith('out_approve:')) {
        const id = data.split(':')[1];
        const d = S.outreachQueue && S.outreachQueue[id];
        if (!sendable(d) || data!==approval(d) || !SMTP_USER || !SMTP_PASS || !await reserve(id)) {
          await tgCall('answerCallbackQuery',{callback_query_id:cb.id,text:'Not sent. Check draft, settings and Sent before retrying.'});
        } else {
          try {
            const result=await sendEmailViaSmtp(d);
            d.status=result.sent?'sent':'check_delivery';
          } catch { d.status='check_delivery'; }
          d.ts=Date.now();stateDirty=true;
          if(d.status==='sent'){
            S.sent=S.sent||[]; S.sent.push({id:'sent-'+id,cid:'c-'+id,tpl:'scout',d:n.date,ts:d.ts});
          }
          await tgCall('answerCallbackQuery',{callback_query_id:cb.id,text:'Reviewed'});
          await tgCall('sendMessage',{chat_id:fromChat,text:d.status==='sent'?'SMTP accepted the message to '+d.email:'Delivery uncertain. Check Sent. No automatic retry.'});
        }
      } else if (data.startsWith('out_skip:')) {
        const id = data.split(':')[1];
        const d = S.outreachQueue && S.outreachQueue[id];
        if (d && d.status==='pending_approval') { d.status = 'skipped'; d.ts = Date.now(); stateDirty = true; }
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
    if (/^pair-[a-f0-9]{12}$/.test(text)) continue;

    if (!TELEGRAM_CHAT_ID || chatId!==TELEGRAM_CHAT_ID || msg.chat.type!=='private' || String(msg.from?.id)!==chatId)continue;
    const accounts=['Groq','OpenAI','Gemini'].map(provider=>({provider,key:process.env[provider.toUpperCase()+'_API_KEY']})).filter(a=>a.key);
    const command=/^\/start\b/i.test(text)?'plan':text;
    const messages=[...(tgLog.history||[]),{role:'user',content:command}];
    try {
      const turn = await CP.runAssistantTurn({
        accounts,
        model: 'openai/gpt-oss-20b',
        messages,
        env: { S, C, today: n.date, hmNow: n.hm, nowMins: n.mins }
      });
      tgLog.history=[...messages,{role:'assistant',content:turn.reply}].slice(-6);
      if (turn.mutated) stateDirty = true;
      const badgeLine = (turn.badges && turn.badges.length) ? `\n\n${turn.badges.join(' · ')}` : '';
      await tgCall('sendMessage', { chat_id: chatId, text: (turn.reply + badgeLine).slice(0, 4000) });
    } catch (e) {
      await tgCall('sendMessage', { chat_id: chatId, text: 'Could not finish. Try /plan or a timed reminder. Check Today before retrying.' });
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
    const plan=require('../js/assistant.js').local('plan',{S,C,today:n.date,hmNow:n.hm,nowMins:n.mins},T);
    await tgCall('sendMessage',{chat_id:chatId,text:plan.reply});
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
    const q0 = T.todayStudyQueue(S, n.date,n.mins,C).queue[0];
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
  const unnotifiedDrafts = !outreachEnabled ? [] : T.listOutreachQueue(S, 'pending_approval').filter(d => !d.tgNotified).slice(0, 3);
  for (const d of unnotifiedDrafts) {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: formatOutreachCard(d).slice(0,3800), disable_web_page_preview:true,
      reply_markup: {
        inline_keyboard: [[
          ...(sendable(d)&&SMTP_USER&&SMTP_PASS?[{text:'Approve & send',callback_data:approval(d)}]:[]),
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
  if (!process.env.STATE_FILE){
    if(!DATA_TOKEN || !DATA_REPO)throw Error('Missing private sync configuration');
    const repo=await fetch('https://api.github.com/repos/'+DATA_REPO,{headers:GH_H});
    if(!repo.ok || !(await repo.json()).private)throw Error('Private sync repository unavailable');
  }
  const n = nowIST();
  if (IS_DRY) {
    const me = await tgCall('getMe');
    if (me && me.ok) console.log(`Verified Telegram bot: @${me.result.username} (id: ${me.result.id})`);
  }
  const stObj = await loadRemoteOrLocal('state.json', defaultState(n.date));
  if (stObj.remote && !stObj.sha) throw Error('Sync your private plan before starting.');
  const S = stObj.json || defaultState(n.date);
  T.ensureContainers(S);
  C.setPlan(S.settings.seasonPlan);
  T.ensureSeedTracks(S, n.date);

  const logObj = await loadRemoteOrLocal('tg-log.json', { offset: 0, chatId: TELEGRAM_CHAT_ID || '' });
  const tgLog = logObj.json || { offset: 0, chatId: TELEGRAM_CHAT_ID || '' };

  const scanned=!outreachEnabled||IS_DRY?false:await Scout.scan(S);
  if(!TELEGRAM_BOT_TOKEN||!/^\d+$/.test(TELEGRAM_CHAT_ID||'')){
    if(scanned)await saveRemoteOrLocal('state.json',S,stObj.sha,stObj.remote,'Update hiring alerts');
    return;
  }
  const uRes = await processUpdates(S, tgLog, n);
  const pRes = await sendProactivePushes(S, tgLog, n, uRes.chatId);

  if (scanned || uRes.stateDirty || pRes.stateDirty) {
    await saveRemoteOrLocal('state.json', S, stObj.sha, stObj.remote, 'vikram telegram state update');
  }
  if (uRes.logDirty || pRes.logDirty) {
    await saveRemoteOrLocal('tg-log.json', tgLog, logObj.sha, logObj.remote, 'vikram telegram offset');
  }
}
module.exports={sendProactivePushes,processUpdates,sendable,approval,runCycle};
if(require.main===module)(async () => {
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
  console.error('Private worker failed. Check Telegram, private data access and source settings.');
  process.exit(1);
});
