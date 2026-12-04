import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_SPEAKING_DIR = path.join(DATA_DIR, 'uploads', 'speaking');
export const UPLOADS_ESSAYS_DIR = path.join(DATA_DIR, 'uploads', 'essays');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_SPEAKING_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_ESSAYS_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'ielts_mastery.db');
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
export function initDatabase() {
    db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      current_band REAL NOT NULL DEFAULT 6.0,
      target_band REAL NOT NULL DEFAULT 7.5,
      exam_date TEXT NOT NULL,
      exam_type TEXT NOT NULL DEFAULT 'academic',
      english_level TEXT NOT NULL DEFAULT 'B2 Upper-Intermediate',
      daily_study_minutes INTEGER NOT NULL DEFAULT 60,
      weakest_section TEXT NOT NULL DEFAULT 'writing',
      reminder_time TEXT NOT NULL DEFAULT '19:00',
      email_reminders INTEGER NOT NULL DEFAULT 0,
      push_reminders INTEGER NOT NULL DEFAULT 1,
      weekly_report_enabled INTEGER NOT NULL DEFAULT 1,
      theme TEXT NOT NULL DEFAULT 'light',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_ai_settings (
      user_id INTEGER PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'gemini',
      api_key_encrypted TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS test_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      test_id TEXT NOT NULL,
      test_title TEXT NOT NULL,
      mode TEXT NOT NULL,
      exam_type TEXT NOT NULL,
      section TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '{}',
      marked_json TEXT NOT NULL DEFAULT '[]',
      highlights_json TEXT NOT NULL DEFAULT '{}',
      time_spent_sec INTEGER NOT NULL DEFAULT 0,
      section_timings_json TEXT NOT NULL DEFAULT '{}',
      score_raw INTEGER NOT NULL DEFAULT 0,
      total_questions INTEGER NOT NULL DEFAULT 0,
      band_score REAL NOT NULL DEFAULT 0,
      analysis_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'in_progress',
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS writing_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      task_type TEXT NOT NULL,
      prompt_id TEXT NOT NULL,
      prompt_title TEXT NOT NULL,
      prompt_text TEXT NOT NULL,
      chart_data_json TEXT NOT NULL DEFAULT '{}',
      essay_text TEXT NOT NULL,
      word_count INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1,
      parent_id INTEGER,
      status TEXT NOT NULL DEFAULT 'draft',
      band_overall REAL,
      criteria_json TEXT NOT NULL DEFAULT '{}',
      evaluation_json TEXT NOT NULL DEFAULT '{}',
      coach_messages_json TEXT NOT NULL DEFAULT '[]',
      uploaded_filename TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS speaking_recordings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      part TEXT NOT NULL,
      topic TEXT NOT NULL,
      prompt_text TEXT NOT NULL,
      cue_card_json TEXT NOT NULL DEFAULT '{}',
      audio_filename TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'audio/webm',
      duration_sec INTEGER NOT NULL DEFAULT 0,
      transcript TEXT NOT NULL DEFAULT '',
      local_metrics_json TEXT NOT NULL DEFAULT '{}',
      evaluation_json TEXT NOT NULL DEFAULT '{}',
      band_overall REAL,
      criteria_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS vocab_collections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS vocab_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      collection_id INTEGER,
      word TEXT NOT NULL,
      phonetic TEXT NOT NULL DEFAULT '',
      part_of_speech TEXT NOT NULL DEFAULT 'noun',
      definition TEXT NOT NULL,
      example TEXT NOT NULL DEFAULT '',
      synonyms_json TEXT NOT NULL DEFAULT '[]',
      collocations_json TEXT NOT NULL DEFAULT '[]',
      topic TEXT NOT NULL DEFAULT 'Academic',
      source TEXT NOT NULL DEFAULT 'custom',
      srs_box INTEGER NOT NULL DEFAULT 1,
      next_review_at TEXT NOT NULL DEFAULT (datetime('now')),
      review_count INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (collection_id) REFERENCES vocab_collections(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS study_plan_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      plan_date TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      section TEXT NOT NULL,
      duration_min INTEGER NOT NULL DEFAULT 20,
      difficulty TEXT NOT NULL DEFAULT 'Target Band',
      skill_focus TEXT NOT NULL DEFAULT '',
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      generated_reason TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mistake_notebook (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      source_type TEXT NOT NULL,
      test_attempt_id INTEGER,
      question_ref TEXT NOT NULL,
      prompt_or_question TEXT NOT NULL,
      user_answer TEXT NOT NULL,
      correct_answer TEXT NOT NULL,
      explanation TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      notes TEXT NOT NULL DEFAULT '',
      mastered INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, item_type, item_id)
    );

    CREATE TABLE IF NOT EXISTS study_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      log_date TEXT NOT NULL,
      minutes_studied INTEGER NOT NULL DEFAULT 15,
      section TEXT NOT NULL,
      activity_type TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS daily_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      challenge_date TEXT NOT NULL,
      challenge_id TEXT NOT NULL,
      user_answer TEXT NOT NULL DEFAULT '',
      is_correct INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, challenge_date)
    );

    CREATE TABLE IF NOT EXISTS latest_question_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_id TEXT NOT NULL,
      response_text TEXT NOT NULL,
      evaluation_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_attempts_user ON test_attempts(user_id, completed_at);
    CREATE INDEX IF NOT EXISTS idx_writing_user ON writing_submissions(user_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_speaking_user ON speaking_recordings(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_vocab_user ON vocab_items(user_id, next_review_at);
    CREATE INDEX IF NOT EXISTS idx_plan_user ON study_plan_items(user_id, plan_date);
    CREATE INDEX IF NOT EXISTS idx_logs_user ON study_logs(user_id, log_date);
  `);
    seedDemoAccountIfEmpty();
}
function hashPasswordSync(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
}
function addDaysIso(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
}
function seedDemoAccountIfEmpty() {
    const countRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get();
    if (countRow.cnt > 0)
        return;
    const examDate = addDaysIso(42);
    const passwordHash = hashPasswordSync('IeltsDemo2026!');
    const res = db
        .prepare(`INSERT INTO users (email, password_hash, name, current_band, target_band, exam_date, exam_type, english_level, daily_study_minutes, weakest_section, onboarding_completed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`)
        .run('alex@ieltsmastery.edu', passwordHash, 'Alex Mercer', 6.5, 8.0, examDate, 'academic', 'B2+ Upper-Intermediate', 75, 'writing');
    const userId = Number(res.lastInsertRowid);
    // Seed historical test attempts to show realistic score progression
    const seedAttempts = [
        {
            test_id: 'acad-listening-1',
            test_title: 'Academic Listening Diagnostic 1',
            mode: 'section',
            exam_type: 'academic',
            section: 'listening',
            score_raw: 24,
            total_questions: 40,
            band_score: 6.0,
            time_spent_sec: 1740,
            days_ago: 21,
            analysis: {
                questionTypeStats: {
                    'Form Completion': { correct: 7, total: 10 },
                    'Multiple Choice': { correct: 6, total: 12 },
                    'Map Labelling': { correct: 4, total: 8 },
                    'Note Completion': { correct: 7, total: 10 },
                },
                weaknesses: ['Map Labelling spatial prepositions', 'Multiple Choice distractor traps'],
            },
        },
        {
            test_id: 'acad-reading-1',
            test_title: 'Academic Reading Practice Test 1',
            mode: 'section',
            exam_type: 'academic',
            section: 'reading',
            score_raw: 27,
            total_questions: 40,
            band_score: 6.5,
            time_spent_sec: 3480,
            days_ago: 14,
            analysis: {
                questionTypeStats: {
                    'True / False / Not Given': { correct: 6, total: 10 },
                    'Matching Headings': { correct: 5, total: 8 },
                    'Multiple Choice': { correct: 6, total: 8 },
                    'Summary Completion': { correct: 10, total: 14 },
                },
                weaknesses: ['Distinguishing False vs Not Given', 'Matching Headings main-idea synthesis'],
            },
        },
        {
            test_id: 'acad-listening-1',
            test_title: 'Academic Listening Practice Test 1 (Retake)',
            mode: 'section',
            exam_type: 'academic',
            section: 'listening',
            score_raw: 31,
            total_questions: 40,
            band_score: 7.0,
            time_spent_sec: 1680,
            days_ago: 5,
            analysis: {
                questionTypeStats: {
                    'Form Completion': { correct: 9, total: 10 },
                    'Multiple Choice': { correct: 8, total: 12 },
                    'Map Labelling': { correct: 6, total: 8 },
                    'Note Completion': { correct: 8, total: 10 },
                },
                weaknesses: ['Multi-speaker academic Part 3 distractors'],
            },
        },
    ];
    for (const a of seedAttempts) {
        const completedAt = new Date(Date.now() - a.days_ago * 86400000).toISOString();
        db.prepare(`INSERT INTO test_attempts (user_id, test_id, test_title, mode, exam_type, section, score_raw, total_questions, band_score, time_spent_sec, analysis_json, status, started_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?)`).run(userId, a.test_id, a.test_title, a.mode, a.exam_type, a.section, a.score_raw, a.total_questions, a.band_score, a.time_spent_sec, JSON.stringify(a.analysis), completedAt, completedAt);
    }
    // Seed study logs for past 6 days (active 6-day streak including today)
    const sections = ['reading', 'listening', 'writing', 'speaking', 'vocabulary', 'reading'];
    for (let i = 5; i >= 0; i--) {
        const logDate = addDaysIso(-i);
        db.prepare(`INSERT INTO study_logs (user_id, log_date, minutes_studied, section, activity_type)
       VALUES (?, ?, ?, ?, ?)`).run(userId, logDate, 45 + (5 - i) * 8, sections[i], 'practice');
    }
    // Seed starter vocabulary collections and flashcards
    const col1 = db
        .prepare(`INSERT INTO vocab_collections (user_id, name, description) VALUES (?, ?, ?)`)
        .run(userId, 'Academic Writing Task 2 Power Words', 'High-utility Band 7.5+ lexis for argumentation and cohesion');
    const col2 = db
        .prepare(`INSERT INTO vocab_collections (user_id, name, description) VALUES (?, ?, ?)`)
        .run(userId, 'Environment & Urbanization', 'Recurring IELTS Reading & Speaking Part 3 vocabulary');
    const starterWords = [
        {
            colId: Number(col1.lastInsertRowid),
            word: 'mitigate',
            phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
            pos: 'verb',
            def: 'to make something harmful, unpleasant, or bad less severe or serious',
            ex: 'Targeted public transit subsidies can significantly mitigate urban traffic congestion.',
            syn: ['alleviate', 'attenuate', 'ameliorate'],
            col: ['mitigate the impact', 'mitigate climate risks'],
            topic: 'Policy & Society',
        },
        {
            colId: Number(col1.lastInsertRowid),
            word: 'ubiquitous',
            phonetic: '/juːˈbɪk.wɪ.təs/',
            pos: 'adjective',
            def: 'present, appearing, or found everywhere',
            ex: 'Algorithmic recommendation feeds have become ubiquitous across modern media platforms.',
            syn: ['omnipresent', 'pervasive', 'widespread'],
            col: ['become ubiquitous', 'ubiquitous presence'],
            topic: 'Technology',
        },
        {
            colId: Number(col2.lastInsertRowid),
            word: 'exacerbate',
            phonetic: '/ɪɡˈzæs.ə.beɪt/',
            pos: 'verb',
            def: 'to make a problem, bad situation, or negative feeling worse',
            ex: 'Unregulated coastal development can exacerbate seasonal flooding.',
            syn: ['aggravate', 'intensify', 'compound'],
            col: ['exacerbate inequalities', 'exacerbate the crisis'],
            topic: 'Environment',
        },
    ];
    for (const w of starterWords) {
        db.prepare(`INSERT INTO vocab_items (user_id, collection_id, word, phonetic, part_of_speech, definition, example, synonyms_json, collocations_json, topic, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'built_in')`).run(userId, w.colId, w.word, w.phonetic, w.pos, w.def, w.ex, JSON.stringify(w.syn), JSON.stringify(w.col), w.topic);
    }
    // Seed a sample draft writing submission
    db.prepare(`INSERT INTO writing_submissions (user_id, task_type, prompt_id, prompt_title, prompt_text, essay_text, word_count, version, status)
     VALUES (?, 't2', 'wt2-remote-work', 'Remote Work & Urban Infrastructure', ?, ?, ?, 1, 'draft')`).run(userId, 'In many countries, a growing proportion of the workforce now works remotely from home rather than commuting to city-centre offices. Do the advantages of this trend outweigh the disadvantages?', 'The rapid adoption of remote working arrangements has reshaped modern employment across major metropolitan areas. While critics argue that working from home weakens team cohesion and harms city-centre service businesses, I believe the long-term benefits for productivity and environmental sustainability outweigh these drawbacks.\n\nFirst, eliminating daily commuting saves employees significant time and reduces transport-related carbon emissions. When professionals no longer spend two hours in traffic, they experience lower stress levels and report stronger work-life balance.\n\nOn the other hand, prolonged isolation can reduce spontaneous collaboration among junior staff. Nevertheless, hybrid schedules and structured digital mentorship can effectively address this limitation.', 103);
    // Seed a sample mistake notebook entry
    db.prepare(`INSERT INTO mistake_notebook (user_id, source_type, question_ref, prompt_or_question, user_answer, correct_answer, explanation, category, notes)
     VALUES (?, 'reading', 'Passage 1 · Q4 (TFNG)', 'The researchers expected solar microgrids to lower maintenance costs within the first year.', 'FALSE', 'NOT GIVEN', 'The passage states that solar microgrids reduced diesel expenditure, but makes no mention of whether researchers expected maintenance costs to fall within the first year.', 'True / False / Not Given', 'Do not assume expectations when the text only reports an outcome.')`).run(userId);
}
