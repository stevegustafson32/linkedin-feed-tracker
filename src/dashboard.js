/**
 * dashboard.js — Simple Express web dashboard
 * Opens at http://localhost:3742
 * Shows: recent posts, top authors, cluster breakdown, last runs
 */

const express  = require('express');
const path     = require('path');
const fs       = require('fs');
const { getPostsSince, getTopAuthors, getLastRuns, getRecentDates, getConfig, exportPostsCSV } = require('./database');
const { analyze } = require('./analyzer');

const app  = express();
const PORT = 3742;

app.use(express.static(path.join(__dirname, '..', 'public')));

// ── API endpoints ─────────────────────────────────────────────────────────────

app.get('/api/status', (req, res) => {
  const runs  = getLastRuns(5);
  const dates = getRecentDates(7);
  const user  = getConfig('linkedin_user', 'Unknown');
  res.json({ user, runs, dates });
});

app.get('/api/feed', (req, res) => {
  const days = parseInt(req.query.days || '7', 10);
  const since = new Date();
  since.setDate(since.getDate() - days);
  const posts = getPostsSince(since.toISOString());
  res.json({ posts, total: posts.length });
});

app.get('/api/analysis', (req, res) => {
  const days = parseInt(req.query.days || '7', 10);
  try {
    const data = analyze(days);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/reports', (req, res) => {
  const reportsDir = path.join(__dirname, '..', 'data', 'reports');
  if (!fs.existsSync(reportsDir)) return res.json([]);
  const files = fs.readdirSync(reportsDir)
    .filter(f => f.endsWith('.md'))
    .sort()
    .reverse()
    .slice(0, 10)
    .map(f => ({
      name: f,
      date: f.split('-').slice(0, 3).join('-'),
      path: `/api/report/${f}`,
    }));
  res.json(files);
});

app.get('/api/report/:filename', (req, res) => {
  const file = path.join(__dirname, '..', 'data', 'reports', req.params.filename);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Not found' });
  res.type('text/markdown').send(fs.readFileSync(file, 'utf8'));
});

// ── Phase 2: CSV export ───────────────────────────────────────────────────────

app.get('/api/export', (req, res) => {
  const days = parseInt(req.query.days || '7', 10);
  const to   = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - days);

  try {
    const csv      = exportPostsCSV(from.toISOString(), to.toISOString());
    const filename = `linkedin-posts-${from.toISOString().split('T')[0]}-to-${to.toISOString().split('T')[0]}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Phase 3: Drafts ───────────────────────────────────────────────────────────

const DRAFTS_DIR = path.join(__dirname, '..', 'data', 'drafts');

app.get('/api/drafts', (req, res) => {
  if (!fs.existsSync(DRAFTS_DIR)) return res.json([]);
  const files = fs.readdirSync(DRAFTS_DIR)
    .filter(f => f.endsWith('.md'))
    .sort()
    .reverse()
    .slice(0, 20)
    .map(f => ({
      name: f,
      date: f.split('-drafts')[0],
      path: `/api/draft/${f}`,
    }));
  res.json(files);
});

app.get('/api/draft/:filename', (req, res) => {
  const safe = path.basename(req.params.filename); // prevent path traversal
  const file = path.join(DRAFTS_DIR, safe);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Not found' });
  res.type('text/markdown').send(fs.readFileSync(file, 'utf8'));
});

// ── Health check endpoint ─────────────────────────────────────────────────────

app.get('/api/health', async (req, res) => {
  try {
    const { checkHealth } = require('./health');
    const result = await checkHealth();
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// Serve the single-page dashboard for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

function startDashboard() {
  app.listen(PORT, () => {
    console.log(`\n🌐  Dashboard running at: http://localhost:${PORT}`);
  });
}

module.exports = { startDashboard };
if (require.main === module) startDashboard();
