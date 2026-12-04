import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { LISTENING_TESTS } from '../curriculum/listeningTests.js';
import { READING_TESTS } from '../curriculum/readingTests.js';
import { WRITING_PROMPTS } from '../curriculum/writingPrompts.js';
import { SPEAKING_CUE_CARDS, SPEAKING_PART1_TOPICS } from '../curriculum/speakingPrompts.js';
import { callAiJson, resolveAiConfig } from '../ai.js';
const router = Router();
// Official IELTS Listening & Academic/General Reading raw-to-band approximation (40 items)
export function rawScoreToIeltsBand(raw, total, examType, section) {
    const scaled40 = total > 0 ? Math.round((raw / total) * 40) : 0;
    if (section === 'reading' && examType === 'general') {
        if (scaled40 >= 40)
            return 9.0;
        if (scaled40 >= 39)
            return 8.5;
        if (scaled40 >= 37)
            return 8.0;
        if (scaled40 >= 36)
            return 7.5;
        if (scaled40 >= 34)
            return 7.0;
        if (scaled40 >= 32)
            return 6.5;
        if (scaled40 >= 30)
            return 6.0;
        if (scaled40 >= 27)
            return 5.5;
        if (scaled40 >= 23)
            return 5.0;
        if (scaled40 >= 19)
            return 4.5;
        if (scaled40 >= 15)
            return 4.0;
        return 3.5;
    }
    if (scaled40 >= 39)
        return 9.0;
    if (scaled40 >= 37)
        return 8.5;
    if (scaled40 >= 35)
        return 8.0;
    if (scaled40 >= 33)
        return 7.5;
    if (scaled40 >= 30)
        return 7.0;
    if (scaled40 >= 27)
        return 6.5;
    if (scaled40 >= 23)
        return 6.0;
    if (scaled40 >= 19)
        return 5.5;
    if (scaled40 >= 15)
        return 5.0;
    if (scaled40 >= 13)
        return 4.5;
    if (scaled40 >= 10)
        return 4.0;
    return 3.5;
}
function normalizeAnswer(val) {
    return val
        .trim()
        .toLowerCase()
        .replace(/[’']/g, "'")
        .replace(/\s+/g, ' ');
}
function isAnswerCorrect(userRaw, accepted, isMulti) {
    if (!userRaw)
        return false;
    if (isMulti) {
        const userArr = Array.isArray(userRaw)
            ? userRaw.map((v) => v.trim().toUpperCase())
            : String(userRaw)
                .split(',')
                .map((v) => v.trim().toUpperCase())
                .filter(Boolean);
        const expectedSet = new Set(accepted.map((a) => a.trim().toUpperCase()));
        if (userArr.length !== expectedSet.size)
            return false;
        return userArr.every((v) => expectedSet.has(v));
    }
    const userNorm = normalizeAnswer(Array.isArray(userRaw) ? userRaw.join(' ') : String(userRaw));
    return accepted.some((acc) => normalizeAnswer(acc) === userNorm);
}
router.get('/listening', requireAuth, (_req, res) => {
    res.json({ tests: LISTENING_TESTS });
});
router.get('/reading', requireAuth, (_req, res) => {
    res.json({ tests: READING_TESTS });
});
router.post('/random-mock', requireAuth, (req, res) => {
    const { examType = 'academic' } = req.body ?? {};
    const listening = LISTENING_TESTS[0];
    const reading = READING_TESTS.find((t) => t.examType === (examType === 'general' ? 'general' : 'academic')) ?? READING_TESTS[0];
    const task1Pool = WRITING_PROMPTS.filter((p) => examType === 'general' ? p.taskType === 'gt_t1' : p.taskType === 'academic_t1');
    const task2Pool = WRITING_PROMPTS.filter((p) => p.taskType === 't2');
    const task1 = task1Pool[Math.floor(Math.random() * task1Pool.length)];
    const task2 = task2Pool[Math.floor(Math.random() * task2Pool.length)];
    const speakingP1 = SPEAKING_PART1_TOPICS[Math.floor(Math.random() * SPEAKING_PART1_TOPICS.length)];
    const speakingP2 = SPEAKING_CUE_CARDS[Math.floor(Math.random() * SPEAKING_CUE_CARDS.length)];
    res.json({
        mockId: `random-mock-${Date.now()}`,
        examType: examType === 'general' ? 'general' : 'academic',
        listeningId: listening.id,
        readingId: reading.id,
        writingPrompts: [task1, task2],
        speakingPack: { part1: speakingP1, cueCard: speakingP2 },
    });
});
router.get('/attempts', requireAuth, (req, res) => {
    const userId = req.user.id;
    const rows = db
        .prepare(`SELECT id, test_id, test_title, mode, exam_type, section, score_raw, total_questions, band_score, time_spent_sec, status, started_at, completed_at
       FROM test_attempts
       WHERE user_id = ?
       ORDER BY COALESCE(completed_at, started_at) DESC`)
        .all(userId);
    res.json({ attempts: rows });
});
router.get('/attempts/:id', requireAuth, (req, res) => {
    const userId = req.user.id;
    const row = db
        .prepare(`SELECT * FROM test_attempts WHERE id = ? AND user_id = ?`)
        .get(Number(req.params.id), userId);
    if (!row) {
        res.status(404).json({ error: 'Test attempt not found.' });
        return;
    }
    res.json({
        attempt: {
            ...row,
            answers: JSON.parse(String(row.answers_json || '{}')),
            marked: JSON.parse(String(row.marked_json || '[]')),
            highlights: JSON.parse(String(row.highlights_json || '{}')),
            sectionTimings: JSON.parse(String(row.section_timings_json || '{}')),
            analysis: JSON.parse(String(row.analysis_json || '{}')),
        },
    });
});
router.post('/attempts', requireAuth, (req, res) => {
    const userId = req.user.id;
    const { attemptId, testId, testTitle, mode = 'section', examType = 'academic', section = 'reading', answers = {}, marked = [], highlights = {}, timeSpentSec = 0, sectionTimings = {}, } = req.body ?? {};
    if (attemptId) {
        const existing = db
            .prepare(`SELECT id, status FROM test_attempts WHERE id = ? AND user_id = ?`)
            .get(Number(attemptId), userId);
        if (!existing) {
            res.status(404).json({ error: 'Attempt not found.' });
            return;
        }
        if (existing.status === 'completed') {
            res.json({ attemptId: existing.id, saved: true });
            return;
        }
        db.prepare(`UPDATE test_attempts
       SET answers_json = ?, marked_json = ?, highlights_json = ?, time_spent_sec = ?, section_timings_json = ?
       WHERE id = ? AND user_id = ?`).run(JSON.stringify(answers), JSON.stringify(marked), JSON.stringify(highlights), Number(timeSpentSec) || 0, JSON.stringify(sectionTimings), existing.id, userId);
        res.json({ attemptId: existing.id, saved: true });
        return;
    }
    const inserted = db
        .prepare(`INSERT INTO test_attempts (user_id, test_id, test_title, mode, exam_type, section, answers_json, marked_json, highlights_json, time_spent_sec, section_timings_json, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_progress')`)
        .run(userId, String(testId || 'custom'), String(testTitle || 'IELTS Practice Test'), String(mode), String(examType), String(section), JSON.stringify(answers), JSON.stringify(marked), JSON.stringify(highlights), Number(timeSpentSec) || 0, JSON.stringify(sectionTimings));
    res.status(201).json({ attemptId: Number(inserted.lastInsertRowid), saved: true });
});
router.post('/attempts/:id/submit', requireAuth, async (req, res) => {
    const userId = req.user.id;
    const attemptId = Number(req.params.id);
    const existing = db
        .prepare(`SELECT * FROM test_attempts WHERE id = ? AND user_id = ?`)
        .get(attemptId, userId);
    if (!existing) {
        res.status(404).json({ error: 'Test attempt not found.' });
        return;
    }
    const body = req.body ?? {};
    const answers = (body.answers ?? JSON.parse(String(existing.answers_json || '{}')));
    const marked = (body.marked ?? JSON.parse(String(existing.marked_json || '[]')));
    const highlights = (body.highlights ?? JSON.parse(String(existing.highlights_json || '{}')));
    const timeSpentSec = Number(body.timeSpentSec ?? existing.time_spent_sec ?? 0);
    const sectionTimings = (body.sectionTimings ?? JSON.parse(String(existing.section_timings_json || '{}')));
    const testId = String(existing.test_id);
    const section = String(existing.section);
    const examType = existing.exam_type === 'general' ? 'general' : 'academic';
    let scoreRaw = 0;
    let totalQuestions = 0;
    const questionTypeStats = {};
    const questionReviews = [];
    const weaknesses = [];
    if (section === 'listening') {
        const test = LISTENING_TESTS.find((t) => t.id === testId) ?? LISTENING_TESTS[0];
        const allQs = [];
        for (const s of test.sections) {
            for (const q of s.questions) {
                allQs.push({ ...q, sectionNumber: s.sectionNumber });
            }
        }
        totalQuestions = allQs.length;
        for (const q of allQs) {
            const userAns = answers[q.id];
            const correct = isAnswerCorrect(userAns, q.acceptedAnswers, q.type === 'multiple_answer');
            if (correct)
                scoreRaw += 1;
            if (!questionTypeStats[q.typeLabel])
                questionTypeStats[q.typeLabel] = { correct: 0, total: 0 };
            questionTypeStats[q.typeLabel].total += 1;
            if (correct)
                questionTypeStats[q.typeLabel].correct += 1;
            questionReviews.push({
                id: q.id,
                number: q.number,
                sectionNumber: q.sectionNumber,
                typeLabel: q.typeLabel,
                prompt: q.prompt,
                userAnswer: Array.isArray(userAns) ? userAns.join(', ') : userAns || '',
                correctAnswers: q.acceptedAnswers,
                isCorrect: correct,
                explanation: q.explanation,
                transcriptLineId: q.transcriptLineId,
                evidenceQuote: q.evidenceQuote,
                distractorExplanation: q.distractorExplanation,
                paraphrases: q.paraphrases,
                commonMistake: q.commonMistake,
            });
        }
    }
    else {
        const test = READING_TESTS.find((t) => t.id === testId) ?? READING_TESTS[0];
        const allQs = [];
        for (const p of test.passages) {
            for (const q of p.questions) {
                allQs.push({ ...q, passageNumber: p.passageNumber });
            }
        }
        totalQuestions = allQs.length;
        for (const q of allQs) {
            const userAns = answers[q.id];
            const correct = isAnswerCorrect(userAns, q.acceptedAnswers, false);
            if (correct)
                scoreRaw += 1;
            if (!questionTypeStats[q.typeLabel])
                questionTypeStats[q.typeLabel] = { correct: 0, total: 0 };
            questionTypeStats[q.typeLabel].total += 1;
            if (correct)
                questionTypeStats[q.typeLabel].correct += 1;
            questionReviews.push({
                id: q.id,
                number: q.number,
                passageNumber: q.passageNumber,
                typeLabel: q.typeLabel,
                prompt: q.prompt,
                userAnswer: Array.isArray(userAns) ? userAns.join(', ') : userAns || '',
                correctAnswers: q.acceptedAnswers,
                isCorrect: correct,
                evidenceParagraph: q.evidenceParagraph,
                evidenceSentence: q.evidenceSentence,
                whyCorrect: q.whyCorrect,
                whyOthersIncorrect: q.whyOthersIncorrect,
                paraphrases: q.paraphrases,
            });
        }
    }
    for (const [qType, stat] of Object.entries(questionTypeStats)) {
        if (stat.total > 0 && stat.correct / stat.total < 0.65) {
            weaknesses.push(`${qType} (${stat.correct}/${stat.total} correct)`);
        }
    }
    const bandScore = rawScoreToIeltsBand(scoreRaw, totalQuestions, examType, section === 'listening' ? 'listening' : 'reading');
    // Reading speed WPM calculation if reading test
    let readingSpeedWpm = null;
    if (section === 'reading') {
        const test = READING_TESTS.find((t) => t.id === testId) ?? READING_TESTS[0];
        const totalWords = test.passages.reduce((sum, p) => sum + p.wordCount, 0);
        const mins = Math.max(1, timeSpentSec / 60);
        readingSpeedWpm = Math.round(totalWords / mins);
    }
    let aiStrategy = null;
    if (resolveAiConfig(userId)) {
        try {
            aiStrategy = await callAiJson(userId, 'You are an IELTS senior examiner. Given section performance statistics, return concise JSON { "summary": string, "focusPlan": string[] } with 3 actionable improvement steps.', `Section: ${section} (${examType}). Score: ${scoreRaw}/${totalQuestions} (Band ${bandScore}). Time spent: ${timeSpentSec}s. Question-type accuracy: ${JSON.stringify(questionTypeStats)}.`);
        }
        catch {
            aiStrategy = null;
        }
    }
    const analysis = {
        questionTypeStats,
        weaknesses: weaknesses.length > 0
            ? weaknesses
            : ['Strong overall accuracy—focus on time efficiency under 0.5-band pressure'],
        readingSpeedWpm,
        timePerQuestionSec: totalQuestions > 0 ? Math.round(timeSpentSec / totalQuestions) : 0,
        questionReviews,
        aiStrategy,
        aiConfigured: Boolean(resolveAiConfig(userId)),
    };
    const completedAt = new Date().toISOString();
    db.prepare(`UPDATE test_attempts
     SET answers_json = ?, marked_json = ?, highlights_json = ?, time_spent_sec = ?, section_timings_json = ?,
         score_raw = ?, total_questions = ?, band_score = ?, analysis_json = ?, status = 'completed', completed_at = ?
     WHERE id = ? AND user_id = ?`).run(JSON.stringify(answers), JSON.stringify(marked), JSON.stringify(highlights), timeSpentSec, JSON.stringify(sectionTimings), scoreRaw, totalQuestions, bandScore, JSON.stringify(analysis), completedAt, attemptId, userId);
    // Log study session
    const minsStudied = Math.max(5, Math.round(timeSpentSec / 60));
    db.prepare(`INSERT INTO study_logs (user_id, log_date, minutes_studied, section, activity_type) VALUES (?, ?, ?, ?, 'test_completed')`).run(userId, completedAt.slice(0, 10), minsStudied, section);
    res.json({
        attemptId,
        scoreRaw,
        totalQuestions,
        bandScore,
        analysis,
        completedAt,
    });
});
export default router;
