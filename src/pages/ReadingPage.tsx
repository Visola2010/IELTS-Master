import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Flag,
  Highlighter,
  BookmarkPlus,
  CheckCircle2,
  XCircle,
  BookX,
  ArrowLeft,
  Download,
  Sparkles,
  Volume2,
  Eye,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ReadingMycorrhizalDiagram } from '../components/DiagramRenderer';
import { exportTestResultPdf } from '../lib/pdfExport';
import { speakSingleWord } from '../lib/speechEngine';
import { useToast } from '../components/Toast';
import type { UserProfile } from '../types/ielts';

interface ReadingTestData {
  id: string;
  title: string;
  examType: 'academic' | 'general';
  difficulty: string;
  durationMinutes: number;
  description: string;
  passages: Array<{
    passageNumber: 1 | 2 | 3;
    title: string;
    subtitle: string;
    wordCount: number;
    paragraphs: Array<{ label: string; text: string }>;
    diagramConfig?: { title: string; caption: string };
    questions: Array<{
      id: string;
      number: number;
      type: string;
      typeLabel: string;
      prompt: string;
      wordLimit?: string;
      options?: Array<{ key: string; label: string }>;
      acceptedAnswers: string[];
      evidenceParagraph: string;
      evidenceSentence: string;
      whyCorrect: string;
      whyOthersIncorrect: string;
      paraphrases: Array<{ passagePhrase: string; questionPhrase: string }>;
    }>;
    difficultVocabulary: Array<{
      word: string;
      phonetic: string;
      partOfSpeech: string;
      definition: string;
      example: string;
      synonyms: string[];
    }>;
  }>;
}

interface ReadingReviewResult {
  attemptId: number;
  scoreRaw: number;
  totalQuestions: number;
  bandScore: number;
  analysis: {
    questionTypeStats: Record<string, { correct: number; total: number }>;
    weaknesses: string[];
    readingSpeedWpm?: number;
    timePerQuestionSec: number;
    questionReviews: Array<{
      id: string;
      number: number;
      passageNumber: number;
      typeLabel: string;
      prompt: string;
      userAnswer: string;
      correctAnswers: string[];
      isCorrect: boolean;
      evidenceParagraph: string;
      evidenceSentence: string;
      whyCorrect: string;
      whyOthersIncorrect: string;
      paraphrases: Array<{ passagePhrase: string; questionPhrase: string }>;
    }>;
    aiStrategy?: { summary: string; focusPlan: string[] } | null;
  };
}

export function ReadingPage({
  user,
  initialTestId,
  onCompleted,
}: {
  user: UserProfile;
  initialTestId?: string;
  onCompleted?: () => void;
}) {
  const { showToast } = useToast();
  const [tests, setTests] = useState<ReadingTestData[]>([]);
  const [activeTest, setActiveTest] = useState<ReadingTestData | null>(null);
  const [passageIdx, setPassageIdx] = useState(0);
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<string[]>([]);
  const [highlights, setHighlights] = useState<Record<string, string[]>>({});
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [vocabModalWord, setVocabModalWord] = useState('');
  const [vocabDef, setVocabDef] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60 * 60);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [review, setReview] = useState<ReadingReviewResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [focusedEvidence, setFocusedEvidence] = useState<{ paragraph: string; sentence: string } | null>(null);

  useEffect(() => {
    apiFetch<{ tests: ReadingTestData[] }>('/api/tests/reading')
      .then((d) => {
        setTests(d.tests);
        if (initialTestId) {
          const found = d.tests.find((t) => t.id === initialTestId);
          if (found) startTest(found);
        }
      })
      .catch(() => showToast('Failed to load Reading tests', 'error'));
  }, []);

  useEffect(() => {
    if (!activeTest || review) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
      setElapsedSec((e) => e + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTest, review]);

  useEffect(() => {
    if (!activeTest || !attemptId || review) return;
    const id = window.setInterval(() => {
      apiFetch('/api/tests/attempts', {
        method: 'POST',
        body: JSON.stringify({ attemptId, answers, marked, highlights, timeSpentSec: elapsedSec }),
      }).catch(() => {});
    }, 6000);
    return () => window.clearInterval(id);
  }, [activeTest, attemptId, answers, marked, highlights, elapsedSec, review]);

  const startTest = async (test: ReadingTestData) => {
    setActiveTest(test);
    setPassageIdx(0);
    setAnswers({});
    setMarked([]);
    setHighlights({});
    setSecondsLeft(test.durationMinutes * 60);
    setElapsedSec(0);
    setReview(null);
    setFocusedEvidence(null);
    try {
      const res = await apiFetch<{ attemptId: number }>('/api/tests/attempts', {
        method: 'POST',
        body: JSON.stringify({
          testId: test.id,
          testTitle: test.title,
          mode: 'section',
          examType: test.examType,
          section: 'reading',
        }),
      });
      setAttemptId(res.attemptId);
    } catch {
      showToast('Failed to start Reading test session', 'error');
    }
  };

  const currentPassage = activeTest?.passages[passageIdx] ?? null;
  const allQuestions = useMemo(() => (activeTest ? activeTest.passages.flatMap((p) => p.questions) : []), [activeTest]);

  const handlePassageMouseUp = () => {
    const sel = window.getSelection()?.toString().trim() || '';
    if (sel.length >= 2 && sel.length <= 240) {
      setSelectedSnippet(sel);
    }
  };

  const highlightSelection = () => {
    if (!currentPassage || !selectedSnippet) return;
    const key = `p${currentPassage.passageNumber}`;
    setHighlights((prev) => {
      const existing = prev[key] || [];
      if (existing.includes(selectedSnippet)) return prev;
      return { ...prev, [key]: [...existing, selectedSnippet] };
    });
    setSelectedSnippet('');
    window.getSelection()?.removeAllRanges();
    showToast('Passage text highlighted', 'info');
  };

  const openSaveWord = () => {
    if (!selectedSnippet) return;
    setVocabModalWord(selectedSnippet.split(/\s+/).slice(0, 3).join(' '));
    setVocabDef('');
  };

  const saveSelectedVocab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vocabModalWord.trim() || !vocabDef.trim()) return;
    try {
      await apiFetch('/api/vocab/items', {
        method: 'POST',
        body: JSON.stringify({
          word: vocabModalWord.trim(),
          definition: vocabDef.trim(),
          topic: currentPassage?.title || 'Reading',
          source: 'reading',
        }),
      });
      showToast(`Saved "${vocabModalWord}" to Vocabulary Builder!`, 'success');
      setVocabModalWord('');
      setVocabDef('');
      setSelectedSnippet('');
    } catch {
      showToast('Failed to save vocabulary word', 'error');
    }
  };

  const saveCuratedVocab = async (v: { word: string; phonetic: string; partOfSpeech: string; definition: string; example: string; synonyms: string[] }) => {
    try {
      const res = await apiFetch<{ alreadySaved?: boolean }>('/api/vocab/items', {
        method: 'POST',
        body: JSON.stringify({ ...v, topic: 'Reading', source: 'reading' }),
      });
      showToast(res.alreadySaved ? `"${v.word}" already saved.` : `Saved "${v.word}" to Vocabulary!`, 'success');
    } catch {
      showToast('Failed to save word', 'error');
    }
  };

  const renderHighlightedParagraph = (label: string, text: string) => {
    const list = currentPassage ? highlights[`p${currentPassage.passageNumber}`] || [] : [];
    const evidenceMatch =
      focusedEvidence && focusedEvidence.paragraph === label ? focusedEvidence.sentence : null;

    if (evidenceMatch && text.includes(evidenceMatch)) {
      const parts = text.split(evidenceMatch);
      return (
        <>
          {parts[0]}
          <mark className="bg-emerald-200/90 dark:bg-emerald-700/60 text-slate-900 dark:text-white px-1 rounded">
            {evidenceMatch}
          </mark>
          {parts.slice(1).join(evidenceMatch)}
        </>
      );
    }

    if (list.length === 0) return text;

    let rendered: React.ReactNode[] = [text];
    for (const term of list) {
      rendered = rendered.flatMap((chunk, idx) => {
        if (typeof chunk !== 'string') return [chunk];
        if (!chunk.includes(term)) return [chunk];
        const parts = chunk.split(term);
        const out: React.ReactNode[] = [];
        parts.forEach((part, pIdx) => {
          out.push(part);
          if (pIdx < parts.length - 1) {
            out.push(
              <mark key={`${term}-${idx}-${pIdx}`} className="bg-amber-200/80 dark:bg-amber-600/50 text-slate-900 dark:text-white px-0.5 rounded">
                {term}
              </mark>
            );
          }
        });
        return out;
      });
    }
    return rendered;
  };

  const submitTest = async () => {
    if (!attemptId) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<ReadingReviewResult>(`/api/tests/attempts/${attemptId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers, marked, highlights, timeSpentSec: elapsedSec }),
      });
      setReview(res);
      showToast(`Reading Test graded: Band ${res.bandScore.toFixed(1)}`, 'success');
      onCompleted?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit Reading test', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const addMistake = async (q: ReadingReviewResult['analysis']['questionReviews'][number]) => {
    try {
      await apiFetch('/api/analytics/mistakes', {
        method: 'POST',
        body: JSON.stringify({
          sourceType: 'reading',
          testAttemptId: review?.attemptId,
          questionRef: `Passage ${q.passageNumber} · Q${q.number}`,
          promptOrQuestion: q.prompt,
          userAnswer: q.userAnswer || '(blank)',
          correctAnswer: q.correctAnswers.join(' / '),
          explanation: `${q.whyCorrect} Evidence (Para ${q.evidenceParagraph}): "${q.evidenceSentence}"`,
          category: q.typeLabel,
        }),
      });
      showToast(`Added Q${q.number} to Mistake Notebook`, 'success');
    } catch {
      showToast('Failed to save mistake', 'error');
    }
  };

  const fmtTime = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  if (!activeTest) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">IELTS Reading Practice</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Split-pane computer-delivered IELTS Reading interface with passage highlighting, vocabulary capture, and paragraph-level AI evidence mapping.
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
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                    <BookOpen className="w-3.5 h-3.5" />
                    {test.examType.toUpperCase()} · {test.passages.length} Passages
                  </span>
                  <span className="text-xs font-mono-score text-slate-500">{test.durationMinutes} min</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{test.title}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{test.description}</p>
                <div className="mt-4 space-y-1.5">
                  {test.passages.map((p) => (
                    <div key={p.passageNumber} className="text-xs text-slate-600 dark:text-slate-300 flex justify-between">
                      <span className="truncate pr-2">
                        P{p.passageNumber}: {p.title}
                      </span>
                      <span className="text-slate-400 shrink-0">{p.questions.length} Qs</span>
                    </div>
                  ))}
                </div>
              </div>
              <button
                onClick={() => startTest(test)}
                className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[#0B162C] hover:bg-[#132347] dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Start 60-Minute Reading Test
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="rounded-2xl bg-[#0B162C] text-white p-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTest(null)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
            title="Exit test"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-blue-300 font-semibold">
              {activeTest.examType.toUpperCase()} READING {review ? '· DETAILED ANALYSIS' : '· EXAM SIMULATOR'}
            </div>
            <h1 className="text-sm sm:text-base font-bold">{activeTest.title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {!review ? (
            <>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 font-mono-score text-sm font-bold">
                <Clock className="w-4 h-4 text-blue-300" />
                {fmtTime(secondsLeft)}
              </div>
              <button
                onClick={submitTest}
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-500 to-violet-600 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Grading...' : 'Submit Reading Test'}
              </button>
            </>
          ) : (
            <button
              onClick={() =>
                exportTestResultPdf({
                  title: activeTest.title,
                  candidateName: user.name,
                  section: 'reading',
                  rawScore: review.scoreRaw,
                  totalQuestions: review.totalQuestions,
                  bandScore: review.bandScore,
                  timeSpentSec: elapsedSec,
                  weaknesses: review.analysis.weaknesses,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export PDF
            </button>
          )}
        </div>
      </div>

      {/* Review Score Overview */}
      {review && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-r from-[#0B162C] to-[#1E1B4B] text-white p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-xs text-blue-200">Reading Band</div>
              <div className="text-3xl font-bold font-mono-score">{review.bandScore.toFixed(1)}</div>
            </div>
            <div>
              <div className="text-xs text-blue-200">Accuracy</div>
              <div className="text-3xl font-bold font-mono-score">
                {review.scoreRaw}/{review.totalQuestions}
              </div>
            </div>
            <div>
              <div className="text-xs text-blue-200">Reading Speed</div>
              <div className="text-3xl font-bold font-mono-score">{review.analysis.readingSpeedWpm || '—'} WPM</div>
            </div>
            <div>
              <div className="text-xs text-blue-200">Avg Pace</div>
              <div className="text-3xl font-bold font-mono-score">{review.analysis.timePerQuestionSec}s / Q</div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Accuracy by Question Type</div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {Object.entries(review.analysis.questionTypeStats).map(([qType, st]) => {
                const pct = st.total ? Math.round((st.correct / st.total) * 100) : 0;
                return (
                  <div key={qType} className="rounded-xl border border-slate-100 dark:border-slate-800 p-2.5 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span className="truncate pr-1">{qType}</span>
                      <span className="font-mono-score">
                        {st.correct}/{st.total}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${pct >= 70 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {review.analysis.aiStrategy && (
            <div className="rounded-2xl border border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/30 p-4 text-xs">
              <div className="font-bold text-violet-900 dark:text-violet-200 flex items-center gap-1.5 mb-1">
                <Sparkles className="w-4 h-4" />
                AI Personalized Reading Improvement Strategy
              </div>
              <p className="text-slate-700 dark:text-slate-300">{review.analysis.aiStrategy.summary}</p>
            </div>
          )}
        </div>
      )}

      {/* Passage Tabs & Highlighting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {activeTest.passages.map((p, idx) => (
            <button
              key={p.passageNumber}
              onClick={() => setPassageIdx(idx)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                passageIdx === idx
                  ? 'bg-[#0B162C] dark:bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Passage {p.passageNumber}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedSnippet && (
            <>
              <button
                onClick={highlightSelection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-xs font-semibold cursor-pointer"
              >
                <Highlighter className="w-3.5 h-3.5" />
                Highlight Selection
              </button>
              <button
                onClick={openSaveWord}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-100 dark:bg-violet-900/60 text-violet-900 dark:text-violet-200 text-xs font-semibold cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Save “{selectedSnippet.slice(0, 18)}”
              </button>
            </>
          )}
          {currentPassage && (highlights[`p${currentPassage.passageNumber}`]?.length || 0) > 0 && (
            <button
              onClick={() =>
                setHighlights((prev) => ({ ...prev, [`p${currentPassage.passageNumber}`]: [] }))
              }
              className="text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              Clear Highlights
            </button>
          )}
        </div>
      </div>

      {/* Inline Save Vocabulary Form */}
      {vocabModalWord && (
        <form
          onSubmit={saveSelectedVocab}
          className="rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/30 p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <input
            type="text"
            value={vocabModalWord}
            onChange={(e) => setVocabModalWord(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold sm:w-44"
            placeholder="Word / phrase"
          />
          <input
            type="text"
            required
            value={vocabDef}
            onChange={(e) => setVocabDef(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            placeholder="Enter quick meaning or context note to save to Vocabulary Builder..."
          />
          <div className="flex gap-2">
            <button type="submit" className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold cursor-pointer">
              Save
            </button>
            <button
              type="button"
              onClick={() => setVocabModalWord('')}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Split-Pane IELTS Reading Interface */}
      {currentPassage && (
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Left Passage Pane */}
          <div
            onMouseUp={handlePassageMouseUp}
            className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:max-h-[72vh] lg:overflow-y-auto shadow-xs"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Passage {currentPassage.passageNumber} · {currentPassage.wordCount} words
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1 font-serif-academic">
              {currentPassage.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 italic mt-1 mb-4">{currentPassage.subtitle}</p>
            <div className="text-[11px] text-slate-400 mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
              Tip: Select any text in the passage to highlight it or save unfamiliar words to your Vocabulary Builder.
            </div>

            <div className="space-y-4 font-serif-academic text-[15.5px] leading-relaxed text-slate-800 dark:text-slate-200">
              {currentPassage.paragraphs.map((para) => (
                <div key={para.label} id={`para-${para.label}`} className="flex gap-3">
                  <span className="font-sans text-xs font-bold w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-1">
                    {para.label}
                  </span>
                  <p>{renderHighlightedParagraph(para.label, para.text)}</p>
                </div>
              ))}
            </div>

            {currentPassage.diagramConfig && (
              <ReadingMycorrhizalDiagram
                title={currentPassage.diagramConfig.title}
                caption={currentPassage.diagramConfig.caption}
              />
            )}

            {review && currentPassage.difficultVocabulary.length > 0 && (
              <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 font-sans">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Difficult Vocabulary from Passage {currentPassage.passageNumber}
                </h4>
                <div className="space-y-2">
                  {currentPassage.difficultVocabulary.map((v) => (
                    <div key={v.word} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 flex items-start justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">{v.word}</span>{' '}
                        <span className="font-mono-score text-slate-400">{v.phonetic}</span>
                        <div className="text-slate-600 dark:text-slate-300 mt-0.5">{v.definition}</div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button onClick={() => speakSingleWord(v.word)} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer">
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => saveCuratedVocab(v)} className="p-1.5 rounded bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 cursor-pointer">
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Questions / Analysis Pane */}
          <div className="lg:col-span-6 space-y-4 lg:max-h-[72vh] lg:overflow-y-auto pr-1">
            {!review
              ? currentPassage.questions.map((q) => {
                  const val = answers[q.id] || '';
                  const isMarked = marked.includes(q.id);
                  return (
                    <div key={q.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 shadow-xs">
                      <div className="flex items-center justify-between">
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
                          onClick={() =>
                            setMarked((prev) => (prev.includes(q.id) ? prev.filter((x) => x !== q.id) : [...prev, q.id]))
                          }
                          className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-lg cursor-pointer ${
                            isMarked ? 'bg-amber-100 text-amber-800 font-semibold' : 'text-slate-400 hover:text-slate-600'
                          }`}
                        >
                          <Flag className="w-3.5 h-3.5" />
                          {isMarked ? 'Marked' : 'Mark'}
                        </button>
                      </div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{q.prompt}</p>
                      {q.options ? (
                        <div className="grid sm:grid-cols-2 gap-2">
                          {q.options.map((opt) => (
                            <button
                              key={opt.key}
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))}
                              className={`text-left px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                                val === opt.key
                                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 font-semibold'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {opt.label !== opt.key ? (
                                <>
                                  <span className="font-mono-score font-bold mr-1.5">{opt.key}.</span>
                                  {opt.label}
                                </>
                              ) : (
                                opt.label
                              )}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="Type exact word(s) from passage..."
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                        />
                      )}
                    </div>
                  );
                })
              : review.analysis.questionReviews
                  .filter((q) => q.passageNumber === currentPassage.passageNumber)
                  .map((q) => (
                    <div
                      key={q.id}
                      className={`rounded-2xl border p-4 bg-white dark:bg-slate-900 space-y-2.5 ${
                        q.isCorrect ? 'border-emerald-200 dark:border-emerald-900/50' : 'border-rose-200 dark:border-rose-900/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {q.isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-600" />
                          )}
                          <span className="font-bold text-sm">Question {q.number}</span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.typeLabel}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setFocusedEvidence({ paragraph: q.evidenceParagraph, sentence: q.evidenceSentence });
                              document.getElementById(`para-${q.evidenceParagraph}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Show Para {q.evidenceParagraph}
                          </button>
                          {!q.isCorrect && (
                            <button
                              onClick={() => addMistake(q)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline cursor-pointer"
                            >
                              <BookX className="w-3.5 h-3.5" />
                              Save Mistake
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm font-medium">{q.prompt}</p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950">
                          Your Answer: <strong className={q.isCorrect ? 'text-emerald-600' : 'text-rose-600'}>{q.userAnswer || '(blank)'}</strong>
                        </div>
                        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                          Correct: <strong className="text-emerald-700 dark:text-emerald-300">{q.correctAnswers.join(' / ')}</strong>
                        </div>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                        <p>
                          <strong>Evidence (Paragraph {q.evidenceParagraph}):</strong> “{q.evidenceSentence}”
                        </p>
                        <p>
                          <strong>Why Correct:</strong> {q.whyCorrect}
                        </p>
                        <p>
                          <strong>Why Others Incorrect:</strong> {q.whyOthersIncorrect}
                        </p>
                        {q.paraphrases.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {q.paraphrases.map((p, i) => (
                              <span key={i} className="px-2 py-0.5 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300">
                                Passage: “{p.passagePhrase}” → Question: “{p.questionPhrase}”
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
          </div>
        </div>
      )}

      {/* Bottom Question Navigator */}
      {!review && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {allQuestions.map((q) => {
              const answered = Boolean(answers[q.id]?.trim());
              const isMarked = marked.includes(q.id);
              return (
                <button
                  key={q.id}
                  onClick={() => {
                    const pIdx = activeTest.passages.findIndex((p) => p.questions.some((pq) => pq.id === q.id));
                    if (pIdx >= 0) setPassageIdx(pIdx);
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
          <span className="text-xs text-slate-500">
            Answered: {Object.values(answers).filter((v) => v.trim()).length} / {allQuestions.length} · Auto-saved
          </span>
        </div>
      )}
    </div>
  );
}
