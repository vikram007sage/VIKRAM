# VIKRAM setup

[Open the published app](https://vikram007sage.github.io/VIKRAM/) to plan a day and review a week without connecting any services. For a local copy run `python -m http.server 8974 --bind 127.0.0.1` from a clean checkout and visit http://127.0.0.1:8974/. Browser storage is separate for each origin.

## 1. Optional private sync

Keep the app source and the private data repository separate. For a self-hosted copy, use a clean Git checkout of this public project and create a **private** repository named `vikram-data` with a README. Never upload a working folder with personal files, keys or exported state. Review the existing workflow in `.github/workflows/nudges.yml` before enabling it. The worker is optional.

## 2. GitHub Pages

Use the existing installation or publish your own clean copy from the root of your main branch. Test the HTTPS page before connecting any accounts. Only give a sync token to an installation you trust and control.

## 3. A token for private sync
GitHub → your photo → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate:
- Repository access: **Only select repositories → vikram-data**
- Permissions: **Contents: Read and write**
- Expiration: choose a limited lifetime and set a renewal reminder
Copy the token.

## 4. Connect each device
Open the app (laptop: the GitHub Pages link, not the local file, so push works) → **More → Sync** → your username, `vikram-data`, token → **Save & sync now**. The dot next to VIKRAM turns green.
Do the same on your phone. The laptop's first sync uploads your profile and plan; the phone pulls them.

## 5. Push notifications (the GitHub Action)
`vikram` → Settings → Secrets and variables → Actions → **New repository secret**, add five:
| Name | Value |
|---|---|
| `DATA_TOKEN` | the token from step 3 |
| `DATA_REPO` | `YOUR-USERNAME/vikram-data` |
| `VAPID_PUBLIC` | from `_PRIVATE_DO_NOT_UPLOAD/vapid-keys.txt` |
| `VAPID_PRIVATE` | from the same file |
| `VAPID_SUBJECT` | from the same file |
Then **Actions tab → enable workflows → "VIKRAM nudges" → Run workflow** once.
On the phone: install the app (next step), then **More → Enable push on this device**.
GitHub runs this every 15 minutes, but scheduled runs can arrive a few minutes late, so treat push as the smart layer (check-ins, nap check, minimum-day rescue).

## 6. Install on the phone
- **Android (Chrome):** open the link → ⋮ → **Add to Home screen** (or Install app).
- **iPhone (Safari):** open the link → Share → **Add to Home Screen**. Push on iPhone works only from the installed app (iOS 16.4+).
Put VIKRAM where Instagram was. Move Instagram to the last screen and set a 20-minute daily limit (Digital Wellbeing / Screen Time). Grayscale after 21:00 helps.

## 7. Exact-time alarms (calendar)
**More → Download vikram-alarms.ics** → Google Calendar on the laptop → Settings → **Import & export** → Import into a new calendar called VIKRAM. Every block of the next 62 days gets an alert at its exact start time (5:00 wake, 13:30 lab, 20:45 phone away, 21:00 sleep) on phone and laptop. Re-download once a month (a roadmap task reminds you).

## Updating
Update both the cache version in `sw.js` and the displayed version in `js/config.js`. Reopen the app and confirm the new version before testing.

## Privacy
- Sync commits may retain previous data in Git history. A saved sync token remains accessible to scripts on this origin. Optional chat, mail and bot features send data to the configured services. See [assistant settings](ASSISTANT.md).
- The token can only touch `vikram-data`. If a phone is lost: revoke the token on GitHub and make a new one.

## Your weekly report by email

Every **Monday morning after 5:00** the same GitHub Action emails you a report on the week that just ended: average score against last week, verified focus hours, a day-by-day chart, what the numbers say (best and worst day, when you actually work, habits slipping and holding, a four-week trend), what you finished and learned, and one thing to fix next week. It is built from rules over your own data in `push/report.js`, with no AI and no outside service, so it keeps working without anyone touching it.

It needs two repository secrets (steps 1 and 2 of the partner section below): `SMTP_USER` and `SMTP_PASS`. The report goes to `SMTP_USER` itself. To send it to a different address, add a secret `MY_EMAIL` and add the line `MY_EMAIL: ${{ secrets.MY_EMAIL }}` under `env:` in `.github/workflows/nudges.yml`.

Things that can stop it, and how to avoid them: a Gmail app password stops working if you change your Google password (make a new one and update `SMTP_PASS`); a fine-grained GitHub token for `vikram-data` expires on the date you chose (renew it before it expires); GitHub pauses scheduled workflows in repos with no activity for 60 days (the workflow already keeps itself alive).

## Partner emails (optional, with consent)

The strongest accountability is a person your phone can't silence. Once set up, the GitHub Action that sends your nudges also emails one accountability partner:

- every **Sunday after 21:30**: your week's numbers (average score, verified focus hours, pledges kept, aptitude accuracy, stake owed, your plan for next week);
- whenever you **log nothing for two full days**: a short note asking them to check on you (sent once per quiet spell, after noon on the third day).

Setup (10 minutes, free):

1. Use a Gmail account for sending (your own, or a new one just for VIKRAM). Turn on 2-Step Verification, then create an **App password** (Google Account → Security → App passwords). Copy the 16-character password.
2. In the public `VIKRAM` repo → Settings → Secrets and variables → Actions → New repository secret, add:
   - `SMTP_USER` = the Gmail address
   - `SMTP_PASS` = the app password
   - `PARTNER_EMAIL` = your partner's email
   - `PARTNER_NAME` = their first name
3. Tell your partner they'll get one email a week. Ask them to reply with one line every time.

Remove any of these secrets to switch the emails off. Secrets are never visible in the public repo or the logs.
