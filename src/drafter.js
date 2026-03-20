/**
 * drafter.js — LinkedIn post draft generator (Phase 3)
 *
 * Reads your feed analysis and generates 5 fully-written LinkedIn post drafts:
 *   - 3 posts targeting your top trending clusters
 *   - 1 post targeting the content gap (underserved topic)
 *   - 1 post repurposing the highest-engagement idea from your feed
 *
 * Output: ./data/drafts/YYYY-MM-DD-drafts.md
 * Run:    npm run draft
 */

const fs   = require('fs');
const path = require('path');
const { analyze } = require('./analyzer');
const { logDraft } = require('./database');

const DRAFTS_DIR = path.join(__dirname, '..', 'data', 'drafts');
if (!fs.existsSync(DRAFTS_DIR)) fs.mkdirSync(DRAFTS_DIR, { recursive: true });

// ── Post structure templates ──────────────────────────────────────────────────
// Each uses: Hook → Bridge → Body (3 punchy points) → Reflection → CTA
// Optimized for LinkedIn's algorithm: 1200-1500 chars, no links in body

const POST_STRUCTURES = {

  'AI & Technology': {
    hook:   [
      'Most people using AI tools are optimizing the wrong thing.',
      'I spent weeks testing AI workflows. Most of them are theater.',
      'The AI use case nobody in my network is talking about — but should be.',
      '3 months ago I started using AI differently. Here\'s what changed.',
    ],
    bridge: [
      'Here\'s what I mean:',
      'Let me explain.',
      'The pattern I kept seeing:',
      'What actually matters:',
    ],
    points: [
      ['Speed is not the goal. Clarity is the goal. AI helps you think faster only if you already know what you\'re thinking.', 'The best use I\'ve found: stress-testing my own assumptions before a meeting, not generating content after it.', 'The teams getting real ROI from AI are the ones who changed their process, not just their tools.'],
      ['Most AI adoption is bottom-up by default. The people who get real value are using it top-down — starting from decisions, not tasks.', 'The question I now ask every tool: does this make me better at judgment, or does it replace judgment?', 'There\'s a version of AI adoption that makes organizations faster. And a version that makes them confidently wrong, faster.'],
    ],
    cta: [
      'What\'s the one AI workflow that actually moved the needle for you?',
      'What are you using AI for that surprised you?',
      'Genuinely curious: where has AI helped you think, not just produce?',
    ],
  },

  'Leadership & Career': {
    hook: [
      'The leadership advice I wish someone gave me 5 years ago:',
      'I promoted the wrong person once. It cost us 8 months.',
      'The best leaders I\'ve worked with all do this one thing differently.',
      'Nobody tells you this about leadership until it\'s too late.',
    ],
    bridge: [
      'What I learned from it:',
      'Here\'s the thing:',
      'The pattern I noticed:',
      'And it\'s not what you think:',
    ],
    points: [
      ['Clarity is a form of kindness. Vague feedback isn\'t gentle — it\'s a delay tax on the person receiving it.', 'The best managers I\'ve had made me feel seen and challenged at the same time. That combination is rare and worth protecting.', 'Trust is built in inches and lost in feet. The fastest way to lose it is to be inconsistent, not wrong.'],
      ['The people who grow fastest are the ones who actively seek the feedback others avoid giving.', 'Promotion decisions shouldn\'t surprise anyone. If they do, you\'ve been unclear about what you value.', 'The hardest leadership skill isn\'t strategy or vision — it\'s being willing to have the conversation you\'ve been avoiding.'],
    ],
    cta: [
      'What\'s the leadership lesson you had to learn the hard way?',
      'What do you wish you knew earlier about managing people?',
      'What\'s one thing that changed how you think about leadership?',
    ],
  },

  'Business & Strategy': {
    hook: [
      'The strategy everyone recommends — and why it failed us.',
      '3 decisions that changed our trajectory. None were obvious at the time.',
      'We almost killed the company doing this. Then we stopped.',
      'Hot take: most "growth strategies" are just activity dressed up as direction.',
    ],
    bridge: [
      'What we actually did:',
      'The real lesson:',
      'What I\'d tell myself now:',
      'Here\'s what changed everything:',
    ],
    points: [
      ['We were optimizing for speed when we should have been optimizing for repeatability. Fast chaos doesn\'t compound.', 'The best growth insight we had came from looking at churn, not acquisition. Understanding why people left told us more than why people came.', 'Strategy is just prioritization with a story. The story matters for alignment. The prioritization is what actually ships.'],
      ['The metric we ignored the longest was the one that mattered most. It\'s almost always the one that\'s uncomfortable to measure.', 'We built for the customer we wanted instead of the customer we had. It cost us a year to course-correct.', 'The best business decisions I\'ve made were the ones I made slowly and the ones I made quickly. The dangerous ones were the ones I made at medium speed — fast enough to avoid rigor, slow enough to accumulate bias.'],
    ],
    cta: [
      'What\'s the strategic mistake you\'ve seen most often?',
      'What\'s a business assumption you held that turned out to be wrong?',
      'What\'s the decision you\'re most glad you made slowly?',
    ],
  },

  'Finance & Investment': {
    hook: [
      'The metric most founders ignore until it\'s too late.',
      'What your cap table is actually telling you (that nobody says out loud).',
      'I asked 15 CFOs what they wish founders understood. Same answer every time.',
      '3 financial red flags that look like green lights from the outside.',
    ],
    bridge: [
      'Here\'s what I mean:',
      'The pattern I keep seeing:',
      'What nobody says clearly enough:',
      'Here\'s the short version:',
    ],
    points: [
      ['Cash flow timing is not the same as profitability. You can be profitable on paper and dead in your bank account.', 'The number that matters most isn\'t revenue — it\'s the ratio between what it costs to get a customer and how long they stay. Everything else is a footnote.', 'Most financial conversations happen too late. By the time the problem is obvious, the options have already narrowed significantly.'],
      ['Founders who understand unit economics make better product decisions. It\'s not just a finance conversation.', 'The hardest thing to explain to a board: the difference between a timing problem and a structural problem. They look identical for the first six months.', 'Burn rate is easy to track. Runway is easy to calculate. The hard part is being honest about the assumptions underneath both numbers.'],
    ],
    cta: [
      'What\'s the financial lesson you learned later than you should have?',
      'What\'s the one metric you track above everything else?',
      'What do you wish someone had told you about the financial side of building?',
    ],
  },

  'HR & Future of Work': {
    hook: [
      'We changed one thing about our benefits. Retention jumped.',
      'The employee perk nobody asks for — but everyone wants.',
      'What employees actually care about in 2025. It\'s not the ping-pong table.',
      'The real reason people leave isn\'t compensation. It\'s something harder to fix.',
    ],
    bridge: [
      'What we found:',
      'Here\'s what the data showed:',
      'The insight that changed how we think about this:',
      'Here\'s what actually moved the needle:',
    ],
    points: [
      ['People don\'t quit companies. They quit unclear expectations, unavailable managers, and unchallenging work — roughly in that order.', 'The best retention tool isn\'t a benefit. It\'s a manager who helps you grow. That\'s not scalable, which is why it\'s rare and valuable.', 'Perks attract. Culture retains. Most companies optimize perks because culture is harder to measure and harder to change.'],
      ['The difference between high-performing teams and average teams isn\'t talent density — it\'s psychological safety. People do their best work when it\'s safe to say something isn\'t working.', 'The most underrated retention driver: giving people work that matters and then getting out of the way. Autonomy compounds faster than any compensation adjustment.', 'The future of work isn\'t remote vs. office. It\'s whether the work is worth the tradeoff — whatever the tradeoff is.'],
    ],
    cta: [
      'What\'s the one people decision you\'d make differently?',
      'What\'s changed most about how you think about team culture?',
      'What do your best team members have in common?',
    ],
  },

  'Sustainability & ESG': {
    hook: [
      'ESG reporting is broken. Here\'s a better way to think about it.',
      'The climate metric that actually changes behavior (and the ones that don\'t).',
      'The gap between what companies say about sustainability and what they measure is still enormous.',
    ],
    bridge: ['What I keep noticing:', 'Here\'s the problem:', 'The insight that stuck with me:'],
    points: [
      ['The hardest part of sustainability isn\'t the goals — it\'s building the measurement infrastructure to know whether you\'re hitting them.', 'Scope 3 emissions will define the next decade of corporate strategy whether companies want to engage with it or not.', 'The ESG frameworks that stick are the ones that connect to business outcomes — not the ones that exist purely for compliance.'],
    ],
    cta: ['What\'s the sustainability metric you think actually matters?', 'Where have you seen ESG done well vs. done for show?'],
  },

  'Personal Stories': {
    hook: [
      'I failed publicly. Here\'s what that taught me.',
      'The call that changed how I think about everything.',
      'I made a decision I was wrong about for two years before I admitted it.',
      'The hardest professional moment I\'ve had — and what came out of it.',
    ],
    bridge: ['The thing I didn\'t expect:', 'Here\'s what I learned:', 'What I\'d tell myself now:', 'Looking back:'],
    points: [
      ['Failure in public is uncomfortable. What\'s more uncomfortable is realizing the failure was avoidable and you knew it.', 'The people who came out stronger from hard moments weren\'t the ones who avoided them — they were the ones who processed them faster.', 'The lesson I keep coming back to: be honest sooner. With yourself first, then with everyone else.'],
    ],
    cta: ['What\'s the hard lesson that shaped how you work?', 'What do you know now that you wish you\'d known earlier?'],
  },

  'Industry News': {
    hook: [
      'The stat from this week that nobody is talking about enough.',
      'What this data point actually means for our industry:',
      'Three things I took away from the news this week.',
      'The trend everyone is watching — but not the angle that matters.',
    ],
    bridge: ['Here\'s my read:', 'What this means in practice:', 'The implication I keep thinking about:'],
    points: [
      ['The headline number is rarely the interesting number. The interesting number is usually buried in the footnotes or the methodology section.', 'Most industry news rewards reaction over reflection. The analysts who add value are the ones who tell you what to do differently, not just what happened.', 'Data without context is just noise. The context that matters is: who it affects, over what time period, and what decision it should change.'],
    ],
    cta: ['What\'s your read on this?', 'What are you watching in this space?', 'What does this change for you?'],
  },
};

const DEFAULT_STRUCTURE = {
  hook:   ['Here\'s what I\'ve been thinking about this week:', 'The idea I can\'t stop coming back to:', 'Something worth sharing:'],
  bridge: ['Here\'s the thing:', 'What I\'ve found:', 'The core insight:'],
  points: [['The most valuable things are often the hardest to measure.', 'The patterns that matter tend to show up slowly, then all at once.', 'The difference between good and great is usually a decision that gets made (or avoided) early.']],
  cta:    ['What\'s your take?', 'What am I missing here?'],
};

// ── Draft builder ─────────────────────────────────────────────────────────────

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildPost(clusterName, context = '') {
  const template = POST_STRUCTURES[clusterName] || DEFAULT_STRUCTURE;
  const hook     = pick(template.hook);
  const bridge   = pick(template.bridge);
  const pointSet = pick(template.points);
  const cta      = pick(template.cta);

  const body = pointSet.map((p, i) => `${i + 1}. ${p}`).join('\n\n');

  return [
    hook,
    '',
    bridge,
    '',
    body,
    '',
    context ? `Context from your feed this week: ${context}` : '',
    context ? '' : null,
    cta,
  ].filter(l => l !== null).join('\n').trim();
}

// ── Main draft generator ──────────────────────────────────────────────────────

function generateDrafts(days = 7) {
  const data = analyze(days);

  if (data.totalPosts === 0) {
    console.log('No posts in database yet. Run: npm run collect');
    return null;
  }

  const today    = new Date().toISOString().split('T')[0];
  const fromDate = new Date(data.from).toISOString().split('T')[0];
  const drafts   = [];

  // ── Draft 1-3: Top 3 trending clusters ────────────────────────────────────
  const top3 = data.sortedClusters.slice(0, 3);
  for (const cluster of top3) {
    const topPost  = [...cluster.posts].sort((a, b) => (b.comments * 15 + b.likes) - (a.comments * 15 + a.likes))[0];
    const context  = topPost
      ? `${topPost.author_name} posted "${topPost.content.substring(0, 80)}..." and got ${topPost.likes} likes, ${topPost.comments} comments.`
      : '';

    drafts.push({
      title:   `Draft ${drafts.length + 1}: ${cluster.name}`,
      reason:  `${cluster.posts.length} posts on this topic in your feed this week — highest volume cluster. ${topPost ? `Top performer: ${topPost.author_name} (${topPost.comments} comments).` : ''}`,
      content: buildPost(cluster.name, context),
    });
  }

  // ── Draft 4: Content gap opportunity ──────────────────────────────────────
  const allSeedNames   = Object.keys(POST_STRUCTURES);
  const activeNames    = new Set(data.sortedClusters.map(c => c.name));
  const gapCluster     = allSeedNames.find(n => !activeNames.has(n)) || 'Personal Stories';

  drafts.push({
    title:   `Draft ${drafts.length + 1}: Gap Opportunity — ${gapCluster}`,
    reason:  `Your network is barely posting on ${gapCluster} this week. First-mover advantage — low competition for attention in this space right now.`,
    content: buildPost(gapCluster),
  });

  // ── Draft 5: Repurpose the week's highest-engagement post ─────────────────
  const topEngaged   = data.topPosts[0];
  const repurposeCluster = topEngaged ? (data.sortedClusters.find(c =>
    c.posts.some(p => p.id === topEngaged.id)
  )?.name || 'Business & Strategy') : 'Business & Strategy';

  const repurposeContext = topEngaged
    ? `Inspired by: "${topEngaged.content.substring(0, 100)}..." by ${topEngaged.author_name} (${topEngaged.likes} likes, ${topEngaged.comments} comments)`
    : '';

  drafts.push({
    title:   `Draft ${drafts.length + 1}: High-Engagement Angle — ${repurposeCluster}`,
    reason:  `This is a variation on the highest-engagement post in your feed this week. The topic is resonating — your angle will differentiate you.`,
    content: buildPost(repurposeCluster, repurposeContext),
  });

  // ── Write Markdown output ─────────────────────────────────────────────────
  const lines = [];
  lines.push(`# LinkedIn Post Drafts — ${today}`);
  lines.push(`_Based on ${data.totalPosts} posts from ${data.uniqueAuthors} authors in your feed (${fromDate} → ${today})_`);
  lines.push('');
  lines.push('> **How to use these:** Each draft is a starting point. Edit the specifics to add your personal story, company context, or recent experience. The hook and structure are built to perform — personalize the middle.');
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const draft of drafts) {
    lines.push(`## ${draft.title}`);
    lines.push('');
    lines.push(`**Why this works this week:** ${draft.reason}`);
    lines.push('');
    lines.push('**Draft:**');
    lines.push('');
    lines.push('```');
    lines.push(draft.content);
    lines.push('```');
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  lines.push('## Hook Library (extras from your feed trends)');
  lines.push('');
  lines.push('Copy-paste these openers for future posts:');
  lines.push('');
  for (const cluster of data.sortedClusters.slice(0, 5)) {
    const t = POST_STRUCTURES[cluster.name];
    if (t) {
      lines.push(`**${cluster.name}:**`);
      t.hook.slice(0, 2).forEach(h => lines.push(`- ${h}`));
      lines.push('');
    }
  }

  const markdown = lines.join('\n');
  const filename = `${today}-drafts.md`;
  const filepath = path.join(DRAFTS_DIR, filename);
  fs.writeFileSync(filepath, markdown, 'utf8');

  // Log to DB
  try {
    logDraft({
      created_at:    new Date().toISOString(),
      filename,
      days_analyzed: days,
      draft_count:   drafts.length,
    });
  } catch {}

  console.log(`\n✍️   ${drafts.length} post drafts written to: ${filepath}`);
  return { path: filepath, filename, count: drafts.length, data };
}

module.exports = { generateDrafts };

// Run directly: node src/drafter.js [days]
if (require.main === module) {
  const days = parseInt(process.argv[2] || '7', 10);
  console.log(`\n✍️   Generating post drafts from last ${days} days...\n`);
  const result = generateDrafts(days);
  if (!result) process.exit(1);
}
