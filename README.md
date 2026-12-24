# VIKRAM

**3.3.1** · Run `npm ci --ignore-scripts`, then `node --test evals/*.test.cjs`. AI provider keys now last for the tab session. The optional email reader uses plain text only. Private sync and notifications require separate setup.

[Open the planner](https://vikram007sage.github.io/VIKRAM/) · [Case study](https://vikram-aryanrajak.vercel.app/)

## My plan changed. What do I do now?

I built Vikram to plan study blocks around changing goals, keep track of reminders and review my week. Open Today and choose **Change my plan**. Type **plan**. Try **remind me at 18:00 to read a chapter**. Open Weekly review to compare your study time with the same days last week.

[Connect optional AI providers and Telegram](ASSISTANT.md). The background worker requires private sync and credentials. The planner works without them.

## When I only have 25 minutes

Open Today and enter the time left, or type “I only have 25 minutes today” in Ask. The planner uses scheduled prep blocks and removes overlaps with fixed activities. A daily limit can reduce that time. Add study blocks in Schedule to increase it.

Preview the next seven days before rebalancing. Deadlines come first. For equal deadlines, high priority goes first. A session can cover part of a longer lesson. Logging that part reduces the work left without adding time to the focus timer. Rebalance updates dates for items that fit and leaves target deadlines alone.

Weekly review compares the same elapsed weekdays, shows completed lessons and partial work, and carries forward your last saved change. Use the suggestion or write your own. Missing timer history can mean work went unrecorded.

Run `node --test evals/*.test.cjs` for planning, assistant and feed checks.

## Did I come back to study?

Open [Weekly review](https://vikram007sage.github.io/VIKRAM/#review). Version 3.0.2 separates days when Today opened from days with recorded study time. Download the week to compare visits, sessions and minutes. The CSV omits journal text and task names. Missing history is ambiguous. No public retention improvement is claimed.

## Returning after a gap

I stopped using my own study planner after a few days. The same reading cards kept coming back. In 3.0.1 I changed how the app picks material for breaks and how it responds when feeds are slow.

Try a study timer, switch to a break and save a link. Change your preferred topics and revisit the feed. The local fallback also works without a network connection once the app is cached.

Run `node --test evals/break.test.cjs` for six checks covering preferences, repeat reads, latency, offline use, outages and quiz exclusion. Whether this changes return frequency still needs a usage study.

## Features

Aryan's personal assistant for placements and life: an offline-first PWA for phone + laptop.

- **Today:** time-blocked day (5:00 → 21:00), checklist, score, streaks, comeback mode
- **Prep:** dated roadmap to Day 1 (1 Dec 2027), notes library, practice engine, flashcards
- **Feed:** history Stories instead of reels (8 series: Alexander, Mughals, India's freedom struggle, Greek myths, Europe, Germany 1918–39, WWII, Cold War), plus one-minute cards (aptitude, quotes, French, chess puzzles)
- **Gita:** the whole Bhagavad Gita as swipe cards, verse of the day, verses by mood, chapter quizzes (text data: github.com/gita/gita)
- **Live layer:** js/live.js pulls endless cards from Wikipedia, Tatoeba and Datamuse; everything falls back to bundled content offline
- **Learn:** history from public-domain originals (with Wikipedia links), English vocabulary, French from zero, chess from zero
- **Accountability:** floating one-tap focus timer with escalating rude notifications if you leave, strict mode (habits tick from evidence), morning pledge, weekly review, partner report, stakes, optional partner emails
- **Go further:** checked free outside resources for every area
- **Life:** why + plan, habit heatmap, writing pad, books
- **Sync:** private GitHub repo · **Notifications:** Web Push via GitHub Actions + calendar alarms

Open `index.html` on the laptop to use it offline right away. See `SETUP.md` to put it on your phone with sync and notifications, and `docs/PRD.md` for the product case study.


Rebuilding generated content: `python3 tools/build_note.py` (notes), `python3 tools/build_library.py <raw_dir>` (history library; raw texts from Project Gutenberg and Wikisource), `python3 tools/build_chess.py <lichess_puzzles.csv>` (puzzles from the CC0 Lichess database).
Stories: card text in `stories/<id>.js`; images via `tools/stories/commons_search.py` + `fetch_images.py` (Wikimedia Commons, licences recorded in `js/story_img.js`); Wikipedia links checked with `tools/stories/check_wiki_links.py`. Map outlines: Natural Earth (public domain) in `js/land.js`.


## v2.0.0 (16 Nov 2026): runs forever, nothing hardcoded
- **No start gate.** Today shows the full layout from any date. The roadmap, streak and reminders begin on 1 Dec 2026 (`C.START`); after Day 1 the app carries on ("Beyond Day 1", weekly targets, seasons).
- **Schedule editor** (More → Schedule, `js/schedule.js`): wake-up, bedtime, every block, reminders, add/remove, today-only or always. One resolver (`C.blocksOf`) feeds Today, proofs, calendar file, widgets and `push/send.js`; smart nudges shift with the wake-up time.
- **Learn** is a bottom tab. **Feed** is a full-screen swipe feed (reels behaviour, Inshorts layout).
- **Phone widgets** (`js/widget.js`, `widget.html`): pinned silent "Day" and "Tasks" notifications refreshed by the server at every block start, a widget page, and Now/Tasks app shortcuts. (Web apps cannot create true home-screen widgets.)
- **Self-care:** System health check every 3 days, weekly snapshots in the data repo (`snapshots/`), self-setting weekly targets, class days for every year.
