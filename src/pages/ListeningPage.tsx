import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Play,
  Pause,
  RotateCcw,
  Clock,
  Flag,
  CheckCircle2,
  XCircle,
  BookmarkPlus,
  BookX,
  Volume2,
  Download,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ListeningAudioController, speakSingleWord } from '../lib/speechEngine';
import { ListeningMapSvg } from '../components/DiagramRenderer';
import { exportTestResultPdf } from '../lib/pdfExport';
import { useToast } from '../components/Toast';
import type { UserProfile } from '../types/ielts';

interface ListeningTestData {
  id: string;
  title: string;
  examType: 'academic' | 'general';
  difficulty: string;
  durationMinutes: number;
  description: string;
  sections: Array<{
    sectionNumber: 1 | 2 | 3 | 4;
    title: string;
    context: string;
    accents: string[];
    instructions: string;
    mapConfig?: {
      title: string;
      subtitle: string;
      landmarks: Array<{ id: string; label: string; x: number; y: number; w: number; h: number; kind: string }>;
      hotspots: Array<{ letter: string; x: number; y: number }>;
    };
    transcript: Array<{
      id: string;
      speaker: string;
      accent: 'en-GB' | 'en-AU' | 'en-US' | 'en-CA';
      accentLabel: string;
      text: string;
    }>;
    questions: Array<{
      id: string;
      number: number;
      type: string;
      typeLabel: string;
      prompt: string;
      wordLimit?: string;
      options?: Array<{ key: string; label: string }>;
      acceptedAnswers: string[];
      multiSelectCount?: number;
      explanation: string;
      transcriptLineId: string;
      evidenceQuote: string;
      distractorExplanation: string;
      paraphrases: Array<{ audioPhrase: string; questionPhrase: string }>;
      commonMistake: string;
    }>;
    keyVocabulary: Array<{
      word: string;
      phonetic: string;
      partOfSpeech: string;
      definition: string;
      example: string;
      synonyms: string[];
    }>;
  }>;
}

interface ReviewResult {
  attemptId: number;
  scoreRaw: number;
  totalQuestions: number;
  bandScore: number;
  analysis: {
    questionTypeStats: Record<string, { correct: number; total: number }>;
    weaknesses: string[];
    timePerQuestionSec: number;
    questionReviews: Array<{
      id: string;
      number: number;
      sectionNumber: number;
      typeLabel: string;
      prompt: string;
      userAnswer: string;
      correctAnswers: string[];
      isCorrect: boolean;
      explanation: string;
      transcriptLineId: string;
      evidenceQuote: string;
      distractorExplanation: string;
      paraphrases: Array<{ audioPhrase: string; questionPhrase: string }>;
      commonMistake: string;
    }>;
    aiStrategy?: { summary: string; focusPlan: string[] } | null;
  };
}

export function ListeningPage({
  user,
  initialTestId,
  onCompleted,
}: {
  user: UserProfile;
  initialTestId?: string;
  onCompleted?: () => void;
}) {
  const { showToast } = useToast();
  const [tests, setTests] = useState<ListeningTestData[]>([]);
  const [activeTest, setActiveTest] = useState<ListeningTestData | null>(null);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [marked, setMarked] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Audio playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentLineIdx, setCurrentLineIdx] = useState(0);
  const [activeLineId, setActiveLineId] = useState<string>('');
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const audioRef = useRef<ListeningAudioController | null>(null);

  useEffect(() => {
    apiFetch<{ tests: ListeningTestData[] }>('/api/tests/listening')
      .then((d) => {
        setTests(d.tests);
        if (initialTestId) {
          const found = d.tests.find((t) => t.id === initialTestId);
          if (found) startTest(found);
        }
      })
      .catch(() => showToast('Failed to load Listening tests', 'error'));
    return () => {
      audioRef.current?.stop();
    };
  }, []);

  const currentSection = activeTest?.sections[activeSectionIdx] ?? null;

  useEffect(() => {
    if (!currentSection) return;
    audioRef.current?.stop();
    audioRef.current = new ListeningAudioController(currentSection.transcript, {
      onLineChange: (idx, id) => {
        setCurrentLineIdx(idx);
        setActiveLineId(id);
      },
      onStatusChange: (playing) => setIsPlaying(playing),
    });
    audioRef.current.setRate(playbackRate);
    setCurrentLineIdx(0);
    setActiveLineId('');
    return () => {
      audioRef.current?.stop();
    };
  }, [activeTest?.id, activeSectionIdx]);

  // Timer
  useEffect(() => {
    if (!activeTest || review) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
      setElapsedSec((e) => e + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTest, review]);

  // Auto-save every 6 seconds
  useEffect(() => {
    if (!activeTest || !attemptId || review) return;
    const id = window.setInterval(() => {
      apiFetch('/api/tests/attempts', {
        method: 'POST',
        body: JSON.stringify({ attemptId, answers, marked, timeSpentSec: elapsedSec }),
      }).catch(() => {});
    }, 6000);
    return () => window.clearInterval(id);
  }, [activeTest, attemptId, answers, marked, elapsedSec, review]);

  const startTest = async (test: ListeningTestData) => {
    setActiveTest(test);
    setActiveSectionIdx(0);
    setAnswers({});
    setMarked([]);
    setSecondsLeft(test.durationMinutes * 60);
    setElapsedSec(0);
    setReview(null);
    try {
      const created = await apiFetch<{ attemptId: number }>('/api/tests/attempts', {
        method: 'POST',
        body: JSON.stringify({
          testId: test.id,
          testTitle: test.title,
          mode: 'section',
          examType: test.examType,
          section: 'listening',
        }),
      });
      setAttemptId(created.attemptId);
    } catch {
      showToast('Could not initialize test session', 'error');
    }
  };

  const toggleMark = (qId: string) => {
    setMarked((prev) => (prev.includes(qId) ? prev.filter((x) => x !== qId) : [...prev, qId]));
  };

  const toggleMultiOption = (qId: string, optKey: string, maxCount: number) => {
    setAnswers((prev) => {
      const cur = Array.isArray(prev[qId]) ? (prev[qId] as string[]) : [];
      if (cur.includes(optKey)) {
        return { ...prev, [qId]: cur.filter((x) => x !== optKey) };
      }
      if (cur.length >= maxCount) {
        return { ...prev, [qId]: [...cur.slice(1), optKey] };
      }
      return { ...prev, [qId]: [...cur, optKey] };
    });
  };

  const submitTest = async () => {
    if (!attemptId) return;
    audioRef.current?.stop();
    setSubmitting(true);
    try {
      const res = await apiFetch<ReviewResult>(`/api/tests/attempts/${attemptId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers, marked, timeSpentSec: elapsedSec }),
      });
      setReview(res);
      showToast(`Listening Test graded: Band ${res.bandScore.toFixed(1)}`, 'success');
      onCompleted?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const saveVocab = async (v: { word: string; phonetic: string; partOfSpeech: string; definition: string; example: string; synonyms: string[] }) => {
    try {
      const res = await apiFetch<{ alreadySaved?: boolean }>('/api/vocab/items', {
        method: 'POST',
        body: JSON.stringify({ ...v, topic: 'Listening', source: 'listening' }),
      });
      showToast(res.alreadySaved ? `"${v.word}" already saved.` : `Saved "${v.word}" to Vocabulary!`, 'success');
    } catch {
      showToast('Failed to save word', 'error');
    }
  };

  const addMistake = async (q: ReviewResult['analysis']['questionReviews'][number]) => {
    try {
      await apiFetch('/api/analytics/mistakes', {
        method: 'POST',
        body: JSON.stringify({
          sourceType: 'listening',
          testAttemptId: review?.attemptId,
          questionRef: `Listening Sec ${q.sectionNumber} · Q${q.number}`,
          promptOrQuestion: q.prompt,
          userAnswer: q.userAnswer || '(blank)',
          correctAnswer: q.correctAnswers.join(' / '),
          explanation: `${q.explanation} Distractor note: ${q.distractorExplanation}`,
          category: q.typeLabel,
        }),
      });
      showToast(`Added Q${q.number} to your Mistake Notebook`, 'success');
    } catch {
      showToast('Could not add to Mistake Notebook', 'error');
    }
  };

  const allQuestions = useMemo(
    () => (activeTest ? activeTest.sections.flatMap((s) => s.questions) : []),
    [activeTest]
  );

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Test Picker Screen
  if (!activeTest) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">IELTS Listening Practice</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Multi-accent 4-section audio simulations with map labelling, distractor diagnostics, and synced transcripts.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {tests.map((test) => (
            <div
              key={test.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                    <Headphones className="w-3.5 h-3.5" />
                    {test.sections.length} Sections · 40 Questions
                  </span>
                  <span className="text-xs font-mono-score text-slate-500">{test.durationMinutes} min</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{test.title}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{test.description}</p>
                <div className="mt-4 space-y-1.5">
                  {test.sections.map((s) => (
                    <div key={s.sectionNumber} className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
                      <span>{s.title}</span>
                      <span className="text-[11px] text-slate-400">{s.accents.join(' · ')}</span>
                    </div>
                  ))}
                </div>
              </div>
              <button
                onClick={() => startTest(test)}
                className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[#0B162C] hover:bg-[#132347] dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Launch Listening Simulation
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Review Screen after submission
  if (review) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setActiveTest(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Listening Tests
          </button>
          <button
            onClick={() =>
              exportTestResultPdf({
                title: activeTest.title,
                candidateName: user.name,
                section: 'listening',
                rawScore: review.scoreRaw,
                totalQuestions: review.totalQuestions,
                bandScore: review.bandScore,
                timeSpentSec: elapsedSec,
                weaknesses: review.analysis.weaknesses,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download PDF Report
          </button>
        </div>

        {/* Summary Score Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#0B162C] to-[#1E1B4B] text-white p-6 grid sm:grid-cols-4 gap-4">
          <div>
            <div className="text-xs text-blue-200">Listening Band Score</div>
            <div className="text-4xl font-bold font-mono-score mt-1">{review.bandScore.toFixed(1)}</div>
          </div>
          <div>
            <div className="text-xs text-blue-200">Correct Answers</div>
            <div className="text-3xl font-bold font-mono-score mt-1">
              {review.scoreRaw} / {review.totalQuestions}
            </div>
          </div>
          <div>
            <div className="text-xs text-blue-200">Time Spent</div>
            <div className="text-3xl font-bold font-mono-score mt-1">{fmtTime(elapsedSec)}</div>
          </div>
          <div>
            <div className="text-xs text-blue-200">Detected Weaknesses</div>
            <div className="text-xs text-slate-200 mt-1.5 space-y-1">
              {review.analysis.weaknesses.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          </div>
        </div>

        {review.analysis.aiStrategy && (
          <div className="rounded-2xl border border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/30 p-5">
            <h3 className="text-sm font-bold text-violet-900 dark:text-violet-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              AI Personalized Listening Strategy
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-2">{review.analysis.aiStrategy.summary}</p>
            <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
              {review.analysis.aiStrategy.focusPlan.map((step, i) => (
                <li key={i}>• {step}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Question-Type Performance */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Question-Type Performance</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(review.analysis.questionTypeStats).map(([qType, stat]) => {
              const pct = stat.total ? Math.round((stat.correct / stat.total) * 100) : 0;
              return (
                <div key={qType} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{qType}</span>
                    <span className="font-mono-score">
                      {stat.correct}/{stat.total} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct >= 70 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section Tabs + Replay Audio Transcript + Question Explanations */}
        <div className="flex flex-wrap gap-2">
          {activeTest.sections.map((s, idx) => (
            <button
              key={s.sectionNumber}
              onClick={() => setActiveSectionIdx(idx)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                activeSectionIdx === idx
                  ? 'bg-[#0B162C] dark:bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Section {s.sectionNumber}
            </button>
          ))}
        </div>

        {currentSection && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Replayable Transcript */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Synced Audio Transcript (Click any line to replay)
                </h3>
                <button
                  onClick={() => (isPlaying ? audioRef.current?.pause() : audioRef.current?.playFrom(currentLineIdx))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play Section'}
                </button>
              </div>
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {currentSection.transcript.map((line, i) => {
                  const active = activeLineId === line.id;
                  return (
                    <button
                      key={line.id}
                      onClick={() => audioRef.current?.playFrom(i)}
                      className={`w-full text-left p-3 rounded-xl border text-xs transition-all cursor-pointer ${
                        active
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-900 dark:text-white">{line.speaker}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                          {line.accentLabel} · Replay
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{line.text}</p>
                    </button>
                  );
                })}
              </div>

              {/* Section Key Vocabulary */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Save Section Vocabulary
                </h4>
                <div className="space-y-2">
                  {currentSection.keyVocabulary.map((v) => (
                    <div key={v.word} className="flex items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-950/50 p-2.5 rounded-lg">
                      <div>
                        <span className="font-bold">{v.word}</span>{' '}
                        <span className="text-slate-400">{v.phonetic}</span>
                        <div className="text-[11px] text-slate-500">{v.definition}</div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button onClick={() => speakSingleWord(v.word)} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer">
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => saveVocab(v)} className="p-1.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 cursor-pointer" title="Save to Vocabulary">
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Detailed Question-by-Question AI Explanations */}
            <div className="lg:col-span-7 space-y-4">
              {review.analysis.questionReviews
                .filter((q) => q.sectionNumber === currentSection.sectionNumber)
                .map((q) => (
                  <div
                    key={q.id}
                    className={`rounded-2xl border p-5 bg-white dark:bg-slate-900 ${
                      q.isCorrect
                        ? 'border-emerald-200 dark:border-emerald-900/50'
                        : 'border-rose-200 dark:border-rose-900/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {q.isCorrect ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                        )}
                        <span className="font-bold text-sm">Question {q.number}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {q.typeLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            const idx = currentSection.transcript.findIndex((t) => t.id === q.transcriptLineId);
                            if (idx >= 0) audioRef.current?.playFrom(idx);
                          }}
                          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Play Evidence
                        </button>
                        {!q.isCorrect && (
                          <button
                            onClick={() => addMistake(q)}
                            className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <BookX className="w-3.5 h-3.5" />
                            Save Mistake
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-sm font-medium text-slate-900 dark:text-white mt-2">{q.prompt}</p>

                    <div className="mt-3 grid sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60">
                        <span className="text-slate-400">Your Answer: </span>
                        <strong className={q.isCorrect ? 'text-emerald-600' : 'text-rose-600'}>
                          {q.userAnswer || '(unanswered)'}
                        </strong>
                      </div>
                      <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30">
                        <span className="text-slate-500 dark:text-slate-400">Accepted Answer: </span>
                        <strong className="text-emerald-700 dark:text-emerald-300">{q.correctAnswers.join(' / ')}</strong>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                      <p>
                        <strong className="text-slate-900 dark:text-white">Transcript Evidence:</strong> “{q.evidenceQuote}”
                      </p>
                      <p>
                        <strong className="text-slate-900 dark:text-white">Explanation:</strong> {q.explanation}
                      </p>
                      <p>
                        <strong className="text-amber-700 dark:text-amber-400">Distractor Trap:</strong> {q.distractorExplanation}
                      </p>
                      {q.paraphrases.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {q.paraphrases.map((p, i) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300">
                              Audio: “{p.audioPhrase}” → Question: “{p.questionPhrase}”
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-slate-500">
                        <strong>Common Mistake:</strong> {q.commonMistake}
                      </p>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Active Exam Simulation Screen
  return (
    <div className="space-y-5">
      {/* Top Exam Bar */}
      <div className="rounded-2xl bg-[#0B162C] text-white p-4 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div>
          <div className="text-xs text-blue-300 font-semibold uppercase tracking-wider">IELTS Listening Exam Mode</div>
          <h1 className="text-base sm:text-lg font-bold">{activeTest.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 font-mono-score text-sm font-bold">
            <Clock className="w-4 h-4 text-blue-300" />
            {fmtTime(secondsLeft)}
          </div>
          <button
            onClick={submitTest}
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-500 to-violet-600 hover:from-blue-600 hover:to-violet-700 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Grading...' : 'Submit Listening Test'}
          </button>
        </div>
      </div>

      {/* Section Tabs + Multi-Accent Audio Player */}
      {currentSection && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {activeTest.sections.map((s, idx) => (
                <button
                  key={s.sectionNumber}
                  onClick={() => setActiveSectionIdx(idx)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    activeSectionIdx === idx
                      ? 'bg-[#0B162C] dark:bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Section {s.sectionNumber}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-500">Accents: {currentSection.accents.join(' · ')}</div>
          </div>

          {/* Audio Player Controls */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => (isPlaying ? audioRef.current?.pause() : audioRef.current?.playFrom(currentLineIdx))}
                className="w-11 h-11 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-sm cursor-pointer shrink-0"
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
              <button
                onClick={() => audioRef.current?.playFrom(0)}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                title="Restart section audio"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{currentSection.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {isPlaying
                    ? `Playing segment ${currentLineIdx + 1} of ${currentSection.transcript.length} (${currentSection.transcript[currentLineIdx]?.speaker})`
                    : `Ready · ${currentSection.transcript.length} dialogue turns`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Speed:</span>
              {[0.85, 1.0, 1.15].map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setPlaybackRate(r);
                    audioRef.current?.setRate(r);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono-score cursor-pointer ${
                    playbackRate === r
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {r}x
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 px-3.5 py-2 rounded-lg">
            {currentSection.context} — <strong>{currentSection.instructions}</strong>
          </div>

          {currentSection.mapConfig && (
            <ListeningMapSvg
              config={currentSection.mapConfig}
              selectedAnswers={Object.fromEntries(
                currentSection.questions
                  .filter((q) => q.type === 'map_labelling')
                  .map((q) => [q.id, String(answers[q.id] || '')])
              )}
            />
          )}

          {/* Questions List */}
          <div className="space-y-4">
            {currentSection.questions.map((q) => {
              const isMarked = marked.includes(q.id);
              const val = answers[q.id];
              return (
                <div
                  key={q.id}
                  id={`lq-${q.id}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-[#0B162C] dark:bg-blue-600 text-white text-xs font-bold font-mono-score flex items-center justify-center">
                        {q.number}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {q.typeLabel}
                      </span>
                      {q.wordLimit && (
                        <span className="text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                          {q.wordLimit}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => toggleMark(q.id)}
                      className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg cursor-pointer ${
                        isMarked
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                          : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      {isMarked ? 'Marked' : 'Review'}
                    </button>
                  </div>

                  <p className="text-sm font-medium text-slate-900 dark:text-white">{q.prompt}</p>

                  {q.type === 'multiple_answer' && q.options ? (
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => {
                        const arr = Array.isArray(val) ? val : [];
                        const checked = arr.includes(opt.key);
                        return (
                          <button
                            key={opt.key}
                            onClick={() => toggleMultiOption(q.id, opt.key, q.multiSelectCount || 2)}
                            className={`text-left px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                              checked
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 font-semibold'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <span className="font-mono-score font-bold mr-2">{opt.key}.</span>
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : q.options ? (
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => {
                        const chosen = val === opt.key;
                        return (
                          <button
                            key={opt.key}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))}
                            className={`text-left px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                              chosen
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 font-semibold'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <span className="font-mono-score font-bold mr-2">{opt.key}.</span>
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Type your answer..."
                      className="w-full sm:max-w-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Question Navigator Footer */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="text-xs font-semibold text-slate-500 mb-2">Question Navigator (Auto-saved)</div>
        <div className="flex flex-wrap gap-1.5">
          {allQuestions.map((q) => {
            const answered = Boolean(answers[q.id] && (Array.isArray(answers[q.id]) ? (answers[q.id] as string[]).length > 0 : String(answers[q.id]).trim()));
            const isMarked = marked.includes(q.id);
            return (
              <button
                key={q.id}
                onClick={() => {
                  const secIdx = activeTest.sections.findIndex((s) => s.questions.some((sq) => sq.id === q.id));
                  if (secIdx >= 0) setActiveSectionIdx(secIdx);
                }}
                className={`w-7 h-7 rounded-lg text-[11px] font-mono-score font-bold border cursor-pointer ${
                  isMarked
                    ? 'bg-amber-100 border-amber-400 text-amber-800'
                    : answered
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                {q.number}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
