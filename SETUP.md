# LinkedIn Feed Tracker — Setup Guide

A nightly LinkedIn feed collector that captures posts from the people you follow, analyzes what's trending in your network, and generates ready-to-use post drafts every Sunday. Runs silently in the background on your Mac.

---

## Prerequisites

| Requirement | Version | Check |
|-------------|---------|-------|
| Node.js | 18 or higher | `node --version` |
| npm | 8 or higher | `npm --version` |
| Git | any recent | `git --version` |
| macOS | 12+ recommended | (for launchd auto-start) |

Install Node.js from [nodejs.org](https://nodejs.org) if you don't have it.

---

## 1 — Clone the Repository

```bash
git clone https://github.com/stevegustafson/linkedin-feed-tracker.git
cd linkedin-feed-tracker
```

> Replace `stevegustafson` with whoever forked the repo.

---

## 2 — Install Dependencies

```bash
npm install
npx playwright install chromium
```

`playwright install chromium` downloads the Chromium browser that the collector uses to log into LinkedIn. It's ~150 MB and only needs to be done once.

---

## 3 — Run First-Time Setup

```bash
npm run setup
```

This interactive wizard will ask you:

- Your LinkedIn email and password (stored locally in SQLite — never sent anywhere)
- What time you want nightly collection to run (default: 10pm)
- Your Cowork sync output path (optional — leave blank to skip)

It will then open a real browser window and log you into LinkedIn to create a saved session. **You may need to complete a LinkedIn verification/CAPTCHA in that window.** Once logged in, close nothing — the script handles it.

---

## 4 — Test Your Setup

Run a dry-run collection to make sure everything works without writing to the database:

```bash
npm run test-collect
```

You should see a list of posts parsed from your LinkedIn feed. If you see `0 posts found`, see Troubleshooting below.

Run an actual collection to populate the database:

```bash
npm run collect
```

---

## 5 — Start the Background Service

```bash
npm start
```

This starts the scheduler. It will:
- Collect your feed every night at the time you configured
- Generate a weekly insights report + 5 post drafts every Sunday at 8pm
- Run a Cowork sync to write the snapshot to your output folder (if configured)

Press `Ctrl+C` to stop. Or set it up to run automatically on login (see Step 6).

---

## 6 — Auto-Start on Login (macOS only)

Install as a background service so it starts automatically when you log into your Mac — no terminal window needed.

**a) Find your Node.js path:**
```bash
which node
```

Copy the output (e.g. `/usr/local/bin/node` or `/opt/homebrew/bin/node`).

**b) Edit the plist file:**

Open `scripts/com.linkedin-feed-tracker.plist` in any text editor and replace every instance of:
- `YOUR_USERNAME` → your macOS username
- `/usr/local/bin/node` → the path from `which node` above

There are 3 fields to update: `ProgramArguments[0]` (node path), `WorkingDirectory`, and `ProgramArguments[1]` (the index.js path).

**c) Install and load:**
```bash
cp scripts/com.linkedin-feed-tracker.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.linkedin-feed-tracker.plist
```

**d) Verify it's running:**
```bash
launchctl list | grep linkedin
```

You should see a line with `com.linkedin-feed-tracker`. A `0` in the first column means it's running fine.

**Logs:**
```bash
tail -f /tmp/linkedin-feed-tracker.log   # stdout
tail -f /tmp/linkedin-feed-tracker.err   # errors
```

**Uninstall:**
```bash
launchctl unload ~/Library/LaunchAgents/com.linkedin-feed-tracker.plist
rm ~/Library/LaunchAgents/com.linkedin-feed-tracker.plist
```

---

## 7 — Configure Cowork Sync Path (Optional)

If you use Claude Cowork, you can configure the tool to write a weekly feed snapshot + post drafts to your Cowork output folder. Claude can then read those files and answer questions about your network.

```bash
# Set via environment variable
export COWORK_SYNC_PATH="$HOME/Documents/Claude/CoWork Os/CLAUDE OUTPUTS/LinkedIn"
npm run sync
```

Or set it permanently in the plist (see `COWORK_SYNC_PATH` in `scripts/com.linkedin-feed-tracker.plist`).

---

## Daily Usage

### View the dashboard
```bash
npm run dash
# Open http://localhost:3742 in your browser
```

The dashboard has 5 tabs:
- **Feed** — browse collected posts with keyword search, day range filter, and CSV export
- **Insights** — top authors, engagement stats, trending topics
- **Trends** — keyword frequency chart over time
- **Report** — latest weekly analysis
- **Drafts** — this week's 5 generated post drafts, with one-click copy

### Manual collection
```bash
npm run collect
```

### Generate weekly report + drafts now (don't wait for Sunday)
```bash
npm run report
npm run draft
```

### Check session health
```bash
npm run health
```

### Export posts to CSV
```bash
# Via dashboard: Feed tab → Export CSV button
# Via API: curl http://localhost:3742/api/export?days=30 > posts.csv
```

### Sync to Cowork output folder
```bash
npm run sync
```

---

## All Commands

| Command | What it does |
|---------|-------------|
| `npm run setup` | First-time setup wizard |
| `npm start` | Start scheduler (nightly collect + weekly report) |
| `npm run collect` | Collect feed right now |
| `npm run test-collect` | Dry-run — parse feed without saving |
| `npm run report` | Generate weekly insights report |
| `npm run draft` | Generate 5 post drafts |
| `npm run sync` | Write snapshot + drafts to Cowork folder |
| `npm run health` | Check LinkedIn session status |
| `npm run dash` | Open dashboard at localhost:3742 |

---

## Project Structure

```
linkedin-feed-tracker/
├── index.js              # Entry point — starts scheduler
├── package.json
├── SETUP.md              # This file
├── README.md             # Overview
├── .gitignore
├── data/                 # Created at runtime — gitignored
│   ├── linkedin.db       # SQLite database
│   └── drafts/           # Generated draft markdown files
├── src/
│   ├── setup.js          # First-time setup wizard
│   ├── collector.js      # Playwright scraper
│   ├── analyzer.js       # Weekly insights engine
│   ├── drafter.js        # Post draft generator
│   ├── cowork-sync.js    # Cowork export bridge
│   ├── dashboard.js      # Express dashboard server
│   ├── health.js         # Session health checker
│   ├── scheduler.js      # node-cron scheduler
│   └── database.js       # SQLite schema + helpers
├── public/
│   └── index.html        # Dashboard UI
└── scripts/
    └── com.linkedin-feed-tracker.plist   # macOS launchd service
```

---

## Troubleshooting

**"0 posts found" during collection**
- LinkedIn may have changed their feed layout. Run `npm run collect` without `--dry-run` and check the terminal for errors.
- Your session may have expired. Run `npm run setup` again to re-authenticate.
- Try running `npm run health` to check session status.

**"Session not found" or login errors**
- Run `npm run setup` again. It will re-open the browser and let you log in fresh.
- Make sure you complete any LinkedIn 2FA or CAPTCHA in the browser window.

**Dashboard won't load**
- Make sure you ran `npm run collect` at least once so there's data.
- Check that port 3742 isn't in use: `lsof -i :3742`

**launchd service not starting**
- Double-check that all paths in the plist are absolute and correct.
- Check the error log: `cat /tmp/linkedin-feed-tracker.err`
- Validate the plist: `plutil -lint ~/Library/LaunchAgents/com.linkedin-feed-tracker.plist`

**npm install fails (native module errors)**
- `better-sqlite3` requires native compilation. Make sure you have Xcode Command Line Tools: `xcode-select --install`

---

## Forking for Your Own Use

1. Fork this repo on GitHub
2. `git clone` your fork
3. Follow Steps 2–6 above
4. Your data stays local — nothing is sent to any server
5. Customize keyword clusters in `src/analyzer.js` (the `CLUSTERS` object) to match your industry/interests
6. Customize post draft templates in `src/drafter.js` (the `POST_STRUCTURES` object)

---

## Privacy & Data

- All data is stored locally in `./data/linkedin.db` (SQLite)
- Nothing is ever sent to external servers
- LinkedIn credentials are stored in the local database only
- The `data/` directory is gitignored — your posts and credentials will never be committed
- This tool scrapes your own feed only, not other people's profiles

---

## Notes

- LinkedIn doesn't have a public API for feed data, so this tool uses browser automation (Playwright). LinkedIn's terms of service technically prohibit scraping — use at your own discretion.
- The nightly collection typically takes 30–90 seconds depending on your network and how many posts are in your feed.
- Collection runs between 10pm–11pm by default to minimize chance of detection.
- If LinkedIn changes their HTML structure, the selector paths in `src/collector.js` may need updating.
