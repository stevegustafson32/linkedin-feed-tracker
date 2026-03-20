/**
 * setup.js — First-run wizard
 * Run: npm run setup
 *
 * Handles:
 *   1. LinkedIn browser login (saves session)
 *   2. Collection schedule preference
 *   3. Chromium install check
 */

const inquirer = require('inquirer');
const { execSync } = require('child_process');
const { setConfig, getConfig } = require('./database');
const { runLoginFlow } = require('./collector');

const chalk = require('chalk');

async function setup() {
  console.log('\n' + chalk.bold.blue('══════════════════════════════════════'));
  console.log(chalk.bold.blue('  LinkedIn Feed Tracker — Setup'));
  console.log(chalk.bold.blue('══════════════════════════════════════\n'));
  console.log('This takes about 2 minutes. You will need to log into LinkedIn once.\n');

  // Step 1: Install Playwright Chromium if needed
  console.log(chalk.dim('Step 1/3 — Checking browser...'));
  try {
    execSync('npx playwright install chromium --with-deps 2>/dev/null', { stdio: 'inherit' });
    console.log(chalk.green('✓  Chromium ready\n'));
  } catch {
    console.log(chalk.yellow('⚠️  Could not auto-install Chromium. Run manually: npx playwright install chromium\n'));
  }

  // Step 2: LinkedIn login
  console.log(chalk.dim('Step 2/3 — LinkedIn login'));
  const alreadySetup = getConfig('linkedin_user');
  if (alreadySetup) {
    const { redo } = await inquirer.prompt([{
      type: 'confirm',
      name: 'redo',
      message: `Already set up as "${alreadySetup}". Re-run login?`,
      default: false,
    }]);
    if (redo) await runLoginFlow();
    else console.log(chalk.green(`✓  Using existing session: ${alreadySetup}\n`));
  } else {
    await runLoginFlow();
  }

  // Step 3: Schedule preferences
  console.log(chalk.dim('Step 3/3 — Schedule preferences'));
  const { collectHour, reportDay } = await inquirer.prompt([
    {
      type: 'list',
      name: 'collectHour',
      message: 'What time should the nightly collection run?',
      choices: [
        { name: '9:00 PM',  value: '0 21 * * *' },
        { name: '10:00 PM', value: '0 22 * * *' },
        { name: '11:00 PM', value: '0 23 * * *' },
        { name: '6:00 AM (next morning)', value: '0 6 * * *' },
      ],
      default: '0 22 * * *',
    },
    {
      type: 'list',
      name: 'reportDay',
      message: 'When should the weekly report be generated?',
      choices: [
        { name: 'Sunday evening (8 PM)',  value: '0 20 * * 0' },
        { name: 'Monday morning (7 AM)',  value: '0 7 * * 1' },
        { name: 'Friday evening (6 PM)',  value: '0 18 * * 5' },
      ],
      default: '0 20 * * 0',
    },
  ]);

  setConfig('collect_time', collectHour);
  setConfig('report_time', reportDay);
  setConfig('max_load_more', '12');
  setConfig('lookback_hours', '26');

  console.log('\n' + chalk.bold.green('══════════════════════════════════════'));
  console.log(chalk.bold.green('  Setup complete!'));
  console.log(chalk.bold.green('══════════════════════════════════════\n'));
  console.log('Commands:');
  console.log(chalk.cyan('  npm start') + '         — Start scheduler + dashboard (keep this running)');
  console.log(chalk.cyan('  npm run collect') + '   — Run a manual collection right now');
  console.log(chalk.cyan('  npm run report') + '    — Generate a report from collected data');
  console.log(chalk.cyan('  npm run dash') + '      — Open dashboard only (no scheduler)\n');
  console.log(`Dashboard will be at: ${chalk.underline('http://localhost:3742')}\n`);
}

setup().catch(err => {
  console.error('\n❌  Setup failed:', err.message);
  process.exit(1);
});
