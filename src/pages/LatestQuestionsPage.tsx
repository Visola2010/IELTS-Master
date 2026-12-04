import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Filter, AlertCircle, MessageSquarePlus, FileText, Wand2, Bookmark } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AiConfigBanner } from '../components/AiConfigBanner';
import { useToast } from '../components/Toast';
import type { AiConfigStatus, NavSectionId } from '../types/ielts';

interface LatestItem {
  id: string;
  month: string;
  year: number;
  examType: string;
  section: string;
  topic: string;
  difficulty: string;
  sourceType: 'reported' | 'predicted' | 'ai_practice';
  frequencyScore: number;
  title: string;
  prompt: string;
  bullets?: string[];
  keyIdeas: string[];
  band8Vocab: string[];
}

export function LatestQuestionsPage({
  aiStatus,
  onNavigate,
}: {
  aiStatus: AiConfigStatus | null;
  onNavigate: (page: NavSectionId) => void;
}) {
  const { showToast } = useToast();
  const [items, setItems] = useState<LatestItem[]>([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [aiOutput, setAiOutput] = useState<Record<string, unknown> | null>(null);
  const [responseDraft, setResponseDraft] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    apiFetch<{ questions: LatestItem[]; disclaimer: string }>('/api/latest')
      .then((d) => {
        setItems(d.questions);
        setDisclaimer(d.disclaimer);
      })
      .catch(() => showToast('Failed to load Latest Questions', 'error'));
  }, []);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (sectionFilter !== 'all' && !it.section.toLowerCase().includes(sectionFilter.toLowerCase())) return false;
      if (sourceFilter !== 'all' && it.sourceType !== sourceFilter) return false;
      if (monthFilter !== 'all' && it.month !== monthFilter) return false;
      return true;
    });
  }, [items, sectionFilter, sourceFilter, monthFilter]);

  const runAiAction = async (questionId: string, action: 'followups' | 'sample_answer' | 'trend_practice' | 'evaluate') => {
    setActiveId(questionId);
    setLoadingAi(true);
    setAiOutput(null);
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/latest/ai-assist', {
        method: 'POST',
        body: JSON.stringify({ questionId, action, studentResponse: responseDraft }),
      });
      setAiOutput(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI assistant unavailable', 'error');
    } finally {
      setLoadingAi(false);
    }
  };

  const bookmarkItem = async (it: LatestItem) => {
    try {
      await apiFetch('/api/analytics/bookmarks', {
        method: 'POST',
        body: JSON.stringify({
          itemType: 'latest_question',
          itemId: it.id,
          title: it.title,
          subtitle: `${it.section} · ${it.month} ${it.year}`,
          metadata: { prompt: it.prompt },
        }),
      });
      showToast('Bookmarked question!', 'success');
    } catch {
      showToast('Failed to bookmark', 'error');
    }
  };

  const badgeForSource = (s: LatestItem['sourceType']) => {
    if (s === 'reported') return { label: 'Reported Question', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800' };
    if (s === 'predicted') return { label: 'Predicted Trend', cls: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 border-violet-200 dark:border-violet-800' };
    return { label: 'AI-Generated Practice', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' };
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Latest IELTS Questions & Recurring Trends</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Curated Speaking cue cards, Writing Task 1/2 prompts, and high-frequency Reading & Listening themes organized by month, year, and difficulty.
        </p>
      </div>

      {disclaimer && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 p-3.5 flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{disclaimer}</span>
        </div>
      )}

      <AiConfigBanner aiStatus={aiStatus} onNavigate={onNavigate} featureName="AI Trend Practice & Follow-up Generator" />

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500">
          <Filter className="w-3.5 h-3.5" /> Filters:
        </span>
        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium"
        >
          <option value="all">All Sections</option>
          <option value="Speaking">Speaking (Parts 1–3)</option>
          <option value="Writing">Writing (Task 1 & 2)</option>
          <option value="Reading">Reading</option>
          <option value="Listening">Listening</option>
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium"
        >
          <option value="all">All Labels</option>
          <option value="reported">Reported Questions</option>
          <option value="predicted">Predicted Trends</option>
          <option value="ai_practice">AI-Generated Practice</option>
        </select>

        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium"
        >
          <option value="all">All Months (2026)</option>
          <option value="December">December 2026</option>
          <option value="November">November 2026</option>
          <option value="October">October 2026</option>
        </select>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {filtered.map((it) => {
          const badge = badgeForSource(it.sourceType);
          const isOpen = activeId === it.id;
          return (
            <div
              key={it.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${badge.cls}`}>
                    {badge.label}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    {it.section}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {it.month} {it.year} · {it.difficulty}
                  </span>
                </div>
                <button
                  onClick={() => bookmarkItem(it)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-600 cursor-pointer"
                  title="Bookmark question"
                >
                  <Bookmark className="w-4 h-4" />
                </button>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{it.title}</h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">{it.prompt}</p>
                {it.bullets && (
                  <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc list-inside">
                    {it.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {it.band8Vocab.map((v) => (
                  <span key={v} className="text-[11px] px-2 py-0.5 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300">
                    {v}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => runAiAction(it.id, 'followups')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 text-blue-600" />
                  AI Follow-Ups
                </button>
                <button
                  onClick={() => runAiAction(it.id, 'sample_answer')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-violet-600" />
                  Band 8.5 Model
                </button>
                <button
                  onClick={() => runAiAction(it.id, 'trend_practice')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5 text-emerald-600" />
                  Trend Practice Set
                </button>
                <button
                  onClick={() => setActiveId(isOpen ? null : it.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B162C] dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer ml-auto"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Practice & Grade
                </button>
              </div>

              {isOpen && (
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <textarea
                    rows={3}
                    value={responseDraft}
                    onChange={(e) => setResponseDraft(e.target.value)}
                    placeholder="Write a quick practice paragraph or Speaking transcript to evaluate..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs"
                  />
                  <button
                    onClick={() => runAiAction(it.id, 'evaluate')}
                    disabled={loadingAi}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    {loadingAi ? 'Running AI...' : 'Evaluate My Practice Response'}
                  </button>

                  {aiOutput && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                      {typeof aiOutput.sampleAnswer === 'string' && (
                        <div className="whitespace-pre-line">{aiOutput.sampleAnswer}</div>
                      )}
                      {Array.isArray(aiOutput.followUps) && (
                        <div>
                          <strong className="block mb-1">AI-Generated Follow-Up Questions:</strong>
                          {(aiOutput.followUps as string[]).map((q, idx) => (
                            <div key={idx}>• {q}</div>
                          ))}
                        </div>
                      )}
                      {Boolean(aiOutput.evaluation) && (
                        <div>
                          <strong>Estimated Band: {(aiOutput.evaluation as { estimatedBand: number }).estimatedBand}</strong>
                          <p className="mt-1">{(aiOutput.evaluation as { upgradedExample: string }).upgradedExample}</p>
                        </div>
                      )}
                      {Boolean(aiOutput.practice) && (
                        <div>
                          <strong>{(aiOutput.practice as { title: string }).title}</strong>
                          {((aiOutput.practice as { questions: Array<{ prompt: string; focusTip: string }> }).questions || []).map(
                            (pq, idx) => (
                              <div key={idx} className="mt-1">
                                • {pq.prompt} <span className="text-slate-400">({pq.focusTip})</span>
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
