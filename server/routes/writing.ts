import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { db, UPLOADS_ESSAYS_DIR } from '../db.js';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';
import { WRITING_PROMPTS } from '../curriculum/writingPrompts.js';
import { AiNotConfiguredError, AiUnavailableError, callAiJson, callAiText } from '../ai.js';

const router = Router();

const essayUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_ESSAYS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.txt';
      cb(null, `essay-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
});

function computeLocalWritingMetrics(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const sentences = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const stopWords = new Set([
    'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'are', 'was', 'were',
    'will', 'would', 'their', 'they', 'them', 'which', 'into', 'more', 'than', 'also',
    'such', 'been', 'being', 'about', 'can', 'could', 'there', 'when', 'where', 'what',
  ]);
  const freq = new Map<string, number>();
  for (const raw of words) {
    const clean = raw.toLowerCase().replace(/[^a-z]/g, '');
    if (clean.length >= 4 && !stopWords.has(clean)) {
      freq.set(clean, (freq.get(clean) || 0) + 1);
    }
  }
  const repeatedWords = [...freq.entries()]
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  return {
    wordCount: words.length,
    paragraphCount: paragraphs.length,
    sentenceCount: sentences.length,
    avgWordsPerSentence: sentences.length ? Math.round((words.length / sentences.length) * 10) / 10 : 0,
    repeatedWords,
  };
}

router.get('/prompts', requireAuth, (_req, res) => {
  res.json({ prompts: WRITING_PROMPTS });
});

router.get('/submissions', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, task_type, prompt_id, prompt_title, prompt_text, chart_data_json, essay_text, word_count, version, parent_id, status, band_overall, criteria_json, evaluation_json, coach_messages_json, uploaded_filename, created_at, updated_at
       FROM writing_submissions
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const submissions = rows.map((r) => ({
    ...r,
    chartData: JSON.parse(String(r.chart_data_json || '{}')),
    criteria: JSON.parse(String(r.criteria_json || '{}')),
    evaluation: JSON.parse(String(r.evaluation_json || '{}')),
    coachMessages: JSON.parse(String(r.coach_messages_json || '[]')),
    localMetrics: computeLocalWritingMetrics(String(r.essay_text || '')),
  }));

  res.json({ submissions });
});

router.post('/submissions', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const {
    id,
    createNewVersion = false,
    taskType = 't2',
    promptId = 'custom',
    promptTitle = 'Custom IELTS Writing Practice',
    promptText = '',
    chartData = {},
    essayText = '',
  } = req.body ?? {};

  const metrics = computeLocalWritingMetrics(String(essayText));

  if (id && !createNewVersion) {
    const existing = db
      .prepare(`SELECT id FROM writing_submissions WHERE id = ? AND user_id = ?`)
      .get(Number(id), userId);
    if (!existing) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }
    db.prepare(
      `UPDATE writing_submissions
       SET essay_text = ?, word_count = ?, prompt_title = ?, prompt_text = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(String(essayText), metrics.wordCount, String(promptTitle), String(promptText), Number(id), userId);

    res.json({ id: Number(id), wordCount: metrics.wordCount, localMetrics: metrics });
    return;
  }

  let version = 1;
  let parentId: number | null = null;
  if (id && createNewVersion) {
    const prev = db
      .prepare(`SELECT id, version, parent_id FROM writing_submissions WHERE id = ? AND user_id = ?`)
      .get(Number(id), userId) as { id: number; version: number; parent_id: number | null } | undefined;
    if (prev) {
      parentId = prev.parent_id ?? prev.id;
      const maxVer = db
        .prepare(`SELECT MAX(version) as mv FROM writing_submissions WHERE user_id = ? AND (id = ? OR parent_id = ?)`)
        .get(userId, parentId, parentId) as { mv: number | null };
      version = (maxVer.mv || prev.version) + 1;
    }
  }

  const inserted = db
    .prepare(
      `INSERT INTO writing_submissions (user_id, task_type, prompt_id, prompt_title, prompt_text, chart_data_json, essay_text, word_count, version, parent_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')`
    )
    .run(
      userId,
      String(taskType),
      String(promptId),
      String(promptTitle),
      String(promptText),
      JSON.stringify(chartData),
      String(essayText),
      metrics.wordCount,
      version,
      parentId
    );

  res.status(201).json({
    id: Number(inserted.lastInsertRowid),
    version,
    parentId,
    wordCount: metrics.wordCount,
    localMetrics: metrics,
  });
});

router.post('/upload', requireAuth, essayUpload.single('file'), (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select a .txt or .md essay file to upload.' });
    return;
  }
  const ext = path.extname(req.file.originalname).toLowerCase();
  if (!['.txt', '.md'].includes(ext)) {
    fs.unlinkSync(req.file.path);
    res.status(400).json({ error: 'Unsupported file format. Upload a plain text (.txt) or Markdown (.md) file.' });
    return;
  }
  const essayText = fs.readFileSync(req.file.path, 'utf8').trim();
  const metrics = computeLocalWritingMetrics(essayText);

  const taskType = String(req.body?.taskType || 't2');
  const promptId = String(req.body?.promptId || 'uploaded');
  const promptTitle = String(req.body?.promptTitle || req.file.originalname);
  const promptText = String(req.body?.promptText || 'Uploaded student essay draft');

  const inserted = db
    .prepare(
      `INSERT INTO writing_submissions (user_id, task_type, prompt_id, prompt_title, prompt_text, essay_text, word_count, version, status, uploaded_filename)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'draft', ?)`
    )
    .run(
      req.user!.id,
      taskType,
      promptId,
      promptTitle,
      promptText,
      essayText,
      metrics.wordCount,
      req.file.filename
    );

  res.status(201).json({
    id: Number(inserted.lastInsertRowid),
    essayText,
    wordCount: metrics.wordCount,
    localMetrics: metrics,
  });
});

interface AiWritingEval {
  overallBand: number;
  criteria: {
    taskResponse: { score: number; feedback: string };
    coherenceCohesion: { score: number; feedback: string };
    lexicalResource: { score: number; feedback: string };
    grammaticalRange: { score: number; feedback: string };
  };
  examinerSummary: string;
  taskResponseAnalysis: string;
  ideasToDevelop: string[];
  paragraphStructure: Array<{ paragraph: string; role: string; assessment: string }>;
  grammarCorrections: Array<{ original: string; corrected: string; explanation: string }>;
  vocabularyImprovements: Array<{ basic: string; upgraded: string; contextNote: string }>;
  sentenceUpgrades: Array<{ weak: string; improved: string; reason: string }>;
  repetitionNotes: string[];
  band6To7Suggestions: string[];
  band7To8Suggestions: string[];
}

router.post('/submissions/:id/evaluate', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const subId = Number(req.params.id);
  const row = db
    .prepare(`SELECT * FROM writing_submissions WHERE id = ? AND user_id = ?`)
    .get(subId, userId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Writing submission not found.' });
    return;
  }

  const essayText = String(req.body?.essayText ?? row.essay_text ?? '').trim();
  if (essayText.split(/\s+/).filter(Boolean).length < 30) {
    res.status(400).json({ error: 'Please write at least 30 words before requesting an official IELTS AI evaluation.' });
    return;
  }

  const metrics = computeLocalWritingMetrics(essayText);
  const taskType = String(row.task_type);
  const criterion1Name = taskType === 't2' ? 'Task Response' : 'Task Achievement';

  const systemPrompt = `You are a certified senior IELTS Writing Examiner. Evaluate the student's ${taskType} essay rigorously against the 4 official IELTS Writing Band Descriptors (${criterion1Name}, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy). Be realistic and strict like an official examiner (use 0.5 increments).
Return ONLY valid JSON matching this exact schema:
{
  "overallBand": number,
  "criteria": {
    "taskResponse": { "score": number, "feedback": string },
    "coherenceCohesion": { "score": number, "feedback": string },
    "lexicalResource": { "score": number, "feedback": string },
    "grammaticalRange": { "score": number, "feedback": string }
  },
  "examinerSummary": string,
  "taskResponseAnalysis": string,
  "ideasToDevelop": string[],
  "paragraphStructure": [{ "paragraph": string, "role": string, "assessment": string }],
  "grammarCorrections": [{ "original": string, "corrected": string, "explanation": string }],
  "vocabularyImprovements": [{ "basic": string, "upgraded": string, "contextNote": string }],
  "sentenceUpgrades": [{ "weak": string, "improved": string, "reason": string }],
  "repetitionNotes": string[],
  "band6To7Suggestions": string[],
  "band7To8Suggestions": string[]
}`;

  const userPrompt = `Prompt Title: ${row.prompt_title}
Task Prompt: ${row.prompt_text}
Word Count: ${metrics.wordCount}

Student Essay:
${essayText}`;

  try {
    const evaluation = await callAiJson<AiWritingEval>(userId, systemPrompt, userPrompt);
    const overall = Math.round(Number(evaluation.overallBand) * 2) / 2;

    db.prepare(
      `UPDATE writing_submissions
       SET essay_text = ?, word_count = ?, status = 'evaluated', band_overall = ?, criteria_json = ?, evaluation_json = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(
      essayText,
      metrics.wordCount,
      overall,
      JSON.stringify(evaluation.criteria),
      JSON.stringify(evaluation),
      subId,
      userId
    );

    const today = new Date().toISOString().slice(0, 10);
    db.prepare(
      `INSERT INTO study_logs (user_id, log_date, minutes_studied, section, activity_type) VALUES (?, ?, 25, 'writing', 'ai_evaluation')`
    ).run(userId, today);

    res.json({
      overallBand: overall,
      evaluation,
      localMetrics: metrics,
    });
  } catch (err) {
    if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unexpected error during AI writing evaluation.' });
  }
});

router.post('/submissions/:id/coach', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const subId = Number(req.params.id);
  const { message } = req.body ?? {};

  if (!message || typeof message !== 'string') {
    res.status(400).json({ error: 'Please enter a question for the AI Writing Coach.' });
    return;
  }

  const row = db
    .prepare(`SELECT * FROM writing_submissions WHERE id = ? AND user_id = ?`)
    .get(subId, userId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Writing submission not found.' });
    return;
  }

  const history = JSON.parse(String(row.coach_messages_json || '[]')) as Array<{ role: string; text: string }>;

  const systemPrompt = `You are a Socratic IELTS Writing Coach. Do NOT rewrite the student's entire essay for them. Instead, guide them step-by-step with targeted hints, diagnostic questions, structural checklists, and 1–2 illustrative example sentences they can adapt on their own to move from Band 6.0 -> 7.0 -> 8.0.`;

  const userPrompt = `Task: ${row.prompt_text}
Current Essay Draft:
${row.essay_text}

Recent Coach History:
${history.slice(-4).map((m) => `${m.role}: ${m.text}`).join('\n')}

Student Question: ${message}`;

  try {
    const reply = await callAiText(userId, systemPrompt, userPrompt, { temperature: 0.4 });
    const updatedHistory = [...history, { role: 'student', text: message }, { role: 'coach', text: reply }];
    db.prepare(`UPDATE writing_submissions SET coach_messages_json = ?, updated_at = datetime('now') WHERE id = ?`).run(
      JSON.stringify(updatedHistory),
      subId
    );
    res.json({ reply, coachMessages: updatedHistory });
  } catch (err) {
    if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unexpected error communicating with AI Writing Coach.' });
  }
});

export default router;
