/**
 * index.js — Main entry point
 * npm start → runs scheduler + dashboard together
 */

const { getConfig } = require('./src/database');
const { startScheduler } = require('./src/scheduler');
const { startDashboard } = require('./src/dashboard');

const user = getConfig('linkedin_user');
if (!user) {
  console.error('\n❌  Not set up yet. Run: npm run setup\n');
  process.exit(1);
}

console.log('\n🔗  LinkedIn Feed Tracker');
console.log(`   User: ${user}`);

startDashboard();
startScheduler();

console.log('\nPress Ctrl+C to stop.\n');
