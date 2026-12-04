import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';
import { CURATED_VOCABULARY } from '../curriculum/vocabularyBank.js';
import { DAILY_CHALLENGES } from '../curriculum/strategies.js';

const router = Router();

function roundIeltsBand(score: number): number {
  return Math.round(score * 2) / 2;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function computeStreakDays(userId: number): number {
  const rows = db
    .prepare(`SELECT DISTINCT log_date FROM study_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT 90`)
    .all(userId) as Array<{ log_date: string }>;

  if (rows.length === 0) return 0;
  const dates = new Set(rows.map((r) => r.log_date));
  let streak = 0;
  const cursor = new Date();
  if (!dates.has(cursor.toISOString().slice(0, 10))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (dates.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const userId = user.id;
  const today = getTodayIso();

  const attempts = db
    .prepare(
      `SELECT id, test_id, test_title, mode, exam_type, section, score_raw, total_questions, band_score, time_spent_sec, analysis_json, completed_at
       FROM test_attempts
       WHERE user_id = ? AND status = 'completed'
       ORDER BY completed_at ASC`
    )
    .all(userId) as Array<{
    id: number;
    test_id: string;
    test_title: string;
    mode: string;
    exam_type: string;
    section: string;
    score_raw: number;
    total_questions: number;
    band_score: number;
    time_spent_sec: number;
    analysis_json: string;
    completed_at: string;
  }>;

  const writingEvaluated = db
    .prepare(
      `SELECT band_overall, updated_at, task_type FROM writing_submissions
       WHERE user_id = ? AND status = 'evaluated' AND band_overall IS NOT NULL
       ORDER BY updated_at ASC`
    )
    .all(userId) as Array<{ band_overall: number; updated_at: string; task_type: string }>;

  const speakingEvaluated = db
    .prepare(
      `SELECT band_overall, created_at, part FROM speaking_recordings
       WHERE user_id = ? AND band_overall IS NOT NULL
       ORDER BY created_at ASC`
    )
    .all(userId) as Array<{ band_overall: number; created_at: string; part: string }>;

  const latestBySection = (section: string): number | null => {
    const filtered = attempts.filter((a) => a.section === section);
    return filtered.length ? filtered[filtered.length - 1].band_score : null;
  };

  const listeningBand = latestBySection('listening') ?? user.current_band;
  const readingBand = latestBySection('reading') ?? user.current_band;
  const writingBand = writingEvaluated.length
    ? writingEvaluated[writingEvaluated.length - 1].band_overall
    : Math.max(4.5, user.current_band - 0.5);
  const speakingBand = speakingEvaluated.length
    ? speakingEvaluated[speakingEvaluated.length - 1].band_overall
    : user.current_band;

  const estimatedOverall = roundIeltsBand((listeningBand + readingBand + writingBand + speakingBand) / 4);

  const baseline = Math.max(4.0, user.current_band - 0.5);
  const denom = Math.max(0.5, user.target_band - baseline);
  const overallProgressPct = Math.max(
    5,
    Math.min(100, Math.round(((estimatedOverall - baseline) / denom) * 100))
  );

  // Weekly study statistics (last 7 days)
  const sevenDaysAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const weeklyRows = db
    .prepare(
      `SELECT log_date, SUM(minutes_studied) as minutes
       FROM study_logs
       WHERE user_id = ? AND log_date >= ?
       GROUP BY log_date`
    )
    .all(userId, sevenDaysAgo) as Array<{ log_date: string; minutes: number }>;

  const weeklyMap = new Map(weeklyRows.map((r) => [r.log_date, r.minutes]));
  const weeklyStats: Array<{ date: string; label: string; minutes: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    weeklyStats.push({ date: iso, label, minutes: weeklyMap.get(iso) ?? 0 });
  }
  const weeklyTotalMinutes = weeklyStats.reduce((sum, s) => sum + s.minutes, 0);
  const todayMinutes = weeklyMap.get(today) ?? 0;

  // Score timeline
  const scoreHistory: Array<{ date: string; label: string; band: number; section: string }> = [
    {
      date: user.created_at.slice(0, 10),
      label: 'Baseline',
      band: user.current_band,
      section: 'overall',
    },
    ...attempts.map((a) => ({
      date: a.completed_at.slice(0, 10),
      label: a.completed_at.slice(5, 10),
      band: a.band_score,
      section: a.section,
    })),
    ...writingEvaluated.map((w) => ({
      date: w.updated_at.slice(0, 10),
      label: w.updated_at.slice(5, 10),
      band: w.band_overall,
      section: 'writing',
    })),
    ...speakingEvaluated.map((s) => ({
      date: s.created_at.slice(0, 10),
      label: s.created_at.slice(5, 10),
      band: s.band_overall,
      section: 'speaking',
    })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  // Upcoming practice sessions from study plan
  const upcomingSessions = db
    .prepare(
      `SELECT id, plan_date, title, description, section, duration_min, difficulty, skill_focus, completed, generated_reason
       FROM study_plan_items
       WHERE user_id = ? AND plan_date >= ? AND completed = 0
       ORDER BY plan_date ASC, id ASC
       LIMIT 5`
    )
    .all(userId, today);

  // Weakness detection from test attempts & user profile
  const detectedWeaknesses: Array<{ area: string; section: string; advice: string; priority: 'High' | 'Medium' }> = [];
  for (const a of attempts.slice(-4)) {
    try {
      const parsed = JSON.parse(a.analysis_json || '{}');
      if (Array.isArray(parsed.weaknesses)) {
        for (const w of parsed.weaknesses) {
          detectedWeaknesses.push({
            area: String(w),
            section: a.section,
            advice: `Review targeted ${a.section} explanations and log recurring traps in your Mistake Notebook.`,
            priority: a.band_score < user.target_band - 0.5 ? 'High' : 'Medium',
          });
        }
      }
    } catch {
      // ignore parse errors
    }
  }
  if (detectedWeaknesses.length === 0) {
    detectedWeaknesses.push({
      area: `${user.weakest_section.charAt(0).toUpperCase() + user.weakest_section.slice(1)} target gap (${(
        user.target_band - estimatedOverall
      ).toFixed(1)} bands)`,
      section: user.weakest_section,
      advice: `Complete a timed ${user.weakest_section} practice set today to establish granular sub-skill diagnostics.`,
      priority: 'High',
    });
  }

  // Daily personalized study recommendations
  const dailyRecommendations = [
    {
      id: 'rec-weakest',
      title: `Focused ${user.weakest_section.toUpperCase()} Drill`,
      reason: `Prioritised because ${user.weakest_section} is currently your primary lever toward Band ${user.target_band}.`,
      targetPage: user.weakest_section,
      durationMin: Math.min(40, Math.round(user.daily_study_minutes * 0.5)),
    },
    {
      id: 'rec-vocab',
      title: 'Spaced-Repetition Vocabulary Review',
      reason: '10 minutes of Band 8.0 academic collocations boosts both Reading paraphrase recognition and Writing Lexical Resource.',
      targetPage: 'vocabulary',
      durationMin: 10,
    },
    {
      id: 'rec-mistakes',
      title: 'Audit Unmastered Mistake Notebook Items',
      reason: 'Eliminating repeated question-type traps raises scores faster than taking unreviewed mock tests.',
      targetPage: 'mistakes',
      durationMin: 15,
    },
  ];

  // Days to IELTS exam
  const examMs = new Date(user.exam_date).getTime();
  const daysToExam = Math.max(0, Math.ceil((examMs - Date.now()) / 86400000));

  // Daily Vocabulary & Daily Challenge (deterministic by date)
  const daySeed = Math.floor(Date.now() / 86400000);
  const dailyVocab = CURATED_VOCABULARY[daySeed % CURATED_VOCABULARY.length];
  const dailyChallenge = DAILY_CHALLENGES[daySeed % DAILY_CHALLENGES.length];
  const challengeDone = db
    .prepare(`SELECT user_answer, is_correct FROM daily_challenges WHERE user_id = ? AND challenge_date = ?`)
    .get(userId, today) as { user_answer: string; is_correct: number } | undefined;

  const vocabCount = (
    db.prepare(`SELECT COUNT(*) as cnt FROM vocab_items WHERE user_id = ?`).get(userId) as { cnt: number }
  ).cnt;
  const dueFlashcards = (
    db
      .prepare(`SELECT COUNT(*) as cnt FROM vocab_items WHERE user_id = ? AND datetime(next_review_at) <= datetime('now')`)
      .get(userId) as { cnt: number }
  ).cnt;

  const mistakeCount = (
    db.prepare(`SELECT COUNT(*) as cnt FROM mistake_notebook WHERE user_id = ? AND mastered = 0`).get(userId) as {
      cnt: number;
    }
  ).cnt;

  res.json({
    welcomeName: user.name,
    estimatedOverall,
    targetBand: user.target_band,
    overallProgressPct,
    sectionScores: {
      listening: listeningBand,
      reading: readingBand,
      writing: writingBand,
      speaking: speakingBand,
    },
    weeklyStats,
    weeklyTotalMinutes,
    todayMinutes,
    dailyGoalMinutes: user.daily_study_minutes,
    streakDays: computeStreakDays(userId),
    completedMockTests: attempts.length,
    upcomingSessions,
    dailyRecommendations,
    weaknesses: detectedWeaknesses.slice(0, 4),
    daysToExam,
    examDate: user.exam_date,
    scoreHistory,
    dailyVocab,
    dailyChallenge: {
      ...dailyChallenge,
      completed: Boolean(challengeDone),
      userAnswer: challengeDone?.user_answer ?? null,
      isCorrect: challengeDone ? Boolean(challengeDone.is_correct) : null,
    },
    vocabCount,
    dueFlashcards,
    unmasteredMistakes: mistakeCount,
  });
});

router.post('/daily-challenge', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const { challengeId, answer } = req.body ?? {};
  const today = getTodayIso();
  const challenge = DAILY_CHALLENGES.find((c) => c.id === challengeId) ?? DAILY_CHALLENGES[0];
  const isCorrect = String(answer || '').trim().toUpperCase() === challenge.correctKey.toUpperCase();

  db.prepare(
    `INSERT INTO daily_challenges (user_id, challenge_date, challenge_id, user_answer, is_correct)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, challenge_date) DO UPDATE SET user_answer = excluded.user_answer, is_correct = excluded.is_correct`
  ).run(userId, today, challenge.id, String(answer || ''), isCorrect ? 1 : 0);

  db.prepare(
    `INSERT INTO study_logs (user_id, log_date, minutes_studied, section, activity_type)
     VALUES (?, ?, 10, ?, 'daily_challenge')`
  ).run(userId, today, challenge.section.toLowerCase());

  res.json({
    isCorrect,
    correctKey: challenge.correctKey,
    explanation: challenge.explanation,
  });
});

router.post('/study-log', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const { minutes = 15, section = 'general', activityType = 'practice' } = req.body ?? {};
  const today = getTodayIso();
  db.prepare(
    `INSERT INTO study_logs (user_id, log_date, minutes_studied, section, activity_type) VALUES (?, ?, ?, ?, ?)`
  ).run(userId, today, Math.max(1, Number(minutes) || 15), String(section), String(activityType));
  res.json({ ok: true });
});

export default router;
