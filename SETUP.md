# Setup Guide — LinkedIn Feed Tracker

This guide walks you through everything from zero: getting the app onto your computer, running it for the first time, and setting it up to run automatically in the background. Written for people who don't use Terminal regularly.

---

## What You Need

| Requirement | What it is | How to get it |
|-------------|-----------|---------------|
| Mac (or Windows) | Your computer | You have this |
| Node.js 18+ | The engine that runs the app | [nodejs.org](https://nodejs.org) → download LTS |
| Git | Tool to download code from GitHub | [git-scm.com](https://git-scm.com/downloads) or run `xcode-select --install` on Mac |
| LinkedIn account | Your normal LinkedIn login | You have this |

**To check if you already have Node.js and Git:**

Open Terminal (Mac: Command + Space → type Terminal → Enter) and run:
```
node --version
git --version
```

If you see version numbers (e.g. `v20.11.0` and `git version 2.39.0`), you're good. If you see "command not found", install those tools first using the links above.

---

## Step 1 — Download the App

Open Terminal and run:

```
git clone https://github.com/stevegustafson32/linkedin-feed-tracker.git
```

This downloads the app into a folder called `linkedin-feed-tracker` wherever your Terminal is currently pointed (usually your home folder).

Then navigate into it:
```
cd linkedin-feed-tracker
```

Your Terminal prompt should now show `linkedin-feed-tracker` at the end. Every command from here on needs to be run from inside this folder.

---

## Step 2 — Install Dependencies

```
npm install
```

This downloads all the libraries the app needs. You'll see a lot of text scroll by — that's normal. Wait until the cursor comes back (usually 1-2 minutes).

---

## Step 3 — Install the Browser

The app uses a hidden browser to log into LinkedIn. Run:

```
npx playwright install chromium
```

This downloads Chromium (~150MB). Only needs to be done once.

---

## Step 4 — First-Time Setup

```
npm run setup
```

The setup wizard will:

1. Ask for your LinkedIn email and password
   - These are stored only in your local database on your computer
   - They are never sent to any server or third party

2. Open a real browser window and log you in to LinkedIn
   - If LinkedIn shows a verification screen (email code, phone code, CAPTCHA) — complete it in that window, just like you normally would
   - The app will continue automatically once you're logged in

3. Ask what time you want nightly collection to run (default: 10pm)

4. Ask where to save your Cowork sync files (press Enter to skip)

Setup takes about 2 minutes.

---

## Step 5 — Test It

Run a quick test to make sure the app can read your feed:

```
npm run test-collect
```

You should see a list of posts printed in the Terminal. If you see posts, everything is working.

Then run a real collection to start building your database:

```
npm run collect
```

---

## Step 6 — Start the App

```
npm start
```

Leave this running. Open your browser and go to **http://localhost:3742** to see your dashboard.

To stop the app: press **Control + C** in Terminal.

---

## Step 7 — Auto-Start on Login (Mac only, optional)

This makes the app start automatically when you log into your Mac — no Terminal window needed.

**a) Find your Node.js path:**
```
which node
```

Copy the output — it'll look something like `/usr/local/bin/node` or `/opt/homebrew/bin/node`.

**b) Edit the service file:**

Open `scripts/com.linkedin-feed-tracker.plist` in TextEdit (right-click the file → Open With → TextEdit).

Find and replace:
- `YOUR_USERNAME` → your Mac username (the name that appears in your home folder, e.g. `stevegustafson`)
- `/usr/local/bin/node` → the path you copied from `which node`

There are 3 lines to update.

**c) Install the service:**
```
cp scripts/com.linkedin-feed-tracker.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.linkedin-feed-tracker.plist
```

**d) Verify it's running:**
```
launchctl list | grep linkedin
```

You should see a line with `com.linkedin-feed-tracker`. The app is now running in the background and will start automatically on login.

**To view logs:**
```
tail -f /tmp/linkedin-feed-tracker.log
```

**To uninstall the auto-start:**
```
launchctl unload ~/Library/LaunchAgents/com.linkedin-feed-tracker.plist
rm ~/Library/LaunchAgents/com.linkedin-feed-tracker.plist
```

---

## How to Push This Repo to Your Own GitHub

If you've forked this repo and want to push your own version to GitHub, you'll need a **Personal Access Token** — because GitHub no longer accepts your account password for command-line operations.

### What is a Personal Access Token?

It's a password that works specifically for Terminal commands involving GitHub. You generate it on GitHub's website, copy it, and paste it when Terminal asks for your GitHub password. You only need to do this once.

### Step-by-Step: Generate a Token

1. Open your browser and go to: **https://github.com/settings/tokens**

2. Click **"Generate new token"** → choose **"Generate new token (classic)"**

3. Give it a name — something like `linkedin-feed-tracker push` so you remember what it's for

4. Set the expiration — **90 days** is reasonable, or choose "No expiration" if you don't want to redo this

5. Under **"Select scopes"**, check the box next to **`repo`** (this gives it permission to push code to your repos)

6. Scroll to the bottom and click **"Generate token"**

7. GitHub will show you a token — it looks like `ghp_xxxxxxxxxxxxxxxxxxxx`

   ⚠️ **Copy it right now.** GitHub will only show it once. If you close the page without copying it, you'll need to generate a new one.

8. Save it somewhere safe (a note on your computer, a password manager, etc.)

### Step-by-Step: Use the Token to Push

In Terminal, run:

```
git push -u origin main
```

Terminal will ask:
```
Username for 'https://github.com':
```
→ Type your GitHub username (e.g. `stevegustafson32`) and press Enter

```
Password for 'https://stevegustafson32@github.com':
```
→ Paste your token (Command + V) and press Enter

**Note:** When you paste the token, you won't see it appear — the cursor won't move and nothing will show. That's normal. Just paste and hit Enter.

If it works, you'll see something like:
```
Branch 'main' set up to track remote branch 'main' from 'origin'.
```

### Save Your Token So You Don't Have to Re-enter It

To avoid pasting the token every time you push, run this once:

```
git config --global credential.helper osxkeychain
```

After that, macOS will save your token in Keychain and you won't be asked again.

---

## Forking for Your Own Use

If you want to run your own private version of this:

1. Go to **https://github.com/stevegustafson32/linkedin-feed-tracker**
2. Click **Fork** (top right) — this creates a copy under your own GitHub account
3. Clone your fork (replace `YOUR_USERNAME` with your GitHub username):
   ```
   git clone https://github.com/YOUR_USERNAME/linkedin-feed-tracker.git
   ```
4. Follow Steps 2–6 in this guide
5. Customize topic clusters in `src/analyzer.js` and post templates in `src/drafter.js` to match your industry

Your data stays on your machine. Your LinkedIn session is yours. Nothing is shared.

---

## All Commands Reference

| Command | What it does |
|---------|-------------|
| `npm run setup` | First-time setup / re-login |
| `npm start` | Start scheduler + dashboard |
| `npm run collect` | Collect feed right now |
| `npm run test-collect` | Dry-run — parse feed without saving |
| `npm run report` | Generate weekly insights report |
| `npm run draft` | Generate 5 post drafts |
| `npm run sync` | Export snapshot to Cowork folder |
| `npm run health` | Check if LinkedIn session is active |
| `npm run dash` | Open dashboard only (no scheduler) |

---

## Troubleshooting

**"command not found: npm" or "command not found: git"**
→ Install Node.js from [nodejs.org](https://nodejs.org) and Git from [git-scm.com](https://git-scm.com/downloads). Restart Terminal after installing.

**"cd: no such file or directory"**
→ The folder isn't where Terminal is looking. Run `ls` to see what's in your current folder. The `linkedin-feed-tracker` folder is wherever you ran `git clone` — usually your home folder. Try: `cd ~/linkedin-feed-tracker`

**"npm install" fails with errors**
→ On Mac, run `xcode-select --install` first, then try `npm install` again. This installs Apple's developer tools which some packages need to compile.

**LinkedIn asks for a verification code during setup**
→ Normal. Type the code from your email or phone into the browser window that appeared. The app will continue once you're logged in.

**"0 posts found" during collection**
→ Your LinkedIn session expired. Run `npm run setup` to log in again.

**GitHub push asks for password and rejects it**
→ GitHub no longer accepts your account password — you need a Personal Access Token. Follow the "How to Push" section above.

**Token doesn't work when pushing**
→ Make sure you copied the full token (starts with `ghp_`) and that you checked the `repo` scope when creating it. If in doubt, go to github.com/settings/tokens and generate a new one.
