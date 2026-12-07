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
app.use('/api', async (req, res, next) => {
  try {
    await ensureReady();
    next();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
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
    const regSetting = await queryOne(db, `SELECT value FROM app_settings WHERE key = 'allow_registration'`);
    if (regSetting && regSetting.value === 'false') {
      return res.status(403).json({ error: 'Public registration is disabled by the Main Admin.' });
    }
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
    }
    const existing = await queryOne(db, `SELECT id FROM users WHERE email = ?`, [email.trim().toLowerCase()]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const hash = bcrypt.hashSync(password, 10);
    await runSql(
      db,
      `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')`,
      [name.trim(), email.trim().toLowerCase(), hash]
    );
    const user = await queryOne(db, `SELECT id, name, email, role FROM users WHERE email = ?`, [email.trim().toLowerCase()]);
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
    const userRow = await queryOne(db, `SELECT * FROM users WHERE email = ?`, [email.trim().toLowerCase()]);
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
  const rows = await queryAll(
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
  const exams = await queryAll(db, sql, params).map((e) => ({
    ...e,
    subjects: JSON.parse(e.subjects_json || '[]'),
    related_slugs: JSON.parse(e.related_slugs_json || '[]')
  }));
  res.json({ exams, total: exams.length });
});

// Single exam details by slug
app.get('/api/exams/:slug', async (req, res) => {
  const db = await getDb();
  const exam = await queryOne(db, `SELECT * FROM exams WHERE slug = ?`, [req.params.slug]);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const relatedSlugs = JSON.parse(exam.related_slugs_json || '[]');
  let relatedExams = [];
  if (relatedSlugs.length > 0) {
    const placeholders = relatedSlugs.map(() => '?').join(',');
    relatedExams = await queryAll(db, `SELECT id, slug, name, category FROM exams WHERE slug IN (${placeholders})`, relatedSlugs);
  } else {
    relatedExams = await queryAll(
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
    const existing = await queryOne(db, `SELECT id FROM exams WHERE slug = ?`, [baseSlug]);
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

    await runSql(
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

    const created = await queryOne(db, `SELECT * FROM exams WHERE slug = ?`, [slug]);
    // Seed 1 default practice question so practice works immediately
    const firstSubj = subjects[0];
    await runSql(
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
  await runSql(db, `DELETE FROM exams WHERE id = ?`, [Number(req.params.id)]);
  res.json({ deleted: true });
});

// My Exams (Authenticated)
app.get('/api/my-exams', authMiddleware, async (req, res) => {
  const db = await getDb();
  const rows = await queryAll(
    db,
    `SELECT e.*, ue.added_at, ue.bookmarked
     FROM user_exams ue
     JOIN exams e ON e.id = ue.exam_id
     WHERE ue.user_id = ?
     ORDER BY ue.added_at DESC`,
    [req.user.id]
  );

 const enriched = await Promise.all(
  rows.map(async (e) => {
    const subjects = JSON.parse(e.subjects_json || '[]');
    const totalTopics = subjects.reduce((acc, s) => acc + (s.topics ? s.topics.length : 0), 0);
    const completedRows = await queryAll(
      db,
      `SELECT subject, topic FROM topic_progress WHERE user_id = ? AND exam_id = ? AND completed = 1`,
      [req.user.id, e.id]
    );
    const completedTopics = completedRows.map((r) => `${r.subject}::${r.topic}`);
    const roadmap = await queryOne(db, `SELECT daily_hours, level, weeks_json FROM roadmaps WHERE user_id = ? AND exam_id = ?`, [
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
  }));

  res.json({ myExams: enriched });
});

app.post('/api/my-exams', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { examId } = req.body;
  if (!examId) return res.status(400).json({ error: 'examId required' });
  await runSql(
    db,
    `INSERT OR IGNORE INTO user_exams (user_id, exam_id, bookmarked) VALUES (?, ?, 1)`,
    [req.user.id, Number(examId)]
  );
  res.status(201).json({ added: true, examId: Number(examId) });
});

app.delete('/api/my-exams/:examId', authMiddleware, async (req, res) => {
  const db = await getDb();
  await runSql(db, `DELETE FROM user_exams WHERE user_id = ? AND exam_id = ?`, [req.user.id, Number(req.params.examId)]);
  res.json({ removed: true });
});

// Rule-based Study Roadmap Generator
app.post('/api/roadmap/generate', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { examId, dailyHours = 4, level = 'Intermediate' } = req.body;
  const exam = await queryOne(db, `SELECT * FROM exams WHERE id = ?`, [Number(examId)]);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const subjects = JSON.parse(exam.subjects_json || '[]');
  const diagRows = await queryAll(db, `SELECT subject, accuracy, status FROM diagnostic_results WHERE user_id = ? AND exam_id = ?`, [req.user.id, exam.id]);
  const diagMap = {};
  for (const d of diagRows) diagMap[d.subject] = d;
  const sortedSubjects = [...subjects].sort((a, b) => {
    const accA = diagMap[a.name] ? diagMap[a.name].accuracy : 50;
    const accB = diagMap[b.name] ? diagMap[b.name].accuracy : 50;
    return accA - accB;
  });
  const flatTopics = [];
  for (const s of sortedSubjects) {
    const tag = diagMap[s.name] && diagMap[s.name].status === 'Lagging' ? ' [Priority: Lagging]' : '';
    for (const t of s.topics || []) {
      flatTopics.push({ subject: s.name + tag, topic: t });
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

  await runSql(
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
  await runSql(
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
  const attemptStats = await queryOne(
    db,
    `SELECT COUNT(*) as total_attempts, COALESCE(SUM(is_correct), 0) as correct_attempts
     FROM practice_attempts WHERE user_id = ?`,
    [req.user.id]
  );
  const completedTopics = await queryOne(
    db,
    `SELECT COUNT(*) as cnt FROM topic_progress WHERE user_id = ? AND completed = 1`,
    [req.user.id]
  );
  const myExamCount = await queryOne(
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
  const questions = await queryAll(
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
  const q = await queryOne(db, `SELECT * FROM questions WHERE id = ?`, [Number(questionId)]);
  if (!q) return res.status(404).json({ error: 'Question not found' });

  const isCorrect = Number(selectedIndex) === q.correct_index ? 1 : 0;
  await runSql(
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

// Public App Settings (for announcement banner & registration status)
app.get('/api/settings', async (req, res) => {
  const db = await getDb();
  const rows = await queryAll(db, `SELECT key, value FROM app_settings`);
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

// Admin Portal Endpoints
app.get('/api/admin/stats', authMiddleware, adminOnly, async (req, res) => {
  const db = await getDb();
  const users = await queryOne(db, `SELECT COUNT(*) as cnt FROM users`).cnt;
  const exams = await queryOne(db, `SELECT COUNT(*) as cnt FROM exams`).cnt;
  const customExams = await queryOne(db, `SELECT COUNT(*) as cnt FROM exams WHERE is_custom = 1`).cnt;
  const questions = await queryOne(db, `SELECT COUNT(*) as cnt FROM questions`).cnt;
  const attempts = await queryOne(db, `SELECT COUNT(*) as cnt FROM practice_attempts`).cnt;
  const userList = await queryAll(db, `SELECT id, name, email, role, created_at FROM users ORDER BY id ASC LIMIT 100`);
  const settingsRows = await queryAll(db, `SELECT key, value FROM app_settings`);
  const settings = {};
  for (const r of settingsRows) settings[r.key] = r.value;
  res.json({ stats: { users, exams, customExams, questions, attempts }, users: userList, settings });
});

// Admin: Create any User ID & Password (student or admin)
app.post('/api/admin/users', authMiddleware, adminOnly, async (req, res) => {
  const db = await getDb();
  const { name, email, password, role = 'student' } = req.body;
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, email, and password (min 6 chars) are required.' });
  }
  if (!['student', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Role must be student or admin.' });
  }
  const cleanEmail = email.trim().toLowerCase();
  if (await queryOne(db, `SELECT id FROM users WHERE email = ?`, [cleanEmail])) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const hash = bcrypt.hashSync(password, 10);
  await runSql(db, `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`, [name.trim(), cleanEmail, hash, role]);
  const created = await queryOne(db, `SELECT id, name, email, role, created_at FROM users WHERE email = ?`, [cleanEmail]);
  res.status(201).json({ user: created });
});

// Admin: Update/Reset any User Password
app.patch('/api/admin/users/:id/password', authMiddleware, adminOnly, async (req, res) => {
  const db = await getDb();
  const { password } = req.body;
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  const hash = bcrypt.hashSync(password, 10);
  await runSql(db, `UPDATE users SET password_hash = ? WHERE id = ?`, [hash, Number(req.params.id)]);
  res.json({ updated: true });
});

// Admin: Delete any User ID (Main Admin ID #1 is protected)
app.delete('/api/admin/users/:id', authMiddleware, adminOnly, async (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === 1) {
    return res.status(403).json({ error: 'Default Main Admin ID (#1) cannot be deleted.' });
  }
  const db = await getDb();
  await runSql(db, `DELETE FROM users WHERE id = ?`, [targetId]);
  res.json({ deleted: true });
});

// Admin: Control Application Settings
app.put('/api/admin/settings', authMiddleware, adminOnly, async (req, res) => {
  const db = await getDb();
  const { allow_registration, announcement_banner } = req.body;
  if (allow_registration !== undefined) {
    await runSql(
      db,
      `INSERT INTO app_settings (key, value) VALUES ('allow_registration', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [String(allow_registration)]
    );
  }
  if (announcement_banner !== undefined) {
    await runSql(
      db,
      `INSERT INTO app_settings (key, value) VALUES ('announcement_banner', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [String(announcement_banner)]
    );
  }
  res.json({ updated: true });
});

app.post('/api/admin/questions', authMiddleware, adminOnly, async (req, res) => {
  const db = await getDb();
  const { examId, subject, topic, question_text, options, correct_index, explanation, difficulty = 'Medium' } = req.body;
  if (!examId || !question_text || !Array.isArray(options) || options.length < 2) {
    return res.status(400).json({ error: 'Valid examId, question_text, and at least 2 options are required.' });
  }
  await runSql(
    db,
    `INSERT INTO questions (exam_id, subject, topic, question_text, options_json, correct_index, explanation, difficulty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [Number(examId), subject || 'General', topic || 'Core', question_text, JSON.stringify(options), Number(correct_index) || 0, explanation || '', difficulty]
  );
  res.status(201).json({ created: true });
});


// Diagnostic Test & Lagging-Subject Analyzer
app.get('/api/diagnostic/:examId', authMiddleware, async (req, res) => {
  const db = await getDb();
  const examId = Number(req.params.examId);
  const questions = await queryAll(
    db,
    `SELECT id, exam_id, subject, topic, question_text, options_json, difficulty FROM questions WHERE exam_id = ?`,
    [examId]
  ).map((q) => ({ ...q, options: JSON.parse(q.options_json || '[]') }));

  const results = await queryAll(
    db,
    `SELECT subject, correct, total, accuracy, status, updated_at FROM diagnostic_results WHERE user_id = ? AND exam_id = ?`,
    [req.user.id, examId]
  );
  res.json({ questions, results });
});

app.post('/api/diagnostic/submit', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { examId, answers = {} } = req.body;
  const questions = await queryAll(db, `SELECT * FROM questions WHERE exam_id = ?`, [Number(examId)]);
  const bySubject = {};

  for (const q of questions) {
    if (!bySubject[q.subject]) bySubject[q.subject] = { correct: 0, total: 0 };
    bySubject[q.subject].total += 1;
    const sel = answers[q.id];
    if (sel !== undefined && Number(sel) === q.correct_index) {
      bySubject[q.subject].correct += 1;
    }
  }

  const results = [];
  for (const [subject, stats] of Object.entries(bySubject)) {
    const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    const status = accuracy < 50 ? 'Lagging' : accuracy < 75 ? 'Needs Work' : 'Strong';
    await runSql(
      db,
      `INSERT INTO diagnostic_results (user_id, exam_id, subject, correct, total, accuracy, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, exam_id, subject) DO UPDATE SET correct = excluded.correct, total = excluded.total, accuracy = excluded.accuracy, status = excluded.status, updated_at = CURRENT_TIMESTAMP`,
      [req.user.id, Number(examId), subject, stats.correct, stats.total, accuracy, status]
    );
    results.push({ subject, ...stats, accuracy, status });
  }

  res.json({ results });
});

// Timed Mock Test Simulator
app.get('/api/mock/history/:examId', authMiddleware, async (req, res) => {
  const db = await getDb();
  const history = await queryAll(
    db,
    `SELECT * FROM mock_attempts WHERE user_id = ? AND exam_id = ? ORDER BY attempted_at DESC LIMIT 10`,
    [req.user.id, Number(req.params.examId)]
  );
  res.json({ history });
});

app.post('/api/mock/submit', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { examId, answers = {}, timeSpentSec = 0 } = req.body;
  const questions = await queryAll(db, `SELECT * FROM questions WHERE exam_id = ?`, [Number(examId)]);
  let correctCount = 0;
  let wrongCount = 0;
  let unattemptedCount = 0;
  const subjectBreakdown = {};

  for (const q of questions) {
    if (!subjectBreakdown[q.subject]) subjectBreakdown[q.subject] = { correct: 0, wrong: 0, unattempted: 0, total: 0 };
    subjectBreakdown[q.subject].total += 1;
    const sel = answers[q.id];
    if (sel === undefined || sel === null || sel === '') {
      unattemptedCount += 1;
      subjectBreakdown[q.subject].unattempted += 1;
    } else if (Number(sel) === q.correct_index) {
      correctCount += 1;
      subjectBreakdown[q.subject].correct += 1;
    } else {
      wrongCount += 1;
      subjectBreakdown[q.subject].wrong += 1;
    }
  }

  const maxScore = questions.length * 2;
  const score = Number((correctCount * 2 - wrongCount * 0.5).toFixed(2));

  await runSql(
    db,
    `INSERT INTO mock_attempts (user_id, exam_id, score, max_score, correct_count, wrong_count, unattempted_count, time_spent_sec)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.id, Number(examId), score, maxScore, correctCount, wrongCount, unattemptedCount, Number(timeSpentSec)]
  );

  res.json({
    scorecard: { score, maxScore, correctCount, wrongCount, unattemptedCount, timeSpentSec, subjectBreakdown }
  });
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

let readyPromise = null;
async function ensureReady() {
  if (!readyPromise) {
    readyPromise = seed().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

if (require.main === module) {
  ensureReady()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`GovtPath AI server running at http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

module.exports = { app, ensureReady };
