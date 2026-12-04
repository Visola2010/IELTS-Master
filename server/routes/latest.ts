import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';
import { LATEST_QUESTIONS } from '../curriculum/latestQuestions.js';
import { AiNotConfiguredError, AiUnavailableError, callAiJson, callAiText } from '../ai.js';

const router = Router();

router.get('/', requireAuth, (_req, res) => {
  res.json({
    questions: LATEST_QUESTIONS,
    disclaimer:
      'Reported questions reflect student-recalled themes; Predicted Trends and AI-Generated Practice items are created for structured preparation only and are never guaranteed to appear on any official IELTS exam.',
  });
});

router.post('/ai-assist', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const { questionId, action, studentResponse = '' } = req.body ?? {};
  const item = LATEST_QUESTIONS.find((q) => q.id === questionId);

  if (!item) {
    res.status(404).json({ error: 'Question item not found.' });
    return;
  }

  try {
    if (action === 'followups') {
      const data = await callAiJson<{ followUps: string[]; recurringAngle: string }>(
        userId,
        'You are an IELTS examiner trainer. Generate 4 realistic IELTS follow-up questions and 1 note on why this topic recurs. Label output as AI-generated practice. Return JSON { "followUps": string[], "recurringAngle": string }.',
        `Section: ${item.section}\nTopic: ${item.topic}\nPrompt: ${item.prompt}`
      );
      res.json({ action, ...data });
      return;
    }

    if (action === 'sample_answer') {
      const answer = await callAiText(
        userId,
        'You are a Band 8.5 IELTS model-answer author. Write a clear, natural, well-structured Band 8.5 sample response appropriate for this IELTS section, plus 3 bullet notes explaining why it scores Band 8.5.',
        `Section: ${item.section}\nPrompt: ${item.prompt}\nKey Ideas: ${item.keyIdeas.join(', ')}`
      );
      res.json({ action, sampleAnswer: answer });
      return;
    }

    if (action === 'evaluate') {
      if (!String(studentResponse).trim()) {
        res.status(400).json({ error: 'Please write or paste your practice response first.' });
        return;
      }
      const evalJson = await callAiJson<{
        estimatedBand: number;
        strengths: string[];
        improvements: string[];
        upgradedExample: string;
      }>(
        userId,
        'You are a certified IELTS examiner. Evaluate this short practice response and return JSON { "estimatedBand": number, "strengths": string[], "improvements": string[], "upgradedExample": string }.',
        `Section: ${item.section}\nPrompt: ${item.prompt}\nStudent Response:\n${studentResponse}`
      );

      db.prepare(
        `INSERT INTO latest_question_responses (user_id, question_id, response_text, evaluation_json) VALUES (?, ?, ?, ?)`
      ).run(userId, item.id, String(studentResponse), JSON.stringify(evalJson));

      res.json({ action, evaluation: evalJson });
      return;
    }

    if (action === 'trend_practice') {
      const practice = await callAiJson<{
        title: string;
        sourceLabel: string;
        questions: Array<{ prompt: string; focusTip: string }>;
      }>(
        userId,
        'You are an IELTS curriculum designer. Create an original AI-generated mini practice set inspired by this topic trend. Return JSON { "title": string, "sourceLabel": "AI-Generated Practice (Not Official Exam)", "questions": [{ "prompt": string, "focusTip": string }] } with 3 items.',
        `Topic: ${item.topic}\nBase Prompt: ${item.prompt}`
      );
      res.json({ action, practice });
      return;
    }

    res.status(400).json({ error: 'Unsupported AI action.' });
  } catch (err) {
    if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unexpected error running AI assistant.' });
  }
});

export default router;
