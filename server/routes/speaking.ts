import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { db, UPLOADS_SPEAKING_DIR } from '../db.js';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';
import { SPEAKING_CUE_CARDS, SPEAKING_PART1_TOPICS } from '../curriculum/speakingPrompts.js';
import { AiNotConfiguredError, AiUnavailableError, callAiJson, transcribeAudioWithAi } from '../ai.js';

const router = Router();

const audioUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_SPEAKING_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || '.webm';
      cb(null, `spk-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});

function computeLocalSpeechMetrics(transcript: string, durationSec: number) {
  const words = transcript.trim().split(/\s+/).filter(Boolean);
  const wpm = durationSec > 0 ? Math.round((words.length / durationSec) * 60) : 0;

  const fillerPatterns = [
    { label: 'um', regex: /\bum+\b/gi },
    { label: 'uh', regex: /\buh+\b/gi },
    { label: 'like', regex: /\blike\b/gi },
    { label: 'you know', regex: /\byou know\b/gi },
    { label: 'actually', regex: /\bactually\b/gi },
    { label: 'basically', regex: /\bbasically\b/gi },
    { label: 'sort of', regex: /\bsort of\b/gi },
  ];
  const fillers: Array<{ word: string; count: number }> = [];
  let totalFillers = 0;
  for (const fp of fillerPatterns) {
    const matches = transcript.match(fp.regex);
    if (matches && matches.length > 0) {
      fillers.push({ word: fp.label, count: matches.length });
      totalFillers += matches.length;
    }
  }

  const freq = new Map<string, number>();
  for (const raw of words) {
    const clean = raw.toLowerCase().replace(/[^a-z]/g, '');
    if (clean.length >= 4) freq.set(clean, (freq.get(clean) || 0) + 1);
  }
  const repeatedWords = [...freq.entries()]
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({ word, count }));

  return {
    wordCount: words.length,
    durationSec,
    wpm,
    totalFillers,
    fillers,
    repeatedWords,
  };
}

router.get('/prompts', requireAuth, (_req, res) => {
  res.json({
    part1Topics: SPEAKING_PART1_TOPICS,
    cueCards: SPEAKING_CUE_CARDS,
  });
});

router.get('/recordings', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, part, topic, prompt_text, cue_card_json, audio_filename, mime_type, duration_sec, transcript, local_metrics_json, evaluation_json, band_overall, criteria_json, created_at
       FROM speaking_recordings
       WHERE user_id = ?
       ORDER BY created_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const recordings = rows.map((r) => ({
    ...r,
    cueCard: JSON.parse(String(r.cue_card_json || '{}')),
    localMetrics: JSON.parse(String(r.local_metrics_json || '{}')),
    evaluation: JSON.parse(String(r.evaluation_json || '{}')),
    criteria: JSON.parse(String(r.criteria_json || '{}')),
    audioUrl: `/api/speaking/recordings/${r.id}/audio`,
  }));

  res.json({ recordings });
});

router.post('/recordings', requireAuth, audioUpload.single('audio'), (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Audio recording file is required.' });
    return;
  }

  const userId = req.user!.id;
  const part = String(req.body?.part || 'part1');
  const topic = String(req.body?.topic || 'General Practice');
  const promptText = String(req.body?.promptText || '');
  const cueCardJson = String(req.body?.cueCardJson || '{}');
  const durationSec = Math.max(1, Number(req.body?.durationSec || 0));
  const transcript = String(req.body?.transcript || '').trim();
  const localMetrics = computeLocalSpeechMetrics(transcript, durationSec);

  const inserted = db
    .prepare(
      `INSERT INTO speaking_recordings (user_id, part, topic, prompt_text, cue_card_json, audio_filename, mime_type, duration_sec, transcript, local_metrics_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      part,
      topic,
      promptText,
      cueCardJson,
      req.file.filename,
      req.file.mimetype || 'audio/webm',
      durationSec,
      transcript,
      JSON.stringify(localMetrics)
    );

  const today = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO study_logs (user_id, log_date, minutes_studied, section, activity_type) VALUES (?, ?, ?, 'speaking', 'recording')`
  ).run(userId, today, Math.max(5, Math.ceil(durationSec / 60)));

  const recId = Number(inserted.lastInsertRowid);
  res.status(201).json({
    id: recId,
    audioUrl: `/api/speaking/recordings/${recId}/audio`,
    localMetrics,
    transcript,
  });
});

router.get('/recordings/:id/audio', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare(`SELECT audio_filename, mime_type FROM speaking_recordings WHERE id = ? AND user_id = ?`)
    .get(Number(req.params.id), req.user!.id) as { audio_filename: string; mime_type: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Recording not found or access denied.' });
    return;
  }

  const safePath = path.join(UPLOADS_SPEAKING_DIR, path.basename(row.audio_filename));
  if (!fs.existsSync(safePath)) {
    res.status(404).json({ error: 'Audio file missing on disk.' });
    return;
  }

  res.setHeader('Content-Type', row.mime_type || 'audio/webm');
  fs.createReadStream(safePath).pipe(res);
});

router.post('/recordings/:id/transcribe', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const recId = Number(req.params.id);
  const row = db
    .prepare(`SELECT * FROM speaking_recordings WHERE id = ? AND user_id = ?`)
    .get(recId, userId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Recording not found.' });
    return;
  }

  const safePath = path.join(UPLOADS_SPEAKING_DIR, path.basename(String(row.audio_filename)));
  if (!fs.existsSync(safePath)) {
    res.status(404).json({ error: 'Audio file missing on disk.' });
    return;
  }

  try {
    const transcript = await transcribeAudioWithAi(userId, safePath, String(row.mime_type || 'audio/webm'));
    const localMetrics = computeLocalSpeechMetrics(transcript, Number(row.duration_sec || 0));
    db.prepare(`UPDATE speaking_recordings SET transcript = ?, local_metrics_json = ? WHERE id = ? AND user_id = ?`).run(
      transcript,
      JSON.stringify(localMetrics),
      recId,
      userId
    );
    res.json({ transcript, localMetrics });
  } catch (err) {
    if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unexpected error transcribing audio.' });
  }
});

interface AiSpeakingEval {
  overallBand: number;
  criteria: {
    fluencyCoherence: { score: number; feedback: string };
    lexicalResource: { score: number; feedback: string };
    grammaticalRange: { score: number; feedback: string };
    pronunciation: { score: number; feedback: string };
  };
  fillerWordAnalysis: string;
  repetitionAnalysis: string;
  fluencyAnalysis: string;
  pronunciationFeedback: string;
  vocabularySuggestions: Array<{ used: string; better: string; example: string }>;
  grammarCorrections: Array<{ original: string; corrected: string; explanation: string }>;
  recommendations: string[];
}

router.post('/recordings/:id/evaluate', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const recId = Number(req.params.id);
  const row = db
    .prepare(`SELECT * FROM speaking_recordings WHERE id = ? AND user_id = ?`)
    .get(recId, userId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Recording not found.' });
    return;
  }

  let transcript = String(req.body?.transcript ?? row.transcript ?? '').trim();

  // If transcript is empty, attempt AI transcription first
  if (!transcript) {
    const safePath = path.join(UPLOADS_SPEAKING_DIR, path.basename(String(row.audio_filename)));
    if (fs.existsSync(safePath)) {
      try {
        transcript = await transcribeAudioWithAi(userId, safePath, String(row.mime_type || 'audio/webm'));
      } catch (err) {
        if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
          res.status(err.status).json({ code: err.code, error: err.message });
          return;
        }
      }
    }
  }

  if (!transcript || transcript.split(/\s+/).filter(Boolean).length < 5) {
    res.status(400).json({
      error: 'A transcript is needed for evaluation. Record with live speech transcription enabled, paste/edit transcript, or run AI Transcribe first.',
    });
    return;
  }

  const localMetrics = computeLocalSpeechMetrics(transcript, Number(row.duration_sec || 0));

  const systemPrompt = `You are a certified senior IELTS Speaking Examiner. Evaluate the candidate's response against the 4 official IELTS Speaking criteria: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, and Pronunciation (assessing clarity/intelligibility indicators from transcription, connected-speech phrasing, and explicit disclaimer where audio prosody requires acoustic review).
Return ONLY valid JSON:
{
  "overallBand": number,
  "criteria": {
    "fluencyCoherence": { "score": number, "feedback": string },
    "lexicalResource": { "score": number, "feedback": string },
    "grammaticalRange": { "score": number, "feedback": string },
    "pronunciation": { "score": number, "feedback": string }
  },
  "fillerWordAnalysis": string,
  "repetitionAnalysis": string,
  "fluencyAnalysis": string,
  "pronunciationFeedback": string,
  "vocabularySuggestions": [{ "used": string, "better": string, "example": string }],
  "grammarCorrections": [{ "original": string, "corrected": string, "explanation": string }],
  "recommendations": string[]
}`;

  const userPrompt = `Speaking Part: ${row.part}
Topic: ${row.topic}
Prompt: ${row.prompt_text}
Duration: ${row.duration_sec}s (${localMetrics.wpm} WPM)
Detected Fillers: ${JSON.stringify(localMetrics.fillers)}
Transcript:
${transcript}`;

  try {
    const evaluation = await callAiJson<AiSpeakingEval>(userId, systemPrompt, userPrompt);
    const overall = Math.round(Number(evaluation.overallBand) * 2) / 2;

    db.prepare(
      `UPDATE speaking_recordings
       SET transcript = ?, local_metrics_json = ?, evaluation_json = ?, band_overall = ?, criteria_json = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      transcript,
      JSON.stringify(localMetrics),
      JSON.stringify(evaluation),
      overall,
      JSON.stringify(evaluation.criteria),
      recId,
      userId
    );

    res.json({
      overallBand: overall,
      transcript,
      localMetrics,
      evaluation,
    });
  } catch (err) {
    if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unexpected error evaluating speaking response.' });
  }
});

router.delete('/recordings/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare(`SELECT audio_filename FROM speaking_recordings WHERE id = ? AND user_id = ?`)
    .get(Number(req.params.id), req.user!.id) as { audio_filename: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Recording not found.' });
    return;
  }

  const safePath = path.join(UPLOADS_SPEAKING_DIR, path.basename(row.audio_filename));
  if (fs.existsSync(safePath)) {
    fs.unlinkSync(safePath);
  }
  db.prepare(`DELETE FROM speaking_recordings WHERE id = ? AND user_id = ?`).run(
    Number(req.params.id),
    req.user!.id
  );
  res.json({ ok: true });
});

export default router;
