import { Router } from 'express';
import { db } from '../db.js';
import { encryptSecret, requireAuth, type AuthenticatedRequest } from '../auth.js';
import { callAiText, getAiConfigStatus, type AiProvider } from '../ai.js';

const router = Router();

router.get('/ai-settings', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ status: getAiConfigStatus(req.user!.id) });
});

router.put('/ai-settings', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const { provider = 'gemini', apiKey, model = '', clearKey = false } = req.body ?? {};
  const validProvider: AiProvider = provider === 'openai' ? 'openai' : 'gemini';

  const existing = db
    .prepare(`SELECT api_key_encrypted FROM user_ai_settings WHERE user_id = ?`)
    .get(userId) as { api_key_encrypted: string } | undefined;

  let encrypted = existing?.api_key_encrypted || '';
  if (clearKey) {
    encrypted = '';
  } else if (typeof apiKey === 'string' && apiKey.trim().length > 0) {
    encrypted = encryptSecret(apiKey.trim());
  }

  db.prepare(
    `INSERT INTO user_ai_settings (user_id, provider, api_key_encrypted, model, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       provider = excluded.provider,
       api_key_encrypted = excluded.api_key_encrypted,
       model = excluded.model,
       updated_at = datetime('now')`
  ).run(userId, validProvider, encrypted, String(model).trim());

  res.json({ status: getAiConfigStatus(userId) });
});

router.post('/ai-settings/test', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const reply = await callAiText(
      req.user!.id,
      'You are a connectivity check. Reply with exactly: OK',
      'Respond with OK'
    );
    res.json({ ok: true, reply: reply.slice(0, 80) });
  } catch (err) {
    const e = err as { status?: number; code?: string; message?: string };
    res.status(e.status || 502).json({ ok: false, code: e.code, error: e.message || 'Connection test failed.' });
  }
});

export default router;
