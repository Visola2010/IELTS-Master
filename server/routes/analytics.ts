import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';
import { IELTS_STRATEGIES } from '../curriculum/strategies.js';

const router = Router();

router.get('/overview', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const user = req.user!;

  const attempts = db
    .prepare(
      `SELECT id, test_id, test_title, mode, exam_type, section, score_raw, total_questions, band_score, time_spent_sec, analysis_json, completed_at
       FROM test_attempts WHERE user_id = ? AND status = 'completed' ORDER BY completed_at ASC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const writings = db
    .prepare(
      `SELECT id, task_type, prompt_title, word_count, band_overall, criteria_json, updated_at
       FROM writing_submissions WHERE user_id = ? ORDER BY updated_at ASC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const speakings = db
    .prepare(
      `SELECT id, part, topic, duration_sec, band_overall, criteria_json, local_metrics_json, created_at
       FROM speaking_recordings WHERE user_id = ? ORDER BY created_at ASC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const vocabStats = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN srs_box >= 3 THEN 1 ELSE 0 END) as mastered
       FROM vocab_items WHERE user_id = ?`
    )
    .get(userId) as { total: number; mastered: number | null };

  // Aggregate question-type weaknesses across all completed tests
  const qTypeAgg: Record<string, { correct: number; total: number }> = {};
  let totalCorrect = 0;
  let totalQuestions = 0;
  let totalTimeSec = 0;

  for (const a of attempts) {
    totalCorrect += Number(a.score_raw || 0);
    totalQuestions += Number(a.total_questions || 0);
    totalTimeSec += Number(a.time_spent_sec || 0);
    try {
      const parsed = JSON.parse(String(a.analysis_json || '{}'));
      const stats = parsed.questionTypeStats || {};
      for (const [k, v] of Object.entries(stats)) {
        const item = v as { correct: number; total: number };
        if (!qTypeAgg[k]) qTypeAgg[k] = { correct: 0, total: 0 };
        qTypeAgg[k].correct += item.correct || 0;
        qTypeAgg[k].total += item.total || 0;
      }
    } catch {
      // ignore
    }
  }

  const questionTypeBreakdown = Object.entries(qTypeAgg)
    .map(([type, stat]) => ({
      type,
      correct: stat.correct,
      total: stat.total,
      accuracyPct: stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0,
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct);

  // Weekly vs Monthly study minutes
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const fourteenDaysAgo = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  const thisWeekMins = (
    db
      .prepare(`SELECT COALESCE(SUM(minutes_studied), 0) as m FROM study_logs WHERE user_id = ? AND log_date >= ?`)
      .get(userId, sevenDaysAgo) as { m: number }
  ).m;

  const prevWeekMins = (
    db
      .prepare(
        `SELECT COALESCE(SUM(minutes_studied), 0) as m FROM study_logs WHERE user_id = ? AND log_date >= ? AND log_date < ?`
      )
      .get(userId, fourteenDaysAgo, sevenDaysAgo) as { m: number }
  ).m;

  const thisMonthMins = (
    db
      .prepare(`SELECT COALESCE(SUM(minutes_studied), 0) as m FROM study_logs WHERE user_id = ? AND log_date >= ?`)
      .get(userId, thirtyDaysAgo) as { m: number }
  ).m;

  res.json({
    targetBand: user.target_band,
    overallAccuracyPct: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
    avgSecondsPerQuestion: totalQuestions > 0 ? Math.round(totalTimeSec / totalQuestions) : 0,
    questionTypeBreakdown,
    attempts,
    writings,
    speakings,
    vocabStats: {
      total: vocabStats.total || 0,
      mastered: vocabStats.mastered || 0,
    },
    studyComparisons: {
      thisWeekMins,
      prevWeekMins,
      thisMonthMins,
    },
  });
});

router.get('/mistakes', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM mistake_notebook WHERE user_id = ? ORDER BY mastered ASC, created_at DESC`)
    .all(req.user!.id);
  res.json({ mistakes: rows });
});

router.post('/mistakes', requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    sourceType = 'reading',
    testAttemptId = null,
    questionRef = 'Practice Item',
    promptOrQuestion = '',
    userAnswer = '',
    correctAnswer = '',
    explanation = '',
    category = 'General',
    notes = '',
  } = req.body ?? {};

  if (!promptOrQuestion) {
    res.status(400).json({ error: 'Question or mistake description is required.' });
    return;
  }

  const inserted = db
    .prepare(
      `INSERT INTO mistake_notebook (user_id, source_type, test_attempt_id, question_ref, prompt_or_question, user_answer, correct_answer, explanation, category, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      String(sourceType),
      testAttemptId ? Number(testAttemptId) : null,
      String(questionRef),
      String(promptOrQuestion),
      String(userAnswer),
      String(correctAnswer),
      String(explanation),
      String(category),
      String(notes)
    );

  res.status(201).json({ id: Number(inserted.lastInsertRowid) });
});

router.post('/mistakes/:id/toggle-mastered', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare(`SELECT mastered FROM mistake_notebook WHERE id = ? AND user_id = ?`)
    .get(Number(req.params.id), req.user!.id) as { mastered: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Mistake entry not found.' });
    return;
  }
  const next = row.mastered ? 0 : 1;
  db.prepare(`UPDATE mistake_notebook SET mastered = ? WHERE id = ? AND user_id = ?`).run(
    next,
    Number(req.params.id),
    req.user!.id
  );
  res.json({ mastered: Boolean(next) });
});

router.delete('/mistakes/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare(`DELETE FROM mistake_notebook WHERE id = ? AND user_id = ?`).run(
    Number(req.params.id),
    req.user!.id
  );
  res.json({ ok: true });
});

router.get('/bookmarks', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC`)
    .all(req.user!.id);
  res.json({ bookmarks: rows });
});

router.post('/bookmarks', requireAuth, (req: AuthenticatedRequest, res) => {
  const { itemType, itemId, title, subtitle = '', metadata = {} } = req.body ?? {};
  if (!itemType || !itemId || !title) {
    res.status(400).json({ error: 'Bookmark itemType, itemId, and title are required.' });
    return;
  }
  db.prepare(
    `INSERT INTO bookmarks (user_id, item_type, item_id, title, subtitle, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, item_type, item_id) DO UPDATE SET title = excluded.title, subtitle = excluded.subtitle`
  ).run(req.user!.id, String(itemType), String(itemId), String(title), String(subtitle), JSON.stringify(metadata));

  res.status(201).json({ ok: true });
});

router.delete('/bookmarks/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare(`DELETE FROM bookmarks WHERE id = ? AND user_id = ?`).run(
    Number(req.params.id),
    req.user!.id
  );
  res.json({ ok: true });
});

router.get('/strategies', requireAuth, (_req, res) => {
  res.json({ strategies: IELTS_STRATEGIES });
});

export default router;
