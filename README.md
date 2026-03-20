# LinkedIn Feed Tracker

A local tool that collects your LinkedIn feed nightly, stores posts in a SQLite database, and serves a web dashboard with weekly analysis reports.

**Works for any LinkedIn account** — whoever logs in during setup is the tracked user.

---

## What It Does

- **Nightly collection** — Scrapes your LinkedIn feed (Following view) at a scheduled time
- **SQLite storage** — Keeps posts locally, no cloud, no third-party accounts
- **Weekly reports** — Auto-generates a Markdown analysis: top authors, topic clusters, post hooks, what's resonating
- **Web dashboard** — Browse posts, view analysis, read reports at `http://localhost:3742`

---

## Prerequisites

- **Node.js 18 or higher** — [nodejs.org](https://nodejs.org)
- A LinkedIn account

Check your Node version:
```bash
node --version
```

---

## Installation

**1. Clone or download this folder to your computer**

```bash
# If using git:
git clone <repo-url>
cd linkedin-feed-tracker

# Or just copy the folder and open a terminal in it
```

**2. Install dependencies**

```bash
npm install
```

**3. Install the Chromium browser (used for LinkedIn automation)**

```bash
npx playwright install chromium
```

**4. Run first-time setup**

```bash
npm run setup
```

This will:
- Open a Chrome window and navigate to LinkedIn
- Ask you to log in (you do this manually — credentials never touch this app)
- Save your browser session so future runs are headless
- Ask what time you want nightly collection to run
- Ask when you want weekly reports generated

Setup takes about 2 minutes.

---

## Usage

### Start the app (scheduler + dashboard)

```bash
npm start
```

Keep this running in the background. The scheduler will collect your feed at the configured time each night and generate weekly reports automatically.

Dashboard: **http://localhost:3742**

### Manual commands

```bash
npm run collect    # Run a collection right now (doesn't wait for schedule)
npm run report     # Generate a report from data collected so far
npm run dash       # Start the dashboard only (no scheduler)
npm run setup      # Re-run setup (change schedule, re-login, etc.)
```

---

## Dashboard

Four tabs:

| Tab | What you see |
|-----|-------------|
| **Overview** | Last collection time, days with data, quick stats |
| **Feed Posts** | Browsable list of collected posts with author + engagement |
| **Analysis** | Topic clusters, top authors, post hook breakdown, content recommendations |
| **Reports** | View saved weekly Markdown reports |

---

## How It Works

1. **Collection** — Uses Playwright (headless Chromium) to open your LinkedIn feed in "Following / Recent" mode, scrolls through, and extracts post text, author, timestamp, and engagement counts. No API required.

2. **Storage** — All data lives in `./data/feed.db` (SQLite). Nothing is sent anywhere.

3. **Analysis** — Posts are clustered by topic (AI, Leadership, Business, Finance, etc.), scored by engagement, and analyzed for hook types and tone patterns.

4. **Reports** — Saved as Markdown files in `./data/reports/`. Viewable in the dashboard or any text editor.

---

## File Structure

```
linkedin-feed-tracker/
├── src/
│   ├── collector.js     LinkedIn scraper (Playwright)
│   ├── analyzer.js      Clustering + report generation
│   ├── database.js      SQLite wrapper
│   ├── dashboard.js     Express web server
│   ├── scheduler.js     Cron jobs
│   └── setup.js         First-run wizard
├── public/
│   └── index.html       Dashboard UI (no framework, no CDN)
├── data/                Created at runtime — gitignored
│   ├── feed.db          SQLite database
│   ├── browser-profile/ Saved LinkedIn session (stays logged in)
│   └── reports/         Generated weekly reports
├── index.js             Entry point
└── package.json
```

---

## Notes & Caveats

**LinkedIn detection risk** — This tool uses browser automation to read your feed. LinkedIn can detect automated activity. To reduce risk:
- Don't run collection more than once per day
- Don't set the scroll depth too high (`MAX_LOAD_MORE` in `collector.js`)
- If you get logged out or hit a CAPTCHA, re-run `npm run setup` to refresh your session

**Feed coverage** — LinkedIn's algorithm filters your Following feed even in Recent mode. You'll see a good cross-section of people you follow, but not guaranteed 100% coverage of every post from every person.

**Data stays local** — No external servers. Your posts, session, and reports never leave your machine.

**Switching accounts** — Run `npm run setup` and choose to re-run the login. The new session will replace the old one.

---

## Troubleshooting

**"Not set up yet" error on `npm start`**
→ Run `npm run setup` first.

**Collection runs but finds 0 posts**
→ Your LinkedIn session may have expired. Run `npm run setup` to re-login.

**Dashboard shows no data**
→ Run `npm run collect` manually to pull your first batch of posts.

**Chromium install fails**
→ Run manually: `npx playwright install chromium --with-deps`

**Port 3742 already in use**
→ Change `PORT` at the top of `src/dashboard.js`.

---

## License

MIT — use it, share it, modify it freely.
