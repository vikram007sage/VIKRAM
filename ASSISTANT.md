# Connect Vikram

[Open the app](https://vikram007sage.github.io/VIKRAM/) and choose **Change my plan**. Try **plan**, **move study to 20:00** or **remind me at 18:00 to read a chapter**. These commands run locally. The planner uses India time. Review a shifted block for overlap with other commitments.

## Optional AI

Open **AI connections** inside chat. Select a provider, enter its key and save. Repeat for any backup you want. The order is Groq, OpenAI, then Gemini. The model picker applies to Groq. If a call fails, the next configured provider receives the conversation and planner context. Account limits and charges apply. Remove a provider here to stop using it. Browser AI keys use session storage. Existing saved provider keys move to the current tab when the new app loads. Remove keys in AI connections when finished, especially if you restore browser sessions. Use a personal device. A browser key cannot power a background worker.

## Telegram while the app is closed

1. Use More to sync with your **private** GitHub data repository. Confirm that your current plan appears in state.json. Never point sync at a public repository.
2. Start your bot in a private Telegram chat. Use the bot token from BotFather and your own numeric private chat ID. Use a bot dedicated to this worker, with no webhook or other polling process.
3. In [Actions secrets](https://github.com/vikram007sage/VIKRAM/settings/secrets/actions) set **DATA_TOKEN** (fine-grained, Contents read/write only on the private data repository), **TELEGRAM_BOT_TOKEN** and **TELEGRAM_CHAT_ID**. The default data repository is vikram007sage/vikram-data. Set **DATA_REPO** to override. Never paste these into a commit, an issue or assistant chat.
4. For free-form chat add one or more worker secrets named GROQ_API_KEY, OPENAI_API_KEY or GEMINI_API_KEY. The same fallback order applies. Six recent chat messages are kept in tg-log.json in the private repository. Git history can retain older content.
5. [Run the workflow](https://github.com/vikram007sage/VIKRAM/actions/workflows/nudges.yml) on main after configuring. A running shift keeps its original settings until replaced. Send **/plan** and try a reminder two minutes ahead. The worker checks about every 40 seconds during a healthy shift. GitHub scheduling can delay it. The morning plan is due once in the four hours after scheduled wake-up.

## Checks

Run `npm ci --ignore-scripts` then `node --test evals/*.test.cjs`. Telegram, provider failures and SMTP use simulated responses. No live email is sent.

## Personal delivery

The scheduled worker runs Telegram and a Monday email report for the configured Gmail account. The personal report works without web push. Telegram polling starts only when both bot settings exist. Hiring scans, draft notifications, outreach delivery and partner email are disabled in the deployed workflow. The Telegram process receives no SMTP credentials.

For Gmail, use SMTP_USER and SMTP_PASS in Actions secrets. Use a dedicated Google app password. Run the manual Gmail check to authenticate. Only check the send option if you want one message to the same address. Authentication alone does not prove inbox delivery.

For Telegram, use a bot you own. The private pairing tool does not require you to share credentials in chat. Once connected, send /plan. Then try “I only have 25 minutes today” and set a reminder a few minutes ahead in IST. Reopen the app and sync to check that your change persisted. No model key is needed for these commands.
