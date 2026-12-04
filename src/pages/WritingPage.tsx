import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PenTool,
  Save,
  Sparkles,
  Upload,
  GitCompare,
  MessageSquare,
  Lightbulb,
  BookOpenCheck,
  Send,
  Plus,
  Clock,
} from 'lucide-react';
import { apiFetch, ApiError, getAuthToken } from '../lib/api';
import { WritingTask1ChartSvg } from '../components/DiagramRenderer';
import { AiConfigBanner } from '../components/AiConfigBanner';
import { useToast } from '../components/Toast';
import type { AiConfigStatus, NavSectionId } from '../types/ielts';

interface WritingPrompt {
  id: string;
  taskType: 'academic_t1' | 'gt_t1' | 't2';
  taskLabel: string;
  title: string;
  topic: string;
  difficulty: string;
  minWords: number;
  recommendedMinutes: number;
  promptText: string;
  chartData?: {
    kind: string;
    title: string;
    unit: string;
    labels: string[];
    series: Array<{ name: string; values: number[]; color: string }>;
  };
  planningOutline: {
    paragraph1: string;
    paragraph2: string;
    paragraph3: string;
    paragraph4?: string;
    keyLexis: string[];
  };
  sampleBand8Answer: string;
}

interface WritingSubmission {
  id: number;
  task_type: string;
  prompt_id: string;
  prompt_title: string;
  prompt_text: string;
  essay_text: string;
  word_count: number;
  version: number;
  parent_id: number | null;
  status: string;
  band_overall: number | null;
  evaluation: {
    overallBand?: number;
    criteria?: {
      taskResponse?: { score: number; feedback: string };
      coherenceCohesion?: { score: number; feedback: string };
      lexicalResource?: { score: number; feedback: string };
      grammaticalRange?: { score: number; feedback: string };
    };
    examinerSummary?: string;
    taskResponseAnalysis?: string;
    ideasToDevelop?: string[];
    paragraphStructure?: Array<{ paragraph: string; role: string; assessment: string }>;
    grammarCorrections?: Array<{ original: string; corrected: string; explanation: string }>;
    vocabularyImprovements?: Array<{ basic: string; upgraded: string; contextNote: string }>;
    sentenceUpgrades?: Array<{ weak: string; improved: string; reason: string }>;
    repetitionNotes?: string[];
    band6To7Suggestions?: string[];
    band7To8Suggestions?: string[];
  };
  coachMessages: Array<{ role: string; text: string }>;
  localMetrics: {
    wordCount: number;
    paragraphCount: number;
    sentenceCount: number;
    avgWordsPerSentence: number;
    repeatedWords: Array<{ word: string; count: number }>;
  };
  updated_at: string;
}

export function WritingPage({
  aiStatus,
  onNavigate,
  onUpdated,
}: {
  aiStatus: AiConfigStatus | null;
  onNavigate: (page: NavSectionId) => void;
  onUpdated?: () => void;
}) {
  const { showToast } = useToast();
  const [prompts, setPrompts] = useState<WritingPrompt[]>([]);
  const [submissions, setSubmissions] = useState<WritingSubmission[]>([]);
  const [selectedPromptId, setSelectedPromptId] = useState<string>('');
  const [activeSubId, setActiveSubId] = useState<number | null>(null);
  const [essayText, setEssayText] = useState('');
  const [rightTab, setRightTab] = useState<'evaluation' | 'coach' | 'plan' | 'sample' | 'compare'>('evaluation');
  const [coachInput, setCoachInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [coaching, setCoaching] = useState(false);
  const [compareId, setCompareId] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = async () => {
    const [pData, sData] = await Promise.all([
      apiFetch<{ prompts: WritingPrompt[] }>('/api/writing/prompts'),
      apiFetch<{ submissions: WritingSubmission[] }>('/api/writing/submissions'),
    ]);
    setPrompts(pData.prompts);
    setSubmissions(sData.submissions);
    if (!selectedPromptId && pData.prompts.length > 0) {
      const initialPrompt = pData.prompts[3] || pData.prompts[0];
      setSelectedPromptId(initialPrompt.id);
      const match = sData.submissions.find((s) => s.prompt_id === initialPrompt.id);
      if (match) {
        setActiveSubId(match.id);
        setEssayText(match.essay_text);
      }
    }
  };

  useEffect(() => {
    loadData().catch(() => showToast('Failed to load Writing Studio', 'error'));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [selectedPromptId]);

  const activePrompt = useMemo(
    () => prompts.find((p) => p.id === selectedPromptId) || prompts[0] || null,
    [prompts, selectedPromptId]
  );

  const activeSubmission = useMemo(
    () => submissions.find((s) => s.id === activeSubId) || null,
    [submissions, activeSubId]
  );

  const localStats = useMemo(() => {
    const words = essayText.trim().split(/\s+/).filter(Boolean);
    const paragraphs = essayText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const freq = new Map<string, number>();
    const stop = new Set(['the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'are', 'will', 'their', 'they']);
    for (const w of words) {
      const c = w.toLowerCase().replace(/[^a-z]/g, '');
      if (c.length >= 4 && !stop.has(c)) freq.set(c, (freq.get(c) || 0) + 1);
    }
    const repeated = [...freq.entries()]
      .filter(([, cnt]) => cnt >= 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    return { wordCount: words.length, paragraphCount: paragraphs.length, repeated };
  }, [essayText]);

  const selectPrompt = (p: WritingPrompt) => {
    setSelectedPromptId(p.id);
    setElapsedSec(0);
    const existing = submissions.find((s) => s.prompt_id === p.id);
    if (existing) {
      setActiveSubId(existing.id);
      setEssayText(existing.essay_text);
    } else {
      setActiveSubId(null);
      setEssayText('');
    }
  };

  const selectSubmission = (s: WritingSubmission) => {
    setActiveSubId(s.id);
    setEssayText(s.essay_text);
    const p = prompts.find((pr) => pr.id === s.prompt_id);
    if (p) setSelectedPromptId(p.id);
  };

  const saveDraft = async (createNewVersion = false): Promise<number | null> => {
    if (!activePrompt) return null;
    setSaving(true);
    try {
      const res = await apiFetch<{ id: number; version?: number }>('/api/writing/submissions', {
        method: 'POST',
        body: JSON.stringify({
          id: activeSubId,
          createNewVersion,
          taskType: activePrompt.taskType,
          promptId: activePrompt.id,
          promptTitle: activePrompt.title,
          promptText: activePrompt.promptText,
          chartData: activePrompt.chartData || {},
          essayText,
        }),
      });
      setActiveSubId(res.id);
      await loadData();
      showToast(createNewVersion ? `Saved as Version ${res.version}` : 'Draft saved to database', 'success');
      return res.id;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save draft', 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleUploadEssay = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activePrompt) return;
    const form = new FormData();
    form.append('file', file);
    form.append('taskType', activePrompt.taskType);
    form.append('promptId', activePrompt.id);
    form.append('promptTitle', activePrompt.title);
    form.append('promptText', activePrompt.promptText);

    try {
      const token = getAuthToken();
      const resp = await fetch('/api/writing/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
        credentials: 'include',
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Upload failed');
      setActiveSubId(data.id);
      setEssayText(data.essayText);
      await loadData();
      showToast(`Uploaded ${file.name} (${data.wordCount} words)`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const evaluateWithAi = async () => {
    let targetId = activeSubId;
    if (!targetId) {
      targetId = await saveDraft(false);
      if (!targetId) return;
    }
    setEvaluating(true);
    setRightTab('evaluation');
    try {
      await apiFetch(`/api/writing/submissions/${targetId}/evaluate`, {
        method: 'POST',
        body: JSON.stringify({ essayText }),
      });
      await loadData();
      onUpdated?.();
      showToast('Official 4-criteria AI Writing evaluation complete!', 'success');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') {
        showToast('Connect your Gemini or OpenAI API key in Settings to run AI evaluation.', 'info');
      } else {
        showToast(err instanceof Error ? err.message : 'AI Evaluation failed', 'error');
      }
    } finally {
      setEvaluating(false);
    }
  };

  const sendCoachMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachInput.trim()) return;
    let targetId = activeSubId;
    if (!targetId) {
      targetId = await saveDraft(false);
      if (!targetId) return;
    }
    setCoaching(true);
    try {
      await apiFetch(`/api/writing/submissions/${targetId}/coach`, {
        method: 'POST',
        body: JSON.stringify({ message: coachInput }),
      });
      setCoachInput('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Coach unavailable', 'error');
    } finally {
      setCoaching(false);
    }
  };

  const evalData = activeSubmission?.evaluation;
  const compareTarget = submissions.find((s) => s.id === compareId) || submissions.find((s) => s.id !== activeSubId) || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">AI Writing Assistant & Examiner</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Official 4-criteria IELTS grading, step-by-step AI Coach, version comparison, and essay planning tools.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept=".txt,.md" onChange={handleUploadEssay} className="hidden" />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Essay (.txt/.md)
          </button>
        </div>
      </div>

      <AiConfigBanner aiStatus={aiStatus} onNavigate={onNavigate} featureName="AI Writing Evaluation & Coach" />

      {/* Prompt Selector Strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {prompts.map((p) => (
          <button
            key={p.id}
            onClick={() => selectPrompt(p)}
            className={`shrink-0 text-left px-4 py-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
              selectedPromptId === p.id
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-100'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="font-bold text-[10px] uppercase tracking-wider text-violet-600 dark:text-violet-400">
              {p.taskLabel}
            </div>
            <div className="font-semibold mt-0.5">{p.title}</div>
          </button>
        ))}
      </div>

      {/* Main Split Workspace */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left: Prompt + Editor + Local Diagnostics */}
        <div className="lg:col-span-6 space-y-4">
          {activePrompt && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-blue-600 dark:text-blue-400">{activePrompt.taskLabel}</span>
                <span className="font-mono-score text-slate-500 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {Math.floor(elapsedSec / 60)}m / {activePrompt.recommendedMinutes}m · Min {activePrompt.minWords} words
                </span>
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                {activePrompt.promptText}
              </p>
              {activePrompt.chartData && <WritingTask1ChartSvg chartData={activePrompt.chartData} />}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3 font-mono-score">
                <span
                  className={`font-bold ${
                    activePrompt && localStats.wordCount >= activePrompt.minWords
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600'
                  }`}
                >
                  {localStats.wordCount} words
                </span>
                <span className="text-slate-400">|</span>
                <span className="text-slate-500">{localStats.paragraphCount} paragraphs</span>
                {activeSubmission && <span className="text-violet-600 font-semibold">v{activeSubmission.version}</span>}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => saveDraft(false)}
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Draft
                </button>
                {activeSubId && (
                  <button
                    onClick={() => saveDraft(true)}
                    disabled={saving}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Version
                  </button>
                )}
              </div>
            </div>

            <textarea
              value={essayText}
              onChange={(e) => setEssayText(e.target.value)}
              rows={14}
              placeholder="Write your IELTS response here... Separate paragraphs with a blank line."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 p-4 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {localStats.repeated.length > 0 && (
              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                <span>Local Repetition Check (3+ uses):</span>
                {localStats.repeated.map(([w, c]) => (
                  <span key={w} className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                    {w} ({c}×)
                  </span>
                ))}
              </div>
            )}

            <button
              onClick={evaluateWithAi}
              disabled={evaluating}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0B162C] to-violet-700 hover:from-[#132347] hover:to-violet-800 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {evaluating ? 'Evaluating with AI IELTS Examiner...' : 'Evaluate with Official 4-Criteria AI Examiner'}
            </button>
          </div>
        </div>

        {/* Right: Evaluation / AI Coach / Planning / Sample / Version Compare */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex flex-wrap gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
            {[
              { id: 'evaluation', label: 'AI Evaluation', icon: PenTool },
              { id: 'coach', label: 'AI Coach', icon: MessageSquare },
              { id: 'plan', label: 'Essay Planner', icon: Lightbulb },
              { id: 'sample', label: 'Band 8.5 Sample', icon: BookOpenCheck },
              { id: 'compare', label: 'Compare Versions', icon: GitCompare },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setRightTab(tab.id as typeof rightTab)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    rightTab === tab.id
                      ? 'bg-[#0B162C] dark:bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto max-h-[680px] space-y-4 pr-1">
            {rightTab === 'evaluation' && (
              <>
                {!evalData || !evalData.criteria ? (
                  <div className="py-12 text-center space-y-2">
                    <Sparkles className="w-8 h-8 text-violet-500 mx-auto" />
                    <div className="text-sm font-bold text-slate-900 dark:text-white">No AI Evaluation Yet for This Draft</div>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Click “Evaluate with Official 4-Criteria AI Examiner” after writing at least 30 words to receive criterion scores, grammar corrections, lexical upgrades, and Band 6→7→8 steps.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-xl bg-gradient-to-r from-[#0B162C] to-[#1E1B4B] text-white p-4 flex items-center justify-between">
                      <div>
                        <div className="text-xs text-blue-200">Estimated Writing Band</div>
                        <div className="text-3xl font-bold font-mono-score">{activeSubmission?.band_overall?.toFixed(1)}</div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>TR/TA: <strong>{evalData.criteria.taskResponse?.score}</strong></div>
                        <div>CC: <strong>{evalData.criteria.coherenceCohesion?.score}</strong></div>
                        <div>LR: <strong>{evalData.criteria.lexicalResource?.score}</strong></div>
                        <div>GRA: <strong>{evalData.criteria.grammaticalRange?.score}</strong></div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
                      <strong className="text-slate-900 dark:text-white block mb-1">Examiner Summary</strong>
                      {evalData.examinerSummary}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                      {[
                        { name: 'Task Achievement / Response', data: evalData.criteria.taskResponse },
                        { name: 'Coherence & Cohesion', data: evalData.criteria.coherenceCohesion },
                        { name: 'Lexical Resource', data: evalData.criteria.lexicalResource },
                        { name: 'Grammatical Range & Accuracy', data: evalData.criteria.grammaticalRange },
                      ].map((c) => (
                        <div key={c.name} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                          <div className="flex justify-between font-bold mb-1">
                            <span>{c.name}</span>
                            <span className="font-mono-score text-blue-600">{c.data?.score}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400">{c.data?.feedback}</p>
                        </div>
                      ))}
                    </div>

                    {evalData.grammarCorrections && evalData.grammarCorrections.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Grammar Corrections</h4>
                        {evalData.grammarCorrections.map((g, i) => (
                          <div key={i} className="p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 text-xs">
                            <div className="line-through text-rose-600">{g.original}</div>
                            <div className="text-emerald-700 dark:text-emerald-300 font-semibold mt-0.5">→ {g.corrected}</div>
                            <div className="text-slate-500 mt-1">{g.explanation}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {evalData.vocabularyImprovements && evalData.vocabularyImprovements.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Vocabulary Upgrades</h4>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {evalData.vocabularyImprovements.map((v, i) => (
                            <div key={i} className="p-2.5 rounded-xl bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200/60 dark:border-violet-900/40 text-xs">
                              <span className="text-slate-500">{v.basic}</span> →{' '}
                              <strong className="text-violet-700 dark:text-violet-300">{v.upgraded}</strong>
                              <div className="text-[11px] text-slate-500 mt-0.5">{v.contextNote}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {evalData.sentenceUpgrades && evalData.sentenceUpgrades.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Weak Sentences → Stronger Alternatives</h4>
                        {evalData.sentenceUpgrades.map((s, i) => (
                          <div key={i} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                            <div className="text-slate-500">Weak: “{s.weak}”</div>
                            <div className="text-blue-700 dark:text-blue-300 font-semibold">Upgraded: “{s.improved}”</div>
                            <div className="text-[11px] text-slate-400">{s.reason}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/50">
                        <strong className="text-blue-800 dark:text-blue-300 block mb-1.5">Band 6.0 → 7.0 Steps</strong>
                        {(evalData.band6To7Suggestions || []).map((s, i) => (
                          <div key={i} className="mb-1">• {s}</div>
                        ))}
                      </div>
                      <div className="p-3 rounded-xl bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200/60 dark:border-violet-900/50">
                        <strong className="text-violet-800 dark:text-violet-300 block mb-1.5">Band 7.0 → 8.0 Steps</strong>
                        {(evalData.band7To8Suggestions || []).map((s, i) => (
                          <div key={i} className="mb-1">• {s}</div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {rightTab === 'coach' && (
              <div className="flex flex-col h-full space-y-3">
                <div className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl">
                  Ask the AI Writing Coach for targeted hints (e.g., “How can I make my overview clearer?” or “Check if paragraph 2 stays on topic”). The Coach guides your revisions step-by-step instead of rewriting your essay.
                </div>
                <div className="flex-1 space-y-2.5 min-h-[260px]">
                  {(activeSubmission?.coachMessages || []).map((m, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-xl text-xs leading-relaxed ${
                        m.role === 'student'
                          ? 'bg-blue-600 text-white ml-8'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 mr-8'
                      }`}
                    >
                      <div className="font-bold text-[10px] uppercase opacity-75 mb-1">
                        {m.role === 'student' ? 'You' : 'AI Writing Coach'}
                      </div>
                      <div className="whitespace-pre-line">{m.text}</div>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendCoachMessage} className="flex gap-2 pt-2">
                  <input
                    type="text"
                    value={coachInput}
                    onChange={(e) => setCoachInput(e.target.value)}
                    placeholder="Ask for step-by-step help on your draft..."
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={coaching}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {coaching ? '...' : 'Ask'}
                  </button>
                </form>
              </div>
            )}

            {rightTab === 'plan' && activePrompt && (
              <div className="space-y-3 text-xs">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">Essay Planning Assistant</h4>
                {[
                  { label: 'Paragraph 1 (Introduction)', text: activePrompt.planningOutline.paragraph1 },
                  { label: 'Paragraph 2', text: activePrompt.planningOutline.paragraph2 },
                  { label: 'Paragraph 3', text: activePrompt.planningOutline.paragraph3 },
                  ...(activePrompt.planningOutline.paragraph4
                    ? [{ label: 'Paragraph 4 (Conclusion / Body 2)', text: activePrompt.planningOutline.paragraph4 }]
                    : []),
                ].map((step) => (
                  <div key={step.label} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="font-bold text-blue-700 dark:text-blue-300">{step.label}</div>
                    <p className="text-slate-600 dark:text-slate-300 mt-1">{step.text}</p>
                  </div>
                ))}
                <div>
                  <div className="font-bold text-slate-700 dark:text-slate-300 mb-1.5">Recommended High-Band Lexis</div>
                  <div className="flex flex-wrap gap-1.5">
                    {activePrompt.planningOutline.keyLexis.map((k) => (
                      <span key={k} className="px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 font-medium">
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {rightTab === 'sample' && activePrompt && (
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">Band 8.5 Model Response</div>
                <div className="text-sm font-serif-academic leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  {activePrompt.sampleBand8Answer}
                </div>
              </div>
            )}

            {rightTab === 'compare' && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">Compare Current Draft Against Saved Version:</span>
                  <select
                    value={compareTarget?.id || ''}
                    onChange={(e) => setCompareId(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                  >
                    {submissions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.prompt_title} (v{s.version} · {s.word_count}w)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-950/20">
                    <div className="font-bold mb-1.5">Current Editor ({localStats.wordCount} words)</div>
                    <div className="whitespace-pre-line text-slate-700 dark:text-slate-300 leading-relaxed">{essayText || '(empty)'}</div>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="font-bold mb-1.5">
                      {compareTarget ? `Saved v${compareTarget.version} (${compareTarget.word_count} words)` : 'No other version'}
                    </div>
                    <div className="whitespace-pre-line text-slate-600 dark:text-slate-400 leading-relaxed">
                      {compareTarget?.essay_text || 'Save a second version to compare edits side by side.'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved Essays & History */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Saved Essays & Evaluation History</h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {submissions.map((s) => (
            <button
              key={s.id}
              onClick={() => selectSubmission(s)}
              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                activeSubId === s.id
                  ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold uppercase text-violet-600">
                  {s.task_type} · v{s.version}
                </span>
                <span className="font-mono-score font-bold text-blue-600">
                  {s.band_overall ? `Band ${s.band_overall.toFixed(1)}` : s.status}
                </span>
              </div>
              <div className="font-semibold text-sm text-slate-900 dark:text-white mt-1 truncate">{s.prompt_title}</div>
              <div className="text-[11px] text-slate-500 mt-1">
                {s.word_count} words · {s.updated_at.slice(0, 10)}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
