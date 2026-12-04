import React, { useEffect, useState } from 'react';
import { BookX, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../components/Toast';

interface MistakeEntry {
  id: number;
  source_type: string;
  question_ref: string;
  prompt_or_question: string;
  user_answer: string;
  correct_answer: string;
  explanation: string;
  category: string;
  mastered: number;
  created_at: string;
}

export function MistakeNotebookPage({ onUpdated }: { onUpdated?: () => void }) {
  const { showToast } = useToast();
  const [mistakes, setMistakes] = useState<MistakeEntry[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'mastered'>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [sourceType, setSourceType] = useState('reading');
  const [questionRef, setQuestionRef] = useState('');
  const [prompt, setPrompt] = useState('');
  const [userAns, setUserAns] = useState('');
  const [correctAns, setCorrectAns] = useState('');
  const [explanation, setExplanation] = useState('');

  const loadMistakes = () => {
    apiFetch<{ mistakes: MistakeEntry[] }>('/api/analytics/mistakes')
      .then((d) => setMistakes(d.mistakes))
      .catch(() => showToast('Failed to load Mistake Notebook', 'error'));
  };

  useEffect(() => {
    loadMistakes();
  }, []);

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/analytics/mistakes', {
        method: 'POST',
        body: JSON.stringify({
          sourceType,
          questionRef: questionRef || 'Manual Entry',
          promptOrQuestion: prompt,
          userAnswer: userAns,
          correctAnswer: correctAns,
          explanation,
          category: sourceType.toUpperCase(),
        }),
      });
      setShowAdd(false);
      setQuestionRef('');
      setPrompt('');
      setUserAns('');
      setCorrectAns('');
      setExplanation('');
      loadMistakes();
      onUpdated?.();
      showToast('Added to Mistake Notebook!', 'success');
    } catch {
      showToast('Could not save mistake entry', 'error');
    }
  };

  const toggleMastered = async (id: number) => {
    await apiFetch(`/api/analytics/mistakes/${id}/toggle-mastered`, { method: 'POST' });
    loadMistakes();
    onUpdated?.();
  };

  const remove = async (id: number) => {
    await apiFetch(`/api/analytics/mistakes/${id}`, { method: 'DELETE' });
    loadMistakes();
    onUpdated?.();
  };

  const visible = mistakes.filter((m) => {
    if (filter === 'active') return !m.mastered;
    if (filter === 'mastered') return Boolean(m.mastered);
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Personal Mistake Notebook</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Capture why you missed a question, review distractor traps, and mark recurring patterns mastered.
          </p>
        </div>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B162C] dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Mistake Note
        </button>
      </div>

      {showAdd && (
        <form onSubmit={addEntry} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            >
              <option value="reading">Reading</option>
              <option value="listening">Listening</option>
              <option value="writing">Writing</option>
              <option value="speaking">Speaking</option>
            </select>
            <input
              type="text"
              value={questionRef}
              onChange={(e) => setQuestionRef(e.target.value)}
              placeholder="Reference (e.g. Passage 2 · Q18)"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Question or sentence that caused the error"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={userAns}
              onChange={(e) => setUserAns(e.target.value)}
              placeholder="Your answer"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={correctAns}
              onChange={(e) => setCorrectAns(e.target.value)}
              placeholder="Correct answer"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <textarea
            rows={2}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Why did this happen & rule to remember next time..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">
            Save to Notebook
          </button>
        </form>
      )}

      <div className="flex gap-2">
        {(['all', 'active', 'mastered'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
              filter === f
                ? 'bg-[#0B162C] dark:bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            <BookX className="w-8 h-8 mx-auto mb-2 text-slate-400" />
            No mistake entries in this filter.
          </div>
        ) : (
          visible.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl border bg-white dark:bg-slate-900 p-5 space-y-2 ${
                m.mastered ? 'border-emerald-200 dark:border-emerald-900/50 opacity-75' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold uppercase px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                    {m.source_type}
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{m.question_ref}</span>
                  <span className="text-slate-400">· {m.category}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleMastered(m.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      m.mastered
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {m.mastered ? 'Mastered' : 'Mark Mastered'}
                  </button>
                  <button onClick={() => remove(m.id)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{m.prompt_or_question}</p>
              <div className="grid sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-rose-50/70 dark:bg-rose-950/30">
                  Your Answer: <strong className="text-rose-700 dark:text-rose-300">{m.user_answer}</strong>
                </div>
                <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30">
                  Correct Answer: <strong className="text-emerald-700 dark:text-emerald-300">{m.correct_answer}</strong>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{m.explanation}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
