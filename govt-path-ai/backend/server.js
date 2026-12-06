const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb, queryAll, queryOne, runSql } = require('./db');
const { seed } = require('./seed');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'govtpath-ai-dev-secret-key-2026';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

function slugify(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required' });
  }
  next();
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'GovtPath AI' });
});

// Auth: Register Student
app.post('/api/auth/register', async (req, res) => {
  try {
    const db = await getDb();
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
    }
    const existing = queryOne(db, `SELECT id FROM users WHERE email = ?`, [email.trim().toLowerCase()]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const hash = bcrypt.hashSync(password, 10);
    runSql(
      db,
      `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')`,
      [name.trim(), email.trim().toLowerCase(), hash]
    );
    const user = queryOne(db, `SELECT id, name, email, role FROM users WHERE email = ?`, [email.trim().toLowerCase()]);
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Auth: Login (Student or Admin)
app.post('/api/auth/login', async (req, res) => {
  try {
    const db = await getDb();
    const { email, password, portal } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const userRow = queryOne(db, `SELECT * FROM users WHERE email = ?`, [email.trim().toLowerCase()]);
    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (portal === 'admin' && userRow.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access is restricted to authorized administrative personnel.' });
    }
    const user = { id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Auth: Current user
app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// Categories with live exam counts
app.get('/api/categories', async (req, res) => {
  const db = await getDb();
  const rows = queryAll(
    db,
    `SELECT c.id, c.name, c.slug, c.display_order, COUNT(e.id) as exam_count
     FROM categories c
     LEFT JOIN exams e ON e.category = c.name
     GROUP BY c.id
     ORDER BY c.display_order ASC`
  );
  res.json({ categories: rows });
});

// Exams list with search, category, region filters
app.get('/api/exams', async (req, res) => {
  const db = await getDb();
  const { q = '', category = '', region = '' } = req.query;
  let sql = `SELECT * FROM exams WHERE 1=1`;
  const params = [];
  if (q.trim()) {
    sql += ` AND (LOWER(name) LIKE ? OR LOWER(organization) LIKE ? OR LOWER(category) LIKE ? OR LOWER(description) LIKE ?)`;
    const like = `%${q.trim().toLowerCase()}%`;
    params.push(like, like, like, like);
  }
  if (category && category !== 'All categories') {
    sql += ` AND category = ?`;
    params.push(category);
  }
  if (region && region !== 'All regions') {
    sql += ` AND region = ?`;
    params.push(region);
  }
  sql += ` ORDER BY id ASC`;
  const exams = queryAll(db, sql, params).map((e) => ({
    ...e,
    subjects: JSON.parse(e.subjects_json || '[]'),
    related_slugs: JSON.parse(e.related_slugs_json || '[]')
  }));
  res.json({ exams, total: exams.length });
});

// Single exam details by slug
app.get('/api/exams/:slug', async (req, res) => {
  const db = await getDb();
  const exam = queryOne(db, `SELECT * FROM exams WHERE slug = ?`, [req.params.slug]);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const relatedSlugs = JSON.parse(exam.related_slugs_json || '[]');
  let relatedExams = [];
  if (relatedSlugs.length > 0) {
    const placeholders = relatedSlugs.map(() => '?').join(',');
    relatedExams = queryAll(db, `SELECT id, slug, name, category FROM exams WHERE slug IN (${placeholders})`, relatedSlugs);
  } else {
    relatedExams = queryAll(
      db,
      `SELECT id, slug, name, category FROM exams WHERE category = ? AND id != ? LIMIT 4`,
      [exam.category, exam.id]
    );
  }

  res.json({
    exam: {
      ...exam,
      subjects: JSON.parse(exam.subjects_json || '[]'),
      related_slugs: relatedSlugs
    },
    relatedExams
  });
});

// Add custom exam
app.post('/api/exams', async (req, res) => {
  try {
    const db = await getDb();
    const {
      name,
      category = 'Other Govt & Professional',
      organization,
      qualification = 'Graduate',
      level = 'Graduate',
      region = 'All India',
      official_website = '',
      description = '',
      subjectsText = '',
      topicsText = ''
    } = req.body;

    if (!name || !organization) {
      return res.status(400).json({ error: 'Examination name and conducting organization are required.' });
    }

    const baseSlug = slugify(name);
    const existing = queryOne(db, `SELECT id FROM exams WHERE slug = ?`, [baseSlug]);
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const subjectNames = subjectsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const topicLines = topicsText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean);

    const subjects =
      subjectNames.length > 0
        ? subjectNames.map((s, idx) => ({
            name: s,
            topics: topicLines.length > 0 ? topicLines.filter((_, i) => i % subjectNames.length === idx) : ['Core Concepts', 'Practice & Revision']
          }))
        : [{ name: 'General Syllabus', topics: topicLines.length > 0 ? topicLines : ['Core Concepts', 'Mock Practice'] }];

    runSql(
      db,
      `INSERT INTO exams (slug, name, category, organization, level, qualification, region, official_website, description, subjects_json, related_slugs_json, is_custom)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 1)`,
      [
        slug,
        name.trim(),
        category,
        organization.trim(),
        level,
        qualification,
        region,
        official_website,
        description.trim() || `Custom examination added for ${organization.trim()}.`,
        JSON.stringify(subjects)
      ]
    );

    const created = queryOne(db, `SELECT * FROM exams WHERE slug = ?`, [slug]);
    // Seed 1 default practice question so practice works immediately
    const firstSubj = subjects[0];
    runSql(
      db,
      `INSERT INTO questions (exam_id, subject, topic, question_text, options_json, correct_index, explanation, difficulty)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        created.id,
        firstSubj.name,
        firstSubj.topics[0] || 'Core Concepts',
        `[${created.name}] Which study approach best prepares you for ${firstSubj.name}?`,
        JSON.stringify([
          'Structured syllabus coverage with daily timed practice',
          'Skipping mock tests until the final day',
          'Ignoring previous exam patterns',
          'None of the above'
        ]),
        0,
        `Consistent topic-by-topic coverage and timed practice in ${firstSubj.name} builds accuracy for ${created.name}.`,
        'Medium'
      ]
    );

    res.status(201).json({
      exam: { ...created, subjects }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin delete exam
app.delete('/api/exams/:id', authMiddleware, adminOnly, async (req, res) => {
  const db = await getDb();
  runSql(db, `DELETE FROM exams WHERE id = ?`, [Number(req.params.id)]);
  res.json({ deleted: true });
});

// My Exams (Authenticated)
app.get('/api/my-exams', authMiddleware, async (req, res) => {
  const db = await getDb();
  const rows = queryAll(
    db,
    `SELECT e.*, ue.added_at, ue.bookmarked
     FROM user_exams ue
     JOIN exams e ON e.id = ue.exam_id
     WHERE ue.user_id = ?
     ORDER BY ue.added_at DESC`,
    [req.user.id]
  );

  const enriched = rows.map((e) => {
    const subjects = JSON.parse(e.subjects_json || '[]');
    const totalTopics = subjects.reduce((acc, s) => acc + (s.topics ? s.topics.length : 0), 0);
    const completedRows = queryAll(
      db,
      `SELECT subject, topic FROM topic_progress WHERE user_id = ? AND exam_id = ? AND completed = 1`,
      [req.user.id, e.id]
    );
    const completedTopics = completedRows.map((r) => `${r.subject}::${r.topic}`);
    const roadmap = queryOne(db, `SELECT daily_hours, level, weeks_json FROM roadmaps WHERE user_id = ? AND exam_id = ?`, [
      req.user.id,
      e.id
    ]);
    return {
      ...e,
      subjects,
      totalTopics,
      completedCount: completedRows.length,
      completedTopics,
      progressPct: totalTopics > 0 ? Math.round((completedRows.length / totalTopics) * 100) : 0,
      roadmap: roadmap ? { ...roadmap, weeks: JSON.parse(roadmap.weeks_json || '[]') } : null
    };
  });

  res.json({ myExams: enriched });
});

app.post('/api/my-exams', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { examId } = req.body;
  if (!examId) return res.status(400).json({ error: 'examId required' });
  runSql(
    db,
    `INSERT OR IGNORE INTO user_exams (user_id, exam_id, bookmarked) VALUES (?, ?, 1)`,
    [req.user.id, Number(examId)]
  );
  res.status(201).json({ added: true, examId: Number(examId) });
});

app.delete('/api/my-exams/:examId', authMiddleware, async (req, res) => {
  const db = await getDb();
  runSql(db, `DELETE FROM user_exams WHERE user_id = ? AND exam_id = ?`, [req.user.id, Number(req.params.examId)]);
  res.json({ removed: true });
});

// Rule-based Study Roadmap Generator
app.post('/api/roadmap/generate', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { examId, dailyHours = 4, level = 'Intermediate' } = req.body;
  const exam = queryOne(db, `SELECT * FROM exams WHERE id = ?`, [Number(examId)]);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const subjects = JSON.parse(exam.subjects_json || '[]');
  const flatTopics = [];
  for (const s of subjects) {
    for (const t of s.topics || []) {
      flatTopics.push({ subject: s.name, topic: t });
    }
  }

  // Rule-based pacing: Beginner = fewer topics/week (more time), Advanced = faster pace
  const hours = Math.max(1, Math.min(14, Number(dailyHours) || 4));
  const multiplier = level === 'Beginner' ? 0.75 : level === 'Advanced' ? 1.35 : 1.0;
  const topicsPerWeek = Math.max(1, Math.round((hours / 2) * multiplier));

  const weeks = [];
  for (let i = 0; i < flatTopics.length; i += topicsPerWeek) {
    const slice = flatTopics.slice(i, i + topicsPerWeek);
    weeks.push({
      week: weeks.length + 1,
      focus: slice.map((x) => `${x.subject}: ${x.topic}`),
      items: slice,
      recommendedHours: hours * 7
    });
  }
  if (weeks.length > 0) {
    weeks.push({
      week: weeks.length + 1,
      focus: ['Full-Length Mock Tests', 'Weak-Area Revision & Error Log'],
      items: [{ subject: 'Revision', topic: 'Full Syllabus Mock & Review' }],
      recommendedHours: hours * 7
    });
  }

  runSql(
    db,
    `INSERT INTO roadmaps (user_id, exam_id, daily_hours, level, weeks_json)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, exam_id) DO UPDATE SET daily_hours = excluded.daily_hours, level = excluded.level, weeks_json = excluded.weeks_json, created_at = CURRENT_TIMESTAMP`,
    [req.user.id, exam.id, hours, level, JSON.stringify(weeks)]
  );

  res.json({ roadmap: { examId: exam.id, dailyHours: hours, level, weeks } });
});

// Toggle topic completion
app.post('/api/progress/toggle', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { examId, subject, topic, completed } = req.body;
  runSql(
    db,
    `INSERT INTO topic_progress (user_id, exam_id, subject, topic, completed)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, exam_id, subject, topic) DO UPDATE SET completed = excluded.completed, updated_at = CURRENT_TIMESTAMP`,
    [req.user.id, Number(examId), subject, topic, completed ? 1 : 0]
  );
  res.json({ ok: true });
});

// Overall student progress & accuracy
app.get('/api/progress', authMiddleware, async (req, res) => {
  const db = await getDb();
  const attemptStats = queryOne(
    db,
    `SELECT COUNT(*) as total_attempts, COALESCE(SUM(is_correct), 0) as correct_attempts
     FROM practice_attempts WHERE user_id = ?`,
    [req.user.id]
  );
  const completedTopics = queryOne(
    db,
    `SELECT COUNT(*) as cnt FROM topic_progress WHERE user_id = ? AND completed = 1`,
    [req.user.id]
  );
  const myExamCount = queryOne(
    db,
    `SELECT COUNT(*) as cnt FROM user_exams WHERE user_id = ?`,
    [req.user.id]
  );

  const totalAttempts = attemptStats ? attemptStats.total_attempts : 0;
  const correctAttempts = attemptStats ? attemptStats.correct_attempts : 0;
  const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

  res.json({
    totalAttempts,
    correctAttempts,
    accuracy,
    completedTopics: completedTopics ? completedTopics.cnt : 0,
    myExamCount: myExamCount ? myExamCount.cnt : 0
  });
});

// Daily Practice Questions
app.get('/api/practice/:examId', authMiddleware, async (req, res) => {
  const db = await getDb();
  const questions = queryAll(
    db,
    `SELECT id, exam_id, subject, topic, question_text, options_json, difficulty FROM questions WHERE exam_id = ?`,
    [Number(req.params.examId)]
  ).map((q) => ({
    ...q,
    options: JSON.parse(q.options_json || '[]')
  }));
  res.json({ questions });
});

app.post('/api/practice/submit', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { questionId, selectedIndex } = req.body;
  const q = queryOne(db, `SELECT * FROM questions WHERE id = ?`, [Number(questionId)]);
  if (!q) return res.status(404).json({ error: 'Question not found' });

  const isCorrect = Number(selectedIndex) === q.correct_index ? 1 : 0;
  runSql(
    db,
    `INSERT INTO practice_attempts (user_id, question_id, exam_id, selected_index, is_correct) VALUES (?, ?, ?, ?, ?)`,
    [req.user.id, q.id, q.exam_id, Number(selectedIndex), isCorrect]
  );

  res.json({
    isCorrect: Boolean(isCorrect),
    correctIndex: q.correct_index,
    explanation: q.explanation
  });
});

// Admin Portal Endpoints
app.get('/api/admin/stats', authMiddleware, adminOnly, async (req, res) => {
  const db = await getDb();
  const users = queryOne(db, `SELECT COUNT(*) as cnt FROM users`).cnt;
  const exams = queryOne(db, `SELECT COUNT(*) as cnt FROM exams`).cnt;
  const customExams = queryOne(db, `SELECT COUNT(*) as cnt FROM exams WHERE is_custom = 1`).cnt;
  const questions = queryOne(db, `SELECT COUNT(*) as cnt FROM questions`).cnt;
  const attempts = queryOne(db, `SELECT COUNT(*) as cnt FROM practice_attempts`).cnt;
  const userList = queryAll(db, `SELECT id, name, email, role, created_at FROM users ORDER BY id DESC LIMIT 50`);
  res.json({ stats: { users, exams, customExams, questions, attempts }, users: userList });
});

app.post('/api/admin/questions', authMiddleware, adminOnly, async (req, res) => {
  const db = await getDb();
  const { examId, subject, topic, question_text, options, correct_index, explanation, difficulty = 'Medium' } = req.body;
  if (!examId || !question_text || !Array.isArray(options) || options.length < 2) {
    return res.status(400).json({ error: 'Valid examId, question_text, and at least 2 options are required.' });
  }
  runSql(
    db,
    `INSERT INTO questions (exam_id, subject, topic, question_text, options_json, correct_index, explanation, difficulty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [Number(examId), subject || 'General', topic || 'Core', question_text, JSON.stringify(options), Number(correct_index) || 0, explanation || '', difficulty]
  );
  res.status(201).json({ created: true });
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

async function start() {
  await seed();
  app.listen(PORT, () => {
    console.log(`GovtPath AI server running at http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
