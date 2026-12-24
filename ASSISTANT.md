# Connect Vikram

[Open the app](https://vikram007sage.github.io/VIKRAM/) and choose **Change my plan**. Try **plan**, **move study to 20:00** or **remind me at 18:00 to review outreach**. These commands run locally. The planner uses India time. Review a shifted block for overlap with other commitments.

## Optional AI

Open **AI connections** inside chat. Select a provider, enter its key and save. Repeat for any backup you want. The order is Groq, OpenAI, then Gemini. The model picker applies to Groq. If a call fails, the next configured provider receives the conversation and planner context. Account limits and charges apply. Remove a provider here to stop using it. Browser keys live in local storage. Use a personal device. A browser key cannot power a background worker.

## Job alerts without pasting

Open **Outreach** from Today and press **Check jobs now**. Stripe is the initial public Greenhouse board. Replace it with up to six comma-separated board identifiers. Enable the checkbox to repeat every 30 minutes while the app is running. Browser throttling can delay scans.

The screen looks for junior roles in selected fields in India or listed simply as Remote. The location filter applies to employer boards. Matching is based on wording. Read the original requirements, especially eligibility and location. Drafts use a small set of CV and project facts. Edit them before sending. Opening your mail app leaves sending to you. A listing without an application email has a link when available. No addresses are guessed.

## Telegram while the app is closed

1. Use More to sync with your **private** GitHub data repository. Confirm that your current plan appears in state.json. Never point sync at a public repository.
2. Start your bot in a private Telegram chat. Use the bot token from BotFather and your own numeric private chat ID. Use a bot dedicated to this worker, with no webhook or other polling process.
3. In [Actions secrets](https://github.com/vikram007sage/VIKRAM/settings/secrets/actions) set **DATA_TOKEN** (fine-grained, Contents read/write only on the private data repository), **TELEGRAM_BOT_TOKEN** and **TELEGRAM_CHAT_ID**. The default data repository is vikram007sage/vikram-data. Set **DATA_REPO** to override. Never paste these into a commit, an issue or assistant chat.
4. For free-form chat add one or more worker secrets named GROQ_API_KEY, OPENAI_API_KEY or GEMINI_API_KEY. The same fallback order applies. Six recent chat messages are kept in tg-log.json in the private repository. Git history can retain older content.
5. [Run the workflow](https://github.com/vikram007sage/VIKRAM/actions/workflows/nudges.yml) on main after configuring. A running shift keeps its original settings until replaced. Send **/plan** and try a reminder two minutes ahead. The worker checks about every 40 seconds during a healthy shift. GitHub scheduling can delay it. The morning plan is due once in the four hours after scheduled wake-up.

## Background hiring sources and approval

Set **HIRING_BOARDS** in [Actions variables](https://github.com/vikram007sage/VIKRAM/settings/variables/actions) for your preferred employer boards. Defaults to stripe. Worker settings are separate from browser preferences.

To process hiring alerts from Gmail, create the label **Vikram-Hiring** and filter relevant emails there. Use individual alerts with the role in the subject. Configure **SMTP_USER** and **SMTP_PASS** with the Gmail address and app password in Actions secrets. Set the Actions variable **HIRING_LABEL** to **enabled** only if you want the worker to access this mailbox. The app password grants broader access than one label. The worker opens just that label read-only and reads up to 30 recent messages. It checks every 30 minutes. Digests, truncated messages and links without job details may be missed. It does not log into LinkedIn.

Review each draft, address and source. Only a published address with a pending draft can show **Approve & send** in the private chat. Edited content invalidates the old button. SMTP acceptance does not guarantee inbox delivery. If delivery is uncertain, inspect Sent before doing anything else. No automatic retries. No CV attachment is sent.

## Checks

Run `npm ci --ignore-scripts` then `node --test evals/assistant.test.cjs evals/break.test.cjs`. Telegram, provider failures and SMTP use simulated responses. No live email is sent.
