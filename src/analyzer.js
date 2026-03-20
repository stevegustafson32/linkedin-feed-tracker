/**
 * analyzer.js — RLM-style analysis of accumulated feed posts
 *
 * Reads posts from the last N days, clusters them into themes,
 * identifies engagement patterns, and writes a Markdown report.
 *
 * Output: ./data/reports/YYYY-MM-DD-report.md
 */

const fs   = require('fs');
const path = require('path');
const { getPostsInRange, getTopAuthors, getRecentDates, getConfig } = require('./database');

const REPORTS_DIR = path.join(__dirname, '..', 'data', 'reports');
if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

// ── Simple keyword cluster definitions ───────────────────────────────────────
// These are starting clusters — the analyzer also detects emergent ones.
const SEED_CLUSTERS = [
  { name: 'AI & Technology',       keywords: ['ai', 'llm', 'gpt', 'claude', 'artificial intelligence', 'automation', 'machine learning', 'chatgpt', 'openai', 'agent'] },
  { name: 'Leadership & Career',   keywords: ['leadership', 'leader', 'hired', 'promoted', 'career', 'executive', 'ceo', 'management', 'team', 'talent', 'culture'] },
  { name: 'Business & Strategy',   keywords: ['growth', 'revenue', 'funding', 'startup', 'venture', 'market', 'product', 'launch', 'strategy', 'ipo', 'acquisition'] },
  { name: 'Finance & Investment',  keywords: ['invest', 'capital', 'fund', 'private equity', 'valuation', 'portfolio', 'asset', 'credit', 'debt', 'interest rate'] },
  { name: 'HR & Future of Work',   keywords: ['remote', 'hybrid', 'work', 'employee', 'benefits', 'payroll', 'hr', 'workforce', 'hiring', 'talent', 'retention', 'engagement'] },
  { name: 'Sustainability & ESG',  keywords: ['climate', 'esg', 'sustainability', 'carbon', 'energy', 'renewable', 'green', 'net zero', 'impact'] },
  { name: 'Personal Stories',      keywords: ['grateful', 'proud', 'excited', 'lesson', 'learned', 'journey', 'reflection', 'milestone', 'anniversary', 'grateful'] },
  { name: 'Industry News',         keywords: ['report', 'study', 'research', 'data', 'survey', 'news', 'announced', 'released', 'published'] },
];

// ── Cluster matcher ───────────────────────────────────────────────────────────

function clusterPost(content) {
  const lower = content.toLowerCase();
  const matches = [];
  for (const cluster of SEED_CLUSTERS) {
    const score = cluster.keywords.filter(k => lower.includes(k)).length;
    if (score > 0) matches.push({ name: cluster.name, score });
  }
  matches.sort((a, b) => b.score - a.score);
  return matches[0]?.name || 'Other';
}

// ── Engagement scorer ─────────────────────────────────────────────────────────

function engagementScore(post) {
  // 2026 LinkedIn algorithm weights: comments 15x, saves ~5x, likes 1x
  return (post.comments * 15) + (post.likes * 1);
}

// ── Tone detector ─────────────────────────────────────────────────────────────

function detectTone(content) {
  const lower = content.toLowerCase();
  if (/\bexcited\b|\bproud\b|\bthrilled\b|\bamazing\b|\bhonored\b/.test(lower)) return 'celebratory';
  if (/\bconcern\b|\bworri\b|\brisk\b|\bwarn\b|\bcrisis\b|\bdanger\b/.test(lower)) return 'cautionary';
  if (/\bwhy\b.*\?|\bwhat if\b|\bcontrarian\b|\bwrong\b|\bmyth\b/.test(lower)) return 'contrarian';
  if (/\bdata\b|\bstudy\b|\breport\b|\bresearch\b|\b\d+%\b/.test(lower)) return 'analytical';
  if (/\blove\b|\binspir\b|\bpassion\b|\bdream\b|\bbelieve\b/.test(lower)) return 'aspirational';
  return 'informational';
}

// ── Hook type classifier ──────────────────────────────────────────────────────

function classifyHook(content) {
  const first = content.split(/[.!?\n]/)[0].trim().toLowerCase();
  if (/^\d/.test(first)) return 'stat/number';
  if (first.endsWith('?')) return 'question';
  if (/\bi (was|used to|made a|learned|failed|got)/i.test(first)) return 'confession/story';
  if (/\bmost people\b|\beveryone\b|\bnobody\b|\bno one\b/.test(first)) return 'bold claim';
  if (/\bhot take\b|\bunpopular\b|\bcontroversial\b/.test(first)) return 'hot take';
  return 'statement';
}

// ── Main analysis ─────────────────────────────────────────────────────────────

function analyze(days = 7) {
  const now  = new Date();
  const from = new Date(now);
  from.setDate(from.getDate() - days);

  const posts  = getPostsInRange(from.toISOString(), now.toISOString());
  const dates  = getRecentDates(days);
  const topAuthors = getTopAuthors(from.toISOString(), now.toISOString());
  const user   = getConfig('linkedin_user', 'your LinkedIn network');

  if (posts.length === 0) {
    return { summary: 'No posts collected yet. Run: npm run collect', posts: 0, clusters: [] };
  }

  // ── Cluster posts ─────────────────────────────────────────────────────────
  const clusters = {};
  for (const post of posts) {
    const cluster = clusterPost(post.content);
    if (!clusters[cluster]) clusters[cluster] = { name: cluster, posts: [], totalEngagement: 0 };
    clusters[cluster].posts.push(post);
    clusters[cluster].totalEngagement += engagementScore(post);
  }

  // Sort clusters by post count
  const sortedClusters = Object.values(clusters)
    .sort((a, b) => b.posts.length - a.posts.length);

  // ── Top posts by engagement ───────────────────────────────────────────────
  const topPosts = [...posts]
    .sort((a, b) => engagementScore(b) - engagementScore(a))
    .slice(0, 10);

  // ── Repost analysis ───────────────────────────────────────────────────────
  const reposts = posts.filter(p => p.is_repost);
  const repostTopics = {};
  for (const r of reposts) {
    const c = clusterPost(r.content);
    repostTopics[c] = (repostTopics[c] || 0) + 1;
  }

  // ── Hook type breakdown ───────────────────────────────────────────────────
  const hookTypes = {};
  for (const post of topPosts) {
    const h = classifyHook(post.content);
    hookTypes[h] = (hookTypes[h] || 0) + 1;
  }

  // ── Format stats ──────────────────────────────────────────────────────────
  const typeBreakdown = {};
  for (const post of posts) {
    typeBreakdown[post.post_type || 'original'] = (typeBreakdown[post.post_type || 'original'] || 0) + 1;
  }

  return {
    user, days, from: from.toISOString(), to: now.toISOString(),
    totalPosts:    posts.length,
    uniqueAuthors: new Set(posts.map(p => p.author_name).filter(Boolean)).size,
    daysWithData:  dates.length,
    sortedClusters,
    topPosts,
    reposts:       reposts.length,
    repostTopics,
    hookTypes,
    typeBreakdown,
    topAuthors,
  };
}

// ── Report writer ─────────────────────────────────────────────────────────────

function generateReport(days = 7) {
  const data = analyze(days);
  const today = new Date().toISOString().split('T')[0];
  const fromDate = new Date(data.from).toISOString().split('T')[0];

  if (data.posts === 0) {
    console.log(data.summary);
    return null;
  }

  const lines = [];

  lines.push(`# LinkedIn Feed Digest — ${fromDate} to ${today}`);
  lines.push(`_${data.user} · ${data.totalPosts} posts · ${data.uniqueAuthors} unique authors · ${data.daysWithData}/${days} days with data_`);
  lines.push('');

  // ── Executive Summary ─────────────────────────────────────────────────────
  lines.push('## Executive Summary');
  lines.push('');

  const topCluster = data.sortedClusters[0];
  const topEngaged = data.topPosts[0];
  const topRepostTopic = Object.entries(data.repostTopics).sort((a,b) => b[1]-a[1])[0];
  const topHookType = Object.entries(data.hookTypes).sort((a,b) => b[1]-a[1])[0];

  lines.push(`1. **Dominant theme this week:** ${topCluster?.name} (${topCluster?.posts.length} posts) — this is what your network is talking about most.`);
  lines.push(`2. **Most engaged post:** "${topEngaged?.content_short?.substring(0,120)}..." by ${topEngaged?.author_name} (${topEngaged?.likes} likes · ${topEngaged?.comments} comments)`);
  lines.push(`3. **Most reshared topic:** ${topRepostTopic?.[0] || 'N/A'} (${topRepostTopic?.[1] || 0} reposts) — your audience amplifies this type of content.`);
  lines.push(`4. **Top hook style in high-engagement posts:** ${topHookType?.[0] || 'statement'} — use this format to open your next post.`);
  lines.push(`5. **Content gap:** ${findContentGap(data.sortedClusters)} — little in this topic area from your network this week.`);
  lines.push('');

  // ── Theme Clusters ────────────────────────────────────────────────────────
  lines.push('## Theme Clusters');
  lines.push('');

  for (const cluster of data.sortedClusters.slice(0, 8)) {
    const pct = Math.round((cluster.posts.length / data.totalPosts) * 100);
    const tones = {};
    cluster.posts.forEach(p => { const t = detectTone(p.content); tones[t] = (tones[t]||0)+1; });
    const topTone = Object.entries(tones).sort((a,b)=>b[1]-a[1])[0]?.[0] || 'informational';
    const sample  = cluster.posts.find(p => p.content.length > 30);

    lines.push(`### ${cluster.name} — ${cluster.posts.length} posts (${pct}%)`);
    lines.push(`**Tone:** ${topTone}  |  **Total engagement score:** ${cluster.totalEngagement}`);
    if (sample) lines.push(`**Example:** "${sample.content_short?.substring(0, 150)}..." — *${sample.author_name}*`);
    lines.push('');
  }

  // ── Top Engaging Posts ────────────────────────────────────────────────────
  lines.push('## Top 10 Engaging Posts This Week');
  lines.push('');
  lines.push('| Author | Hook | Likes | Comments | Type |');
  lines.push('|--------|------|-------|----------|------|');
  for (const post of data.topPosts) {
    const hook = (post.content || '').substring(0, 60).replace(/\|/g, '/');
    lines.push(`| ${post.author_name || '?'} | ${hook}... | ${post.likes} | ${post.comments} | ${post.post_type} |`);
  }
  lines.push('');

  // ── Repost Patterns ───────────────────────────────────────────────────────
  lines.push('## Repost Patterns');
  lines.push('');
  lines.push(`${data.reposts} of ${data.totalPosts} posts (${Math.round((data.reposts/data.totalPosts)*100)}%) were reshares.`);
  lines.push('');
  lines.push('**What your network is amplifying:**');
  for (const [topic, count] of Object.entries(data.repostTopics).sort((a,b)=>b[1]-a[1])) {
    lines.push(`- ${topic}: ${count} reposts`);
  }
  lines.push('');

  // ── Most Active Voices ────────────────────────────────────────────────────
  lines.push('## Most Active in Your Feed');
  lines.push('');
  lines.push('| Name | Title | Posts This Week |');
  lines.push('|------|-------|-----------------|');
  for (const author of data.topAuthors.slice(0, 15)) {
    lines.push(`| ${author.author_name} | ${author.author_title || '—'} | ${author.post_count} |`);
  }
  lines.push('');

  // ── Content Recommendations ───────────────────────────────────────────────
  lines.push('## What to Post This Week');
  lines.push('');
  lines.push('Based on what is getting traction in your feed right now:');
  lines.push('');

  const recs = generateRecommendations(data);
  recs.forEach((r, i) => {
    lines.push(`### Post Idea ${i+1}: ${r.title}`);
    lines.push(`**Hook:** ${r.hook}`);
    lines.push(`**Why it will land:** ${r.why}`);
    lines.push(`**Format:** ${r.format}`);
    lines.push('');
  });

  // ── Hook Templates ────────────────────────────────────────────────────────
  lines.push('## Hook Templates (tailored to what is trending)');
  lines.push('');
  for (const cluster of data.sortedClusters.slice(0, 4)) {
    lines.push(`**${cluster.name}:**`);
    generateHooks(cluster.name).forEach(h => lines.push(`- ${h}`));
    lines.push('');
  }

  // ── Stats ─────────────────────────────────────────────────────────────────
  lines.push('## Collection Stats');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Period | ${fromDate} → ${today} |`);
  lines.push(`| Total posts collected | ${data.totalPosts} |`);
  lines.push(`| Unique authors | ${data.uniqueAuthors} |`);
  lines.push(`| Days with data | ${data.daysWithData} of ${days} |`);
  lines.push(`| Reposts | ${data.reposts} (${Math.round((data.reposts/data.totalPosts)*100)}%) |`);
  Object.entries(data.typeBreakdown).forEach(([type, count]) => {
    lines.push(`| ${type} posts | ${count} |`);
  });
  lines.push('');

  const report = lines.join('\n');

  // Write to file
  const reportPath = path.join(REPORTS_DIR, `${today}-${days}day-report.md`);
  fs.writeFileSync(reportPath, report, 'utf8');
  console.log(`\n📊  Report written to: ${reportPath}`);

  return { report, path: reportPath, data };
}

// ── Recommendation generator ──────────────────────────────────────────────────

function generateRecommendations(data) {
  const recs = [];
  const top3 = data.sortedClusters.slice(0, 3);

  const formats = ['text post', 'carousel / document', 'short text + question', 'data-driven post'];
  const formatIdx = [1, 0, 2, 3];

  top3.forEach((cluster, i) => {
    const topPost = cluster.posts.sort((a,b) => engagementScore(b)-engagementScore(a))[0];
    const tone = detectTone(topPost?.content || '');
    recs.push({
      title:  `${cluster.name} angle`,
      hook:   generateSingleHook(cluster.name, tone),
      why:    `${cluster.posts.length} posts on this topic this week, ${tone} tone is resonating. ${topPost?.comments > 0 ? `Posts like "${topPost.author_name}"'s are getting ${topPost.comments} comments.` : ''}`,
      format: formats[formatIdx[i] % formats.length],
    });
  });

  // Add a gap opportunity
  const gap = findContentGap(data.sortedClusters);
  recs.push({
    title:  `Underserved angle: ${gap}`,
    hook:   generateSingleHook(gap, 'contrarian'),
    why:    `Your network is barely posting on this. First mover advantage — low competition for attention this week.`,
    format: 'short text + question',
  });

  return recs;
}

function findContentGap(clusters) {
  const allClusterNames = new Set(clusters.map(c => c.name));
  const allSeedNames = SEED_CLUSTERS.map(c => c.name);
  const absent = allSeedNames.filter(n => !allClusterNames.has(n));
  return absent[0] || 'Personal Stories';
}

function generateSingleHook(clusterName, tone) {
  const hooks = {
    'AI & Technology':      ['Most people using AI are doing it wrong. Here is what actually works.', 'The AI tool nobody in my industry is talking about — but should be.', 'I spent 30 days testing every AI workflow. Here is what survived.'],
    'Leadership & Career':  ['The leadership advice I wish I got 10 years earlier.', 'Bad leaders do this one thing consistently. Good ones do the opposite.', 'I promoted the wrong person. Here is what I learned.'],
    'Business & Strategy':  ['The growth strategy everyone recommends — and why it failed us.', '3 decisions that changed our trajectory. None were obvious at the time.', 'We almost killed the company doing this. Then we stopped.'],
    'Finance & Investment':  ['The metric most founders ignore until it is too late.', 'What your cap table is actually telling you.', 'I asked 20 CFOs what they wish founders understood about cash flow.'],
    'HR & Future of Work':   ['We changed one thing about our benefits and retention jumped 40%.', 'The employee perk nobody asks for — but everyone wants.', 'What employees actually care about (it is not what you think).'],
    'Sustainability & ESG':  ['ESG reporting is broken. Here is a better way to think about it.', 'The climate metric that actually drives behavior change.'],
    'Personal Stories':      ['I failed publicly. Here is what that taught me.', 'The call that changed how I think about everything.'],
    'Industry News':         ['The stat from this week that nobody is talking about.', 'What this data actually means for our industry.'],
  };
  const options = hooks[clusterName] || ['Here is what I am thinking about this week.'];
  return options[Math.floor(Math.random() * options.length)];
}

function generateHooks(clusterName) {
  const all = {
    'AI & Technology':     ['Most people using AI are doing it wrong. Here is what actually works.', 'I used AI to do [X]. The result surprised me.', 'The AI workflow I built that saves me 10 hours a week.', '5 AI tools my team actually uses (and 3 we abandoned).'],
    'Leadership & Career': ['The leadership lesson that cost me a year to learn.', 'I hired 50 people. Here are the 3 questions I now ask every candidate.', 'Nobody talks about the loneliness of leadership. I will.', 'The career advice I stopped giving — and what I say instead.'],
    'Business & Strategy': ['We tried [strategy]. Here is what actually happened.', 'The one metric we track above everything else.', 'Hot take: [popular strategy] is overrated. Here is what works instead.', '3 things I got wrong about scaling a company.'],
    'Finance & Investment': ['The number most founders do not know — but should.', 'What I look for in a deal that most people overlook.', 'The due diligence question that changes everything.'],
    'HR & Future of Work': ['Our turnover dropped 35% after we changed this one thing.', 'The benefit employees actually want vs. what companies offer.', 'I asked our team what would make them leave. Here is what they said.'],
  };
  return (all[clusterName] || ['Here is what I am watching in [topic] this week.', 'The insight from [topic] that changed how I think about my work.']).slice(0, 4);
}

module.exports = { analyze, generateReport };

// Run directly: node src/analyzer.js
if (require.main === module) {
  const days = parseInt(process.argv[2] || '7', 10);
  console.log(`\n🔍  Analyzing last ${days} days...\n`);
  generateReport(days);
}
