# VIKRAM maintenance guide

Version 2.1.0 · written 16 November 2026 · for Aryan, or for anyone (including a future Claude session) who has to fix VIKRAM without having built it.

**How to use this guide.** Find the symptom in section 2 and follow the fix. If you need to change something, section 4 says which file holds it. Sections 5 to 8 explain how the parts connect, so a fix in one place does not break another.

---

## 1. The system in one page

VIKRAM is a website with no server of its own. It has four parts.

| Part | Where it lives | What it does |
|---|---|---|
| **The app** | Public GitHub repo `vikram007sage/VIKRAM`, served by GitHub Pages at `https://vikram007sage.github.io/VIKRAM/` | Everything you see. Plain HTML, CSS and JavaScript. No build step, no framework. |
| **Your data** | Browser storage on each device, plus one file `state.json` in the private repo `vikram-data` | Ticks, tasks, focus sessions, settings, timetable, stories read. |
| **The reminder robot** | GitHub Action `.github/workflows/nudges.yml` in the app repo, running `push/send.js` | Reads `state.json`, sends push notifications, refreshes the phone widgets, sends the weekly email. |
| **Outside services** | Wikipedia, Tatoeba, Datamuse, dictionaryapi.dev, Lichess (links), Gmail SMTP | Fresh content and email. All optional: if one is down the app still works. |

```
 Phone / laptop browser                         GitHub
┌──────────────────────────┐   sync (token)   ┌────────────────────────────┐
│ index.html + js/*.js     │◄────────────────►│ vikram-data (private)      │
│ localStorage             │                  │  state.json                │
│  vikram_state_v1         │                  │  push-log.json             │
│ service worker (sw.js)   │                  │  snapshots/YYYY-MM-DD.json │
└───────▲──────────────────┘                  └───────────▲────────────────┘
        │ web push                                        │ reads state, writes log
        │                                     ┌───────────┴────────────────┐
        └─────────────────────────────────────│ VIKRAM repo (public)       │
                                              │  GitHub Pages = the app    │
                                              │  Action nudges.yml         │
                                              │   → node push/send.js      │
                                              └────────────────────────────┘
```

**The copy on the PC** (`HARD SKILLS/VIKRAM/`) is a backup of the code plus two private things that are never uploaded: `js/personal.js` and `_PRIVATE_DO_NOT_UPLOAD/` (which holds `vapid-keys.txt`). It is not a git folder.

---

## 2. Something is wrong: symptom → cause → fix

Start with **More → System health → Check now** in the app. It tests sync, push, the reminder robot, the weekly email, storage and snapshots, and names what failed.

### Reminders and widgets

| Symptom | Likely cause | Fix |
|---|---|---|
| No reminders on any device | The Action stopped | GitHub → VIKRAM repo → **Actions** → "VIKRAM nudges". If it says disabled, click **Enable workflow**, then **Run workflow**. See 6.2. |
| Action runs but fails (red ✗) | `DATA_TOKEN` expired or wrong | Make a new fine-grained token (section 7.1) and update the `DATA_TOKEN` secret. |
| Action is green but nothing arrives | This device is not subscribed, or the subscription died | In the app: More → **Enable push on this device**, then wait for a sync. On Android also check that Chrome/VIKRAM notifications are allowed and battery saver is not blocking Chrome. |
| Reminders arrive late | Normal up to about 5 minutes (the robot checks every 5 minutes) | Nothing. For exact alarms use More → Calendar alarms. |
| Reminders come at the old times after a schedule change | The robot reads `state.json`; the phone has not synced | Open the app once online (sync dot green). Changes apply within about 5 minutes. |
| Phone widgets (pinned notifications) missing | Swiped away, or toggles off, or notifications not allowed | They return at the next block start. Check More → Phone widgets toggles. "Show them now" forces them. |
| "Done ✓" on the widget does nothing | That habit needs proof (timer or activity) in strict mode | Open the app and use the timer, or switch strict mode off in More (Accountability settings). |
| Weekly email never arrives | `SMTP_USER` / `SMTP_PASS` secrets missing, or the Gmail app password was revoked (it dies when the Google password changes) | Section 7.3. |

### App and data

| Symptom | Likely cause | Fix |
|---|---|---|
| App shows an old version after an update | The service worker serves the cached copy first | Open the app, close it fully, open again. If still old: browser → Site settings → Clear storage for the site **only after** checking that sync is green (your data is then pulled back from `vikram-data`). |
| Blank or broken page after a code change | JavaScript error | Open on a laptop, press F12 → Console, read the red line: it names the file and line. Revert the last commit if needed (section 9.4). |
| Sync dot red, "GitHub 401" | Token expired | Section 7.1, then More → Sync → paste new token → Save & sync now. Do it on every device. |
| Sync dot red, "GitHub 404" | Wrong username or repo name in More → Sync, or the token does not cover `vikram-data` | Fix the fields; recreate the token with access to that repo. |
| Sync dot red, "GitHub write 409/422" repeatedly | Two devices writing at once; it retries three times | Usually clears on the next sync. If stuck, press Save & sync now on one device, then the other. |
| Data looks wrong or lost on one device | That device has not synced, or a bad merge | Open the other device and sync. Worst case restore a snapshot (section 9.3). |
| "Storage" turns red in System health | `state.json` is near the browser's ~5 MB limit (expected after several years) | More → Backup → Export. Then ask Claude to "archive old VIKRAM days" (section 10). |
| Wrong day type (class day shown on a holiday) | The calendar cannot know holidays | More → Schedule → "Today is a…" → pick the type. It applies to that date only. |
| Class timetable not applied | Date is outside the term dates, or that weekday has no classes, or today has a "today only" schedule | More → Schedule → Class timetable: check dates and the weekday. In Schedule, tap "Go back to the usual day" if shown. |

### Content

| Symptom | Likely cause | Fix |
|---|---|---|
| Feed shows only built-in cards | Offline, or Wikipedia/Tatoeba/Datamuse not answering | Nothing to fix; live cards return when the service does. Built-in cards never run out because they loop. |
| "Endless history" says it needs internet | Building a new series calls Wikipedia | Go online. The three most recent series are kept for offline. |
| French live sentences stopped for good | Tatoeba changed its API (the URL contains `/unstable/`) | Edit the URL in `js/live.js` (search `tatoeba`). The built-in French course is unaffected. |
| Dictionary pop-up on a selected word stopped | dictionaryapi.dev is down or gone | Edit or remove the call in `js/extras.js`. |
| A note page 404s | File renamed without updating the list | `js/content.js` → `MODULES` holds each note's path; `sw.js` → `CORE` lists files cached for offline. Keep both in step. |

---

## 3. Things that need a human, with dates

| What | When | How |
|---|---|---|
| GitHub fine-grained token (used by the app for sync and by the Action as `DATA_TOKEN`) | Expires on the date you chose (max 1 year). GitHub emails a warning. | Section 7.1 |
| Gmail app password (weekly email) | Dies when the Google password changes | Section 7.3 |
| Class timetable | Every semester | More → Schedule → Class timetable: new dates and classes |
| Season of life | When life changes (job, travel, exam prep) | More → Season. Can be scheduled ahead by date. |
| GitHub Action runtime pieces (`actions/checkout@v4`, `actions/setup-node@v4`) | When GitHub retires a version (it shows warnings in the run log first, months ahead) | Edit the version numbers in `.github/workflows/nudges.yml` |
| Phone change | Any time | Install the app, More → Sync (same three values), More → Enable push. Data comes down from `vikram-data`. |

---

## 4. File map: where everything lives

### 4.1 Top level

| File | Role |
|---|---|
| `index.html` | The one page. Header, 7-tab bar, and the `<script>` list. **Load order matters:** `config.js`, `content.js`, data files, extension modules (`gita`, `live`, `seasons`, `desk`, `extras`, `schedule`, `widget`), and `app.js` last. |
| `widget.html` | Small stand-alone page for the phone (Now / Tasks). Loads only `config.js` and `content.js`. |
| `sw.js` | Service worker: offline cache (`CORE` list, `VERSION`), shows push notifications, handles notification buttons. **Bump `VERSION` on every release.** |
| `manifest.webmanifest` | Install name, icon, colours, long-press shortcuts (Now, Tasks, Focus, Gita). |
| `css/app.css` | All styling. Newer features are appended at the bottom under dated comments. |
| `package.json` | Only for the Action: `web-push` and `nodemailer`. |
| `README.md`, `SETUP.md`, `docs/PRD.*`, `docs/MAINTENANCE.*` | Documentation. |

### 4.2 `js/` core

| File | What it holds | Change it when |
|---|---|---|
| `config.js` | Version, VAPID public key, data file name, time zone | Releasing; changing time zone |
| `content.js` | **All plan data and the shared day engine.** Schedules (`SCHEDULES`), habits (`HABITS`), roadmap (`MODULES`, `PHASES`, `TASKS`), feed cards (`FEED`), nag lines (`NAG`), seasons (`SEASONS`), and the engine (`START`, `blocksOf`, `dayTypeOf`, `ttOn`, `weave`, `activeItems`, `score`, `tasksFor`, `currentBlock`, `label`, `wakeOf`, `phaseAt`, `dayView`, `widgetText`). Used by the browser **and** by Node (`push/send.js`). | Changing default schedules, habits, tasks, dates, or how a day is computed |
| `app.js` | The app shell: state load/save, merge, views (Today, Prep, Feed/Reels, Life, More, Learn, Review, Resources), practice/quiz/cards UI, focus timer, pledge, weekly review, stories player, endless stories, outreach UI, calendar file, sync, push subscribe, boot. One big closure; modules talk to it through `VK_EXT.kit`. | Changing a screen or core behaviour |

### 4.3 `js/` extension modules (each registers itself on `window.VK_EXT`)

| File | Feature | State it writes |
|---|---|---|
| `schedule.js` | Schedule editor (`#schedule`) and class timetable (`#timetable`) | `settings.blocks`, `settings.dayBlocks`, `settings.dayType`, `settings.timetable` |
| `widget.js` | Phone widgets (pinned notifications), System health | `settings.widget`; device-only `vikram_health` |
| `seasons.js` | Seasons of life, custom habits and goals | `settings.seasonPlan`, `my` |
| `gita.js` | Gita tab, verse of the day, opening photo screen | `gita` |
| `live.js` | Live cards from Wikipedia, Tatoeba, Datamuse; explorer; endless drills | `live`; device-only `vikram_live` |
| `desk.js` | Writing desk, wisdom shelf, search, `go-tab` action, `?go=focus` | `essays`, `wis` |
| `extras.js` | Year in VIKRAM, select-a-word dictionary | none / `live.words` |

### 4.4 `js/` data files (content only)

`practice.js` (question generators) · `cards.js` (flashcards) · `library.js` (history texts index) · `french.js` · `chess.js`, `chess_puzzles.js` · `words.js` · `stories.js` (series catalogue), `story_img.js` (image credits), `land.js` (map outlines) · `resources.js` · `companies.js`, `outreach.js` (outreach data and templates) · `personal.js` (**private, PC only, never upload**).

### 4.5 Content folders

| Folder | Contents |
|---|---|
| `notes/` | The 32 study notes as stand-alone HTML. Built by `tools/build_note.py` from `tools/bodies/<CODE>.body.html`. |
| `stories/` | Hand-written series (`alexander.js` …) and `img/`. Loaded on demand. |
| `library/` | Original history texts, loaded on demand. |
| `gita/` | `c1..c18.js` verses, `x1..x18.js` plain-word explanations, `img/` photos. |
| `wisdom/` | Dhammapada, Meditations. |
| `icons/` | App icons. |
| `tools/` | Build scripts (Python). Not needed at run time. |

### 4.6 Server side

| File | Role |
|---|---|
| `.github/workflows/nudges.yml` | The reminder robot's shift loop and self-restart (section 6.2). On the PC a copy is kept at `VIKRAM/workflow/nudges.yml`. |
| `push/send.js` | One pass: read `state.json`, work out what is due, send pushes, widget updates and emails, write `push-log.json`. |
| `push/report.js` | Builds the Monday self-report email. |

---

## 5. How the main features flow

### 5.1 A day (the most important chain)

1. `C.dayTypeOf(settings, date)` decides the day type: a manual choice for that date → class timetable (class day if that weekday has classes inside the term, study day if not) → the season's default rule.
2. `C.blocksOf(settings, date)` returns the blocks: a "today only" list → your edited list for that type → the default. On class days with a timetable it runs `C.weave`, which removes the "Classes"/"Lab" placeholders, inserts the real classes, trims other blocks around them and fills gaps with free slots.
3. `C.activeItems(S, date)` reads the habit ids on those blocks, drops hidden ones, adds your custom habits, and applies minimum/comeback mode.
4. `C.score`, `C.tasksFor`, `C.currentBlock`, `C.widgetText` are built on those.

The app, `push/send.js` and `widget.html` all call these same functions. **If you change how a day works, change it in `content.js` only.**

### 5.2 Plan start and after the plan

`C.START` (`2026-12-01`) is when the roadmap, streak, comeback mode and reminders begin. Before it, Today works as a warm-up. `C.DAY1` (`2027-12-01`) is placement day; 45 days after it `C.planOver` turns true and dated roadmap tasks stop appearing. Nothing else has an end date.

### 5.3 Sync

`Sync.now()` in `app.js`: GET `state.json` → `merge(remote, local)` → PUT. Merge rule: any object with a `ts` field is one unit and the newer wins; other objects merge key by key; arrays merge by `id`. **Every saved setting must therefore carry `ts`.** Once a week it also writes `snapshots/<Monday>.json`.

### 5.4 Reminders

`push/send.js → nudgesFor()`: one nudge per block that has `nudge` text and is not `mute`; "smart" nudges with conditions, whose times shift with your wake-up time; the Gita verse; widget refreshes at every block start. It sends anything due since the last pass (never older than 60 minutes) to every subscription in `state.subs`.

### 5.5 Feed and endless stories

`Reels` in `app.js` builds cards in a fixed 12-step rhythm from built-in pools and from `VK_EXT.liveTake()` (`live.js`). Stories: bundled series first; `Endless` (in `app.js`) turns any Wikipedia article into a series (`wikiBuild`), suggests 150 starting topics (`WTOPICS`) and related topics after each one. Series ids start with `w:`.

---

## 6. Connections and secrets

### 6.1 Where each secret is

| Secret | Stored in | Used by |
|---|---|---|
| GitHub fine-grained token (Contents read/write on `vikram-data`) | Each device's browser (More → Sync) **and** Action secret `DATA_TOKEN` | Sync; the robot |
| `DATA_REPO` (`vikram007sage/vikram-data`) | Action secret | The robot |
| `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT` | Action secrets; originals in `_PRIVATE_DO_NOT_UPLOAD/vapid-keys.txt` on the PC; public key also in `js/config.js` | Web push. **If these change, every device must press Enable push again.** |
| `SMTP_USER`, `SMTP_PASS` (Gmail address and app password), optional `MY_EMAIL`, `PARTNER_EMAIL`, `PARTNER_NAME` | Action secrets | Weekly emails |

Action secrets: VIKRAM repo → Settings → Secrets and variables → Actions.

### 6.2 The reminder robot's loop

GitHub runs "every 15 minutes" schedules for small repos only every few hours (measured in November 2026: about every 6 hours). So `nudges.yml` works in **shifts**: one run checks every 5 minutes for about 5 hours 20 minutes, then starts the next run itself (`gh workflow run`). The `schedule:` lines are only a safety net that restarts the chain. `concurrency` guarantees one shift at a time; a waiting run is normal. A keep-alive commit is made when the repo has had no commit for 25 days, because GitHub pauses schedules after 60 quiet days.

If GitHub ever objects to an always-on job, the alternative is a free outside scheduler (for example cron-job.org) calling GitHub's "run workflow" API every 10 minutes, with the loop reduced to a single pass.

### 6.3 Outside services

| Service | Used for | File | If it dies |
|---|---|---|---|
| en.wikipedia.org API | Live feed cards, explorer, on this day, news, endless stories | `live.js`, `app.js` (`WAPI`) | Built-in content only |
| api.tatoeba.org | Live French sentences | `live.js` | Built-in French only |
| api.datamuse.com | New English words | `live.js` | Built-in words only |
| api.dictionaryapi.dev | Select-a-word meaning | `extras.js` | Feature silent |
| api.github.com | Sync, health check, widget page | `app.js`, `widget.js`, `widget.html` | No sync; data stays on device |
| Gmail SMTP | Emails | `push/send.js` | No emails |

---

## 7. Renewing things

### 7.1 New GitHub token
GitHub → photo → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate. Repository access: only `vikram-data`. Permissions: Contents → Read and write. Longest expiry. Then: (a) every device: More → Sync → paste → Save & sync now; (b) VIKRAM repo → Settings → Secrets → Actions → `DATA_TOKEN` → update.

### 7.2 New push keys (only if the VAPID private key is lost)
On a computer with Node: `npx web-push generate-vapid-keys`. Put the public key in `js/config.js` and both in the Action secrets. Every device: More → Enable push.

### 7.3 Weekly email
Google Account → Security → 2-Step Verification → App passwords → create one. Set `SMTP_USER` (the Gmail address) and `SMTP_PASS` (the 16 characters). Optional `MY_EMAIL` to send elsewhere.

---

## 8. State reference (`state.json`)

| Key | Meaning |
|---|---|
| `days[YYYY-MM-DD]` | `items{habit:{v,ts,src}}`, `journal`, `pledge`, `minimum`, `firstSeen`, `urges`, `cards`, `st` (story cards), `fq` (feed questions), `lv`, `gv`, `wr` |
| `tasks`, `taskDue` | Roadmap and custom goal ticks; moved due dates |
| `focus[]`, `math[]`, `practice[]`, `sent[]` | Logs (arrays merged by `id`) |
| `settings` | `blocks[type]`, `dayBlocks[date]`, `dayType[date]`, `timetable`, `seasonPlan`, `widget`, `strict`, `stake`, `targets`, `out` |
| `my` | Custom `habits`, `tasks`, hidden habits `off` |
| `stories` | Progress per series (`w:Title` = Wikipedia series) |
| `srs`, `lib`, `fr`, `chess`, `wd`, `gita`, `live`, `essays`, `wis`, `books`, `writing`, `reviews`, `stakes` | Learning and reflection progress |
| `contacts`, `coState` | Outreach CRM |
| `subs` | Push subscriptions per device |
| `comeback`, `nag`, `focusAway`, `profile`, `firstUse` | Status |

Device-only (localStorage): `vikram_state_v1` (the state), `vikram_sync_v1` (token), `vikram_device_v1`, `vikram_theme`, `vikram_feed_n`, `vikram_feed_s`, `vikram_live`, `vikram_wst` (saved endless stories), `vikram_snap`, `vikram_health`, `vikram_focus_live`, `vikram_votd`.

Data repo files: `state.json`, `push-log.json` (`lastRun`, `sent`, `weeklySent`, `selfSent`, `silentSent`, `dead`), `snapshots/`.

---

## 9. Making a change safely

### 9.1 Test before publishing
Serve the folder (`python3 -m http.server 8765`) and open `http://localhost:8765/?date=2027-01-11&time=09:10&test=1#today`. `date` and `time` pretend it is that moment; `test=1` lets ticks save in that browser only. Try a date before 1 Dec 2026, a class day, a Sunday and a date in 2029.
Server pass without sending anything: `DRY_RUN=1 STATE_FILE=some-state.json NOW=2026-12-03T00:36:00Z DATA_REPO=x/y node push/send.js` (it will try to read `push-log.json` from GitHub; a 401 there is expected without a token).

### 9.2 Release checklist
1. Syntax: `node --check js/app.js` (and any file touched).
2. New file? Add it to `index.html` (before `app.js`) and to `CORE` in `sw.js`.
3. Bump `version` in `js/config.js` and `VERSION` in `sw.js`.
4. Commit and push to `main`. Pages updates in about a minute; the robot picks up new code within 5 minutes.
5. Copy changed files to `HARD SKILLS/VIKRAM/` on the PC. Never upload `js/personal.js` or `_PRIVATE_DO_NOT_UPLOAD/`.

### 9.3 Restore data from a snapshot
`vikram-data` repo → `snapshots/` → open the week you want → Download raw file. In the app: More → Backup → Import. Import **merges** (newer entries win); it does not erase. To roll back completely, first replace `state.json` in the repo with the snapshot's content, then on each device clear the site's storage and set up Sync again.

### 9.4 Undo a bad release
GitHub → VIKRAM repo → Commits → find the last good one → on the bad commit choose Revert (or ask Claude: "revert VIKRAM to commit X"). Bump `VERSION` in `sw.js` so phones fetch the reverted files.

### 9.5 Rules that keep it working
- Do not remove features; add or extend.
- Outreach files are deliberately unchanged.
- Dates of the plan live in `content.js`; never hardcode a date in a view.
- Anything saved under `settings` or `my` needs a `ts`.
- All external calls must fail silently.

---

## 10. Known limits

- **Not a native app.** No true home-screen widget; pinned notifications and `widget.html` stand in.
- **Reminder timing** depends on GitHub Actions; up to about 5 minutes late, and a run can die. The chain restarts itself and System health reports a stall.
- **Storage** grows roughly half a megabyte a year; browsers allow about 5 MB. No automatic archive exists yet. When System health warns, old `days` entries need moving to an archive file.
- **Tokens and passwords expire**; only a person can renew them.
- **Endless stories and live cards** quote Wikipedia and others as they are; they are not fact-checked by VIKRAM.
- **Holidays** are not known to the calendar; use "Today is a…".
- **The always-on Action** uses GitHub's free minutes for public repos. If GitHub changes that policy, use the outside-scheduler option in 6.2.

---

## 11. Asking Claude for help later

Give it this guide and say what you see. Useful openers:
- "VIKRAM System health shows X in red. Here is MAINTENANCE.md."
- "Change the default class-day evening in VIKRAM" (it will edit `SCHEDULES` in `js/content.js`).
- "Archive VIKRAM days older than two years" (storage limit).

The project files `claude/PROGRESS.md` and `claude/CONTEXT.md` hold the build history and decisions.
