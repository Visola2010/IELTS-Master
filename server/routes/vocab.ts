import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';
import { CURATED_VOCABULARY } from '../curriculum/vocabularyBank.js';

const router = Router();

router.get('/curated', requireAuth, (_req, res) => {
  res.json({ curated: CURATED_VOCABULARY });
});

router.get('/collections', requireAuth, (req: AuthenticatedRequest, res) => {
  const collections = db
    .prepare(
      `SELECT c.id, c.name, c.description, c.created_at,
              (SELECT COUNT(*) FROM vocab_items v WHERE v.collection_id = c.id AND v.user_id = c.user_id) as word_count
       FROM vocab_collections c
       WHERE c.user_id = ?
       ORDER BY c.created_at ASC`
    )
    .all(req.user!.id);
  res.json({ collections });
});

router.post('/collections', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, description = '' } = req.body ?? {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Collection name is required.' });
    return;
  }
  const inserted = db
    .prepare(`INSERT INTO vocab_collections (user_id, name, description) VALUES (?, ?, ?)`)
    .run(req.user!.id, name.trim(), String(description).trim());
  res.status(201).json({ id: Number(inserted.lastInsertRowid), name: name.trim(), description });
});

router.get('/items', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM vocab_items
       WHERE user_id = ?
       ORDER BY datetime(next_review_at) ASC, created_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const items = rows.map((r) => ({
    ...r,
    synonyms: JSON.parse(String(r.synonyms_json || '[]')),
    collocations: JSON.parse(String(r.collocations_json || '[]')),
  }));
  res.json({ items });
});

router.post('/items', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const {
    collectionId = null,
    word,
    phonetic = '',
    partOfSpeech = 'noun',
    definition,
    example = '',
    synonyms = [],
    collocations = [],
    topic = 'Academic',
    source = 'custom',
  } = req.body ?? {};

  if (!word || !definition) {
    res.status(400).json({ error: 'Word and definition are required.' });
    return;
  }

  let targetColId = collectionId ? Number(collectionId) : null;
  if (!targetColId) {
    const firstCol = db
      .prepare(`SELECT id FROM vocab_collections WHERE user_id = ? ORDER BY id ASC LIMIT 1`)
      .get(userId) as { id: number } | undefined;
    if (firstCol) {
      targetColId = firstCol.id;
    } else {
      const created = db
        .prepare(`INSERT INTO vocab_collections (user_id, name, description) VALUES (?, ?, ?)`)
        .run(userId, 'Saved Exam Vocabulary', 'Personal IELTS word collection');
      targetColId = Number(created.lastInsertRowid);
    }
  }

  const existing = db
    .prepare(`SELECT id FROM vocab_items WHERE user_id = ? AND LOWER(word) = LOWER(?)`)
    .get(userId, String(word).trim()) as { id: number } | undefined;

  if (existing) {
    res.json({ id: existing.id, alreadySaved: true });
    return;
  }

  const inserted = db
    .prepare(
      `INSERT INTO vocab_items (user_id, collection_id, word, phonetic, part_of_speech, definition, example, synonyms_json, collocations_json, topic, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      targetColId,
      String(word).trim(),
      String(phonetic),
      String(partOfSpeech),
      String(definition).trim(),
      String(example).trim(),
      JSON.stringify(Array.isArray(synonyms) ? synonyms : []),
      JSON.stringify(Array.isArray(collocations) ? collocations : []),
      String(topic),
      String(source)
    );

  res.status(201).json({ id: Number(inserted.lastInsertRowid), alreadySaved: false });
});

// Spaced repetition review (Leitner / SM-2 inspired boxes 1..5: 1d, 2d, 5d, 10d, 21d)
router.post('/items/:id/review', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const itemId = Number(req.params.id);
  const { recalled } = req.body ?? {};

  const row = db
    .prepare(`SELECT srs_box, review_count, correct_count FROM vocab_items WHERE id = ? AND user_id = ?`)
    .get(itemId, userId) as { srs_box: number; review_count: number; correct_count: number } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Vocabulary item not found.' });
    return;
  }

  const nextBox = recalled ? Math.min(5, row.srs_box + 1) : 1;
  const intervalDays = [1, 2, 5, 10, 21][nextBox - 1] ?? 1;
  const nextReview = new Date(Date.now() + intervalDays * 86400000).toISOString();

  db.prepare(
    `UPDATE vocab_items
     SET srs_box = ?, next_review_at = ?, review_count = review_count + 1, correct_count = correct_count + ?
     WHERE id = ? AND user_id = ?`
  ).run(nextBox, nextReview, recalled ? 1 : 0, itemId, userId);

  const today = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO study_logs (user_id, log_date, minutes_studied, section, activity_type) VALUES (?, ?, 3, 'vocabulary', 'srs_review')`
  ).run(userId, today);

  res.json({ srsBox: nextBox, nextReviewAt: nextReview, intervalDays });
});

router.delete('/items/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare(`DELETE FROM vocab_items WHERE id = ? AND user_id = ?`).run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

export default router;
