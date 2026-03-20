/**
 * cowork-sync.js — Export feed analysis to a Cowork-readable markdown file (Phase 2)
 *
 * Writes two files to your configured Cowork output path:
 *   - feed-snapshot.md     → Full analysis narrative (for asking Claude questions about your feed)
 *   - post-drafts-latest.md → Latest post drafts (copy of most recent draft set)
 *
 * Configure output path:
 *   npm run setup          (prompted during setup)
 *   or set COWORK_SYNC_PATH env var
 *   or: node src/cowork-sync.js /path/to/CLAUDE\ OUTPUTS/LinkedIn/
 *
 * Run: npm run sync
 */

const fs   = require('fs');
const path = require('path');
const { analyze, generateReport } = require('./analyzer');
const { getConfig, setConfig, getLastRuns, getRecentDates } = require('./database');

// ── Resolve output directory ──────────────────────────────────────────────────

function getOutputDir() {
  // Priority: CLI arg > env var > stored config > default (~/Documents)
  const cliArg = process.argv[2];
  if (cliArg && cliArg !== '--scheduled') return cliArg;

  const envPath = process.env.COWORK_SYNC_PATH;
  if (envPath) return envPath;

  const stored = getConfig('cowork_sync_path');
  if (stored) return stored;

  // Default to home dir so it's always findable even if not configured
  const home = process.env.HOME || process.env.USERPROFILE || '.';
  return path.join(home, 'Documents', 'LinkedIn-Feed-Cowork');
}

// ── Snapshot writer ───────────────────────────────────────────────────────────

function generateSnapshot(days = 7) {
  const data = analyze(days);
  const now  = new Date();
  const today = now.toISOString().split('T')[0];
  const runs  = getLastRuns(5);
  const user  = getConfig('linkedin_user', 'LinkedIn User');

  const lines = [];

  lines.push(`# LinkedIn Feed Snapshot — ${today}`);
  lines.push(`_For ${user} · Generated ${now.toLocaleString()} · Covers last ${days} days_`);
  lines.push('');
  lines.push('> **For Claude:** This file contains structured data from the LinkedIn feed tracker. Use it to answer questions about post performance, trending topics, what to post, who is most active, and content strategy. The user can ask you to analyze this, suggest posts, or compare week-over-week trends.');
  lines.push('');
  lines.push('---');
  lines.push('');

  if (data.totalPosts === 0) {
    lines.push('## Status: No Data Yet');
    lines.push('');
    lines.push('No posts have been collected. Run `npm run collect` in the linkedin-feed-tracker directory to pull your first batch.');
    return lines.join('\n');
  }

  // ── Key Numbers ──────────────────────────────────────────────────────────
  lines.push('## Key Numbers');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Posts collected (${days}d) | ${data.totalPosts} |`);
  lines.push(`| Unique authors | ${data.uniqueAuthors} |`);
  lines.push(`| Days with data | ${data.daysWithData} of ${days} |`);
  lines.push(`| Reposts | ${data.reposts} (${data.totalPosts > 0 ? Math.round((data.reposts/data.totalPosts)*100) : 0}%) |`);
  if (runs[0]) {
    lines.push(`| Last collection | ${new Date(runs[0].ran_at).toLocaleString()} |`);
    lines.push(`| Collection status | ${runs[0].status} |`);
  }
  lines.push('');

  // ── Trending Topics ───────────────────────────────────────────────────────
  lines.push('## Trending Topics (by volume)');
  lines.push('');
  for (const cluster of data.sortedClusters) {
    const pct = Math.round((cluster.posts.length / data.totalPosts) * 100);
    lines.push(`- **${cluster.name}**: ${cluster.posts.length} posts (${pct}%) — engagement score: ${cluster.totalEngagement}`);
  }
  lines.push('');

  // ── Top 10 Posts ─────────────────────────────────────────────────────────
  lines.push('## Top 10 Posts by Engagement');
  lines.push('');
  lines.push('_(Comments count 15x more than likes in LinkedIn\'s 2026 algorithm)_');
  lines.push('');
  data.topPosts.forEach((p, i) => {
    lines.push(`### ${i+1}. ${p.author_name || 'Unknown'} — ${p.likes} likes · ${p.comments} comments`);
    lines.push(`**Type:** ${p.post_type || 'original'}`);
    lines.push(`**Content:** ${p.content.substring(0, 280)}`);
    if (p.content.length > 280) lines.push('_(continued...)_');
    lines.push('');
  });

  // ── Most Active Authors ────────────────────────────────────────────────────
  lines.push('## Most Active in Feed');
  lines.push('');
  data.topAuthors.slice(0, 15).forEach(a => {
    lines.push(`- **${a.author_name}** (${a.author_title || 'No title'}): ${a.post_count} posts`);
  });
  lines.push('');

  // ── Hook Analysis ─────────────────────────────────────────────────────────
  lines.push('## Hook Types in Top Posts');
  lines.push('');
  for (const [type, count] of Object.entries(data.hookTypes).sort((a,b) => b[1]-a[1])) {
    lines.push(`- **${type}**: ${count} of top 10 posts`);
  }
  lines.push('');

  // ── Content Gap ────────────────────────────────────────────────────────────
  const allSeedNames = ['AI & Technology','Leadership & Career','Business & Strategy','Finance & Investment','HR & Future of Work','Sustainability & ESG','Personal Stories','Industry News'];
  const activeNames  = new Set(data.sortedClusters.map(c => c.name));
  const gaps         = allSeedNames.filter(n => !activeNames.has(n));
  lines.push('## Content Gaps (underserved topics this week)');
  lines.push('');
  if (gaps.length > 0) {
    gaps.forEach(g => lines.push(`- ${g} — first-mover opportunity this week`));
  } else {
    lines.push('All major topic clusters are represented in your feed this week.');
  }
  lines.push('');

  // ── Repost Analysis ────────────────────────────────────────────────────────
  if (Object.keys(data.repostTopics).length > 0) {
    lines.push('## What Your Network is Amplifying (Repost Topics)');
    lines.push('');
    for (const [topic, count] of Object.entries(data.repostTopics).sort((a,b) => b[1]-a[1])) {
      lines.push(`- ${topic}: ${count} reposts`);
    }
    lines.push('');
  }

  // ── Recent Collection Runs ─────────────────────────────────────────────────
  if (runs.length > 0) {
    lines.push('## Recent Collection History');
    lines.push('');
    runs.forEach(r => {
      lines.push(`- ${new Date(r.ran_at).toLocaleString()} — ${r.posts_found} found, ${r.posts_new} new, ${r.status}${r.notes ? ` (${r.notes})` : ''}`);
    });
    lines.push('');
  }

  lines.push('---');
  lines.push(`_Snapshot generated by linkedin-feed-tracker. Run \`npm run sync\` to refresh._`);

  return lines.join('\n');
}

// ── Main sync ─────────────────────────────────────────────────────────────────

function runSync(days = 7) {
  const outputDir = getOutputDir();

  // Create directory if it doesn't exist
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
    console.log(`  Created: ${outputDir}`);
  }

  const today = new Date().toISOString().split('T')[0];

  // ── Write feed snapshot ──────────────────────────────────────────────────
  const snapshot    = generateSnapshot(days);
  const snapPath    = path.join(outputDir, 'feed-snapshot.md');
  fs.writeFileSync(snapPath, snapshot, 'utf8');
  console.log(`  ✅  Feed snapshot → ${snapPath}`);

  // ── Copy latest drafts if they exist ────────────────────────────────────
  const draftsDir  = path.join(__dirname, '..', 'data', 'drafts');
  if (fs.existsSync(draftsDir)) {
    const draftFiles = fs.readdirSync(draftsDir).filter(f => f.endsWith('.md')).sort().reverse();
    if (draftFiles.length > 0) {
      const latestDraft = path.join(draftsDir, draftFiles[0]);
      const draftDest   = path.join(outputDir, 'post-drafts-latest.md');
      fs.copyFileSync(latestDraft, draftDest);
      console.log(`  ✅  Latest drafts  → ${draftDest}`);
    }
  }

  // ── Write a dated archive copy ───────────────────────────────────────────
  const archiveDir = path.join(outputDir, 'archive');
  if (!fs.existsSync(archiveDir)) fs.mkdirSync(archiveDir, { recursive: true });
  fs.writeFileSync(path.join(archiveDir, `${today}-snapshot.md`), snapshot, 'utf8');

  console.log(`\n  Cowork can now read: ${outputDir}`);
  console.log('  Ask Claude: "What should I post this week?" or "Who is most active in my feed?"\n');

  return { outputDir, snapPath };
}

module.exports = { runSync, generateSnapshot };

// Run directly: node src/cowork-sync.js [output-path]
if (require.main === module) {
  const days = parseInt(process.env.SYNC_DAYS || '7', 10);
  console.log(`\n🔄  Syncing LinkedIn feed data to Cowork...\n`);
  runSync(days);
}
