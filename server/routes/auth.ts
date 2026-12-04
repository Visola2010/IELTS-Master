import { Router } from 'express';
import { db } from '../db.js';
import {
  createSession,
  deleteSession,
  hashPassword,
  requireAuth,
  verifyPassword,
  type AuthenticatedRequest,
} from '../auth.js';
import { getAiConfigStatus } from '../ai.js';
import { generateStudyPlanForUser } from './studyPlan.js';

const router = Router();

function sanitizeUser(row: Record<string, unknown>) {
  const { password_hash: _, ...rest } = row;
  return rest;
}

router.post('/register', (req, res) => {
  const {
    email,
    password,
    name,
    current_band = 6.0,
    target_band = 7.5,
    exam_date,
    exam_type = 'academic',
    english_level = 'B2 Upper-Intermediate',
    daily_study_minutes = 60,
    weakest_section = 'writing',
  } = req.body ?? {};

  if (!email || typeof email !== 'string' || !email.includes('@')) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const defaultExamDate =
    typeof exam_date === 'string' && exam_date.trim()
      ? exam_date.trim()
      : new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (email, password_hash, name, current_band, target_band, exam_date, exam_type, english_level, daily_study_minutes, weakest_section, onboarding_completed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      normalizedEmail,
      passwordHash,
      name.trim(),
      Number(current_band) || 6.0,
      Number(target_band) || 7.5,
      defaultExamDate,
      exam_type === 'general' ? 'general' : 'academic',
      String(english_level),
      Math.max(15, Number(daily_study_minutes) || 60),
      String(weakest_section || 'writing')
    );

  const userId = Number(result.lastInsertRowid);

  // Create default personal vocabulary collection
  db.prepare(`INSERT INTO vocab_collections (user_id, name, description) VALUES (?, ?, ?)`).run(
    userId,
    'Saved Exam Vocabulary',
    'Words saved from Reading passages, Listening transcripts, and Writing feedback'
  );

  generateStudyPlanForUser(userId);

  const { token } = createSession(userId);
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as Record<string, unknown>;

  res.cookie('ielts_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });

  res.status(201).json({
    token,
    user: sanitizeUser(user),
    aiStatus: getAiConfigStatus(userId),
  });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(normalizedEmail) as
    | (Record<string, unknown> & { id: number; password_hash: string })
    | undefined;

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const { token } = createSession(user.id);
  res.cookie('ielts_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });

  res.json({
    token,
    user: sanitizeUser(user),
    aiStatus: getAiConfigStatus(user.id),
  });
});

router.post('/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.sessionToken) {
    deleteSession(req.sessionToken);
  }
  res.clearCookie('ielts_session', { path: '/' });
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({
    user: req.user,
    aiStatus: getAiConfigStatus(req.user!.id),
  });
});

router.put('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const body = req.body ?? {};

  const allowedTheme = body.theme === 'dark' ? 'dark' : body.theme === 'light' ? 'light' : req.user!.theme;
  const allowedExamType =
    body.exam_type === 'general' ? 'general' : body.exam_type === 'academic' ? 'academic' : req.user!.exam_type;

  db.prepare(
    `UPDATE users SET
      name = COALESCE(?, name),
      current_band = COALESCE(?, current_band),
      target_band = COALESCE(?, target_band),
      exam_date = COALESCE(?, exam_date),
      exam_type = ?,
      english_level = COALESCE(?, english_level),
      daily_study_minutes = COALESCE(?, daily_study_minutes),
      weakest_section = COALESCE(?, weakest_section),
      reminder_time = COALESCE(?, reminder_time),
      email_reminders = COALESCE(?, email_reminders),
      push_reminders = COALESCE(?, push_reminders),
      weekly_report_enabled = COALESCE(?, weekly_report_enabled),
      theme = ?,
      onboarding_completed = COALESCE(?, onboarding_completed)
     WHERE id = ?`
  ).run(
    body.name ?? null,
    body.current_band !== undefined ? Number(body.current_band) : null,
    body.target_band !== undefined ? Number(body.target_band) : null,
    body.exam_date ?? null,
    allowedExamType,
    body.english_level ?? null,
    body.daily_study_minutes !== undefined ? Number(body.daily_study_minutes) : null,
    body.weakest_section ?? null,
    body.reminder_time ?? null,
    body.email_reminders !== undefined ? (body.email_reminders ? 1 : 0) : null,
    body.push_reminders !== undefined ? (body.push_reminders ? 1 : 0) : null,
    body.weekly_report_enabled !== undefined ? (body.weekly_report_enabled ? 1 : 0) : null,
    allowedTheme,
    body.onboarding_completed !== undefined ? (body.onboarding_completed ? 1 : 0) : null,
    userId
  );

  if (body.regeneratePlan) {
    generateStudyPlanForUser(userId);
  }

  const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as Record<string, unknown>;
  res.json({ user: sanitizeUser(updated) });
});

export default router;
