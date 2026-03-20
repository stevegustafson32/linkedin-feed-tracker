/**
 * scheduler.js — Cron-based daily collection + weekly report
 * Runs the collector nightly and the analyzer every Sunday.
 */

const cron = require('node-cron');
const { getConfig } = require('./database');
const { collect }   = require('./collector');
const { generateReport } = require('./analyzer');
const { generateDrafts }  = require('./drafter');
const { runSync }         = require('./cowork-sync');

const COLLECT_TIME = getConfig('collect_time', '0 22 * * *');   // default: 10pm nightly
const REPORT_TIME  = getConfig('report_time',  '0 20 * * 0');   // default: 8pm Sunday

function startScheduler() {
  const user = getConfig('linkedin_user', 'Unknown user');
  console.log(`\n⏰  Scheduler started for: ${user}`);
  console.log(`   Nightly collection: ${COLLECT_TIME}`);
  console.log(`   Weekly report:      ${REPORT_TIME}\n`);

  // Nightly collection
  cron.schedule(COLLECT_TIME, async () => {
    console.log(`\n[${new Date().toLocaleString()}] Starting nightly collection...`);
    try {
      await collect({ verbose: true });
    } catch (err) {
      console.error('Collection failed:', err.message);
    }
  }, { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });

  // Weekly report + draft generation (Sunday)
  cron.schedule(REPORT_TIME, () => {
    console.log(`\n[${new Date().toLocaleString()}] Generating weekly report + post drafts...`);
    try {
      generateReport(7);
    } catch (err) {
      console.error('Report generation failed:', err.message);
    }
    try {
      generateDrafts(7);
    } catch (err) {
      console.error('Draft generation failed:', err.message);
    }
    try {
      runSync(7); // write snapshot + drafts to Cowork output folder
    } catch (err) {
      console.error('Cowork sync failed:', err.message);
    }
  }, { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
}

module.exports = { startScheduler };
