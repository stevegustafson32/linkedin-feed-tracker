# LinkedIn Feed Tracker

A tool that quietly collects your LinkedIn feed every night, stores everything locally on your computer, and gives you a dashboard to browse posts, spot trends, and get ready-to-use post drafts every week.

**No LinkedIn API required. No cloud accounts. Everything stays on your machine.**

---

## What It Does

- Logs into LinkedIn on your behalf each night and saves the posts from your feed
- Stores everything in a local database (your computer only — nothing is uploaded anywhere)
- Gives you a web dashboard to browse posts, search by keyword, and export to CSV
- Generates a weekly insights report every Sunday: top authors, trending topics, what's resonating
- Writes 5 ready-to-use LinkedIn post drafts every week based on what's performing well in your feed

---

## Before You Start

You need two things installed on your computer:

**1. Node.js** (the engine that runs this app)
- Go to [nodejs.org](https://nodejs.org) and download the **LTS** version
- Run the installer — it's just a standard Mac/Windows installer, click through it
- When it's done, open Terminal and type `node --version` — you should see a number like `v20.x.x`

**2. Terminal** (already on your Mac)
- On Mac: press **Command + Space**, type **Terminal**, hit Enter
- You'll see a window with a blinking cursor — that's where you type commands

That's it. You don't need to know how to code.

---

## Installation (Do This Once)

Open Terminal and run each of these commands, one at a time. Copy → paste → hit Enter, wait for it to finish, then do the next one.

**Step 1 — Download the app**
```
git clone https://github.com/stevegustafson32/linkedin-feed-tracker.git
```

**Step 2 — Navigate into the folder**
```
cd linkedin-feed-tracker
```

**Step 3 — Install dependencies** (this downloads the libraries the app needs — takes 1-2 minutes)
```
npm install
```

**Step 4 — Install the browser** (the app uses a hidden browser to log into LinkedIn)
```
npx playwright install chromium
```

**Step 5 — Run first-time setup**
```
npm run setup
```

The setup wizard will:
- Ask for your LinkedIn email and password (stored only on your computer, never sent anywhere)
- Open a real browser window and log you into LinkedIn
- If LinkedIn asks you to verify with a code or CAPTCHA, do it in that window — it's just the normal login process
- Ask what time you want nightly collection to run (default is 10pm)
- Ask where to save weekly reports

Setup takes about 2 minutes. Once it's done, you're ready to go.

---

## Running the App

**To start everything (recommended):**
```
npm start
```

Leave this running in the background. It will:
- Collect your LinkedIn feed automatically every night at the time you set
- Generate a weekly report and 5 post drafts every Sunday evening

**To open the dashboard in your browser:**

Once `npm start` is running, open your browser and go to: **http://localhost:3742**

The dashboard has 5 tabs:
- **Feed** — browse every post collected, search by keyword, filter by date, export to CSV
- **Insights** — top authors, engagement stats, trending topics
- **Trends** — keyword frequency chart over time
- **Report** — this week's analysis
- **Drafts** — 5 ready-to-use post drafts, click to copy

**To stop the app:**

Press **Control + C** in Terminal.

---

## Useful Commands

You don't need these day-to-day, but they're handy:

| Command | What it does |
|---------|-------------|
| `npm start` | Start the app (scheduler + dashboard) |
| `npm run collect` | Collect your feed right now, don't wait for tonight |
| `npm run report` | Generate a fresh weekly report right now |
| `npm run draft` | Generate 5 new post drafts right now |
| `npm run health` | Check if your LinkedIn session is still active |
| `npm run setup` | Re-run setup (if you need to re-login or change settings) |

---

## How to Stop It Coming Up Every Time (Optional)

By default, you have to type `npm start` each time you restart your computer. If you want it to run automatically in the background on startup, see the **Auto-Start on Login** section in [SETUP.md](SETUP.md).

---

## Troubleshooting

**"command not found: npm"**
→ Node.js isn't installed. Go to [nodejs.org](https://nodejs.org), download and install the LTS version, then try again.

**"Cannot find module" errors after npm install**
→ Run `npm install` again. If it still fails, delete the `node_modules` folder and run `npm install` once more.

**Collection runs but finds 0 posts**
→ Your LinkedIn session expired. Run `npm run setup` to log in again.

**Dashboard shows nothing at http://localhost:3742**
→ Make sure `npm start` is still running in your Terminal window. If you closed it, run `npm start` again.

**LinkedIn asks for a verification code during setup**
→ That's normal. Enter the code from your email or phone in the browser window that opened. The app will continue automatically once you're logged in.

**"Port 3742 already in use"**
→ Something else is using that port. Change `PORT` at the top of `src/dashboard.js` to any other number (e.g. `3743`).

---

## Privacy & Data

- All data is stored in the `data/` folder inside this project — on your computer only
- Your LinkedIn credentials are stored locally in the database — never transmitted
- The `data/` folder is gitignored — if you push this repo, your data will never be uploaded
- This tool reads your own feed only

**Note on LinkedIn's Terms of Service:** LinkedIn doesn't offer a public API for feed data, so this tool uses browser automation to read your feed. Use it for personal use at your own discretion.

---

## License

MIT — free to use, share, and modify.
