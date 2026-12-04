import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';

const router = Router();

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function generateStudyPlanForUser(userId: number): void {
  const user = db
    .prepare(
      `SELECT current_band, target_band, exam_date, exam_type, daily_study_minutes, weakest_section
       FROM users WHERE id = ?`
    )
    .get(userId) as
    | {
        current_band: number;
        target_band: number;
        exam_date: string;
        exam_type: string;
        daily_study_minutes: number;
        weakest_section: string;
      }
    | undefined;

  if (!user) return;

  // Determine actual weakest area from completed attempts if available
  const attempts = db
    .prepare(
      `SELECT section, band_score FROM test_attempts WHERE user_id = ? AND status = 'completed' ORDER BY completed_at DESC LIMIT 8`
    )
    .all(userId) as Array<{ section: string; band_score: number }>;

  let prioritySkill = user.weakest_section || 'writing';
  if (attempts.length > 0) {
    const lowest = [...attempts].sort((a, b) => a.band_score - b.band_score)[0];
    if (lowest && lowest.band_score < user.target_band) {
      prioritySkill = lowest.section;
    }
  }

  const today = addDaysIso(0);
  // Keep completed items; regenerate future uncompleted items for the next 30 days
  db.prepare(`DELETE FROM study_plan_items WHERE user_id = ? AND plan_date >= ? AND completed = 0`).run(
    userId,
    today
  );

  const skillCycle = [
    prioritySkill,
    'reading',
    'listening',
    'writing',
    'speaking',
    prioritySkill,
    'mock_review',
  ];

  const templates: Record<
    string,
    Array<{ title: string; description: string; focus: string }>
  > = {
    writing: [
      {
        title: `${user.exam_type === 'academic' ? 'Academic' : 'General'} Task 1 & Overview Drill`,
        description: 'Draft a clear 2-sentence overview and compare key inflection points within 20 minutes.',
        focus: 'Task Achievement & Cohesion',
      },
      {
        title: 'Task 2 Argument Development & AI Audit',
        description: 'Write a 260+ word essay, run AI Examiner diagnostics, and revise 1 weak body paragraph.',
        focus: 'Lexical Upgrades & Grammar Accuracy',
      },
    ],
    reading: [
      {
        title: 'Timed Passage & TFNG / YNNG Precision',
        description: 'Complete 1 full passage in 18 minutes, highlight evidence sentences, and log errors.',
        focus: 'Paraphrase Recognition & Entailment',
      },
      {
        title: 'Matching Headings & Summary Completion',
        description: 'Practise synthesising paragraph main ideas before checking distractor headings.',
        focus: 'Skimming & Scanning Speed',
      },
    ],
    listening: [
      {
        title: 'Section 1–2 Map & Distractor Clinic',
        description: 'Complete Sections 1 & 2, then replay transcript lines containing self-correction traps.',
        focus: 'Spatial Orientation & Spelling Accuracy',
      },
      {
        title: 'Section 3–4 Academic Lecture Note-Taking',
        description: 'Focus on speaker agreement cues in tutorials and single-word noun predictions.',
        focus: 'Multi-Speaker Tracking',
      },
    ],
    speaking: [
      {
        title: 'Part 2 Cue Card (1m Prep + 2m Recording)',
        description: 'Record a 2-minute story with natural discourse markers and audit filler words.',
        focus: 'Fluency & Sustained Coherence',
      },
      {
        title: 'Part 1 & Part 3 Abstract Follow-Ups',
        description: 'Answer 4 Part 3 opinion questions using Answer -> Reason -> Example structure.',
        focus: 'Lexical Range & Complex Clauses',
      },
    ],
    mock_review: [
      {
        title: 'Weekly Mistake Notebook & Vocabulary Revision',
        description: 'Review unmastered Mistake Notebook traps and clear all due Spaced Repetition flashcards.',
        focus: 'Error Elimination & Retention',
      },
    ],
  };

  const dailyMin = Math.max(20, user.daily_study_minutes || 60);
  const gap = user.target_band - user.current_band;
  const difficulty = gap >= 1.5 ? 'Intensive Target Push' : gap >= 0.5 ? 'Target Band' : 'Band 8+ Polish';

  const insertStmt = db.prepare(
    `INSERT INTO study_plan_items (user_id, plan_date, title, description, section, duration_min, difficulty, skill_focus, generated_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
    const planDate = addDaysIso(dayOffset);
    const primarySkill = skillCycle[dayOffset % skillCycle.length];
    const pool = templates[primarySkill] || templates.reading;
    const chosen = pool[dayOffset % pool.length];

    const reason =
      primarySkill === prioritySkill
        ? `Prioritised (${prioritySkill}) to close your ${(user.target_band - user.current_band).toFixed(1)}-band gap before ${user.exam_date}.`
        : dayOffset % 7 === 6
          ? 'Weekly consolidation day to cement vocabulary and eliminate repeated mistakes.'
          : 'Balanced multi-skill rotation to sustain overall band growth.';

    insertStmt.run(
      userId,
      planDate,
      chosen.title,
      chosen.description,
      primarySkill === 'mock_review' ? 'vocabulary' : primarySkill,
      Math.round(dailyMin * 0.65),
      difficulty,
      chosen.focus,
      reason
    );

    // Second shorter micro-task on weekdays/active days
    if (dailyMin >= 45) {
      insertStmt.run(
        userId,
        planDate,
        'Spaced Repetition Vocabulary + Daily Challenge',
        'Review due Band 7.5–8.5 flashcards and solve today’s 5-minute IELTS Daily Challenge.',
        'vocabulary',
        Math.max(10, Math.round(dailyMin * 0.35)),
        difficulty,
        'Paraphrasing & Academic Collocations',
        'Daily retention habit for all four exam modules.'
      );
    }
  }
}

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  let items = db
    .prepare(
      `SELECT * FROM study_plan_items
       WHERE user_id = ?
       ORDER BY plan_date ASC, id ASC`
    )
    .all(userId);

  if (items.length === 0) {
    generateStudyPlanForUser(userId);
    items = db
      .prepare(`SELECT * FROM study_plan_items WHERE user_id = ? ORDER BY plan_date ASC, id ASC`)
      .all(userId);
  }

  res.json({ items });
});

router.post('/regenerate', requireAuth, (req: AuthenticatedRequest, res) => {
  generateStudyPlanForUser(req.user!.id);
  const items = db
    .prepare(`SELECT * FROM study_plan_items WHERE user_id = ? ORDER BY plan_date ASC, id ASC`)
    .all(req.user!.id);
  res.json({ items });
});

router.post('/:id/toggle', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const itemId = Number(req.params.id);
  const row = db
    .prepare(`SELECT completed, duration_min, section FROM study_plan_items WHERE id = ? AND user_id = ?`)
    .get(itemId, userId) as { completed: number; duration_min: number; section: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Study plan item not found.' });
    return;
  }

  const nextCompleted = row.completed ? 0 : 1;
  db.prepare(
    `UPDATE study_plan_items SET completed = ?, completed_at = CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END WHERE id = ?`
  ).run(nextCompleted, nextCompleted, itemId);

  if (nextCompleted === 1) {
    const today = new Date().toISOString().slice(0, 10);
    db.prepare(
      `INSERT INTO study_logs (user_id, log_date, minutes_studied, section, activity_type) VALUES (?, ?, ?, ?, 'study_plan')`
    ).run(userId, today, row.duration_min, row.section);
  }

  res.json({ completed: Boolean(nextCompleted) });
});

export default router;
