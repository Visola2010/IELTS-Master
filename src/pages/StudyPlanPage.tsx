import React, { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, RefreshCw, Target, Clock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../components/Toast';
import type { UserProfile } from '../types/ielts';

interface PlanItem {
  id: number;
  plan_date: string;
  title: string;
  description: string;
  section: string;
  duration_min: number;
  difficulty: string;
  skill_focus: string;
  completed: number;
  generated_reason: string;
}

export function StudyPlanPage({
  user,
  onUpdated,
}: {
  user: UserProfile;
  onUpdated?: () => void;
}) {
  const { showToast } = useToast();
  const [items, setItems] = useState<PlanItem[]>([]);
  const [horizon, setHorizon] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [loading, setLoading] = useState(false);

  const loadPlan = () => {
    apiFetch<{ items: PlanItem[] }>('/api/study-plan')
      .then((d) => setItems(d.items))
      .catch(() => showToast('Failed to load study plan', 'error'));
  };

  useEffect(() => {
    loadPlan();
  }, []);

  const regenerate = async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ items: PlanItem[] }>('/api/study-plan/regenerate', { method: 'POST' });
      setItems(d.items);
      showToast('Study plan recalibrated from your latest performance!', 'success');
      onUpdated?.();
    } catch {
      showToast('Could not regenerate plan', 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleItem = async (id: number) => {
    try {
      await apiFetch(`/api/study-plan/${id}/toggle`, { method: 'POST' });
      loadPlan();
      onUpdated?.();
    } catch {
      showToast('Failed to update task', 'error');
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const weekCutoff = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const visibleItems = items.filter((i) => {
    if (horizon === 'daily') return i.plan_date === today;
    if (horizon === 'weekly') return i.plan_date >= today && i.plan_date <= weekCutoff;
    return true;
  });

  const completedCount = visibleItems.filter((i) => i.completed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Personalized AI Study Plan</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Daily, weekly, and 30-day schedule prioritizing <strong>{user.weakest_section}</strong> toward Band{' '}
            <strong>{user.target_band.toFixed(1)}</strong> ({user.daily_study_minutes} min/day).
          </p>
        </div>

        <button
          onClick={regenerate}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B162C] dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Recalibrate Schedule
        </button>
      </div>

      {/* Summary & Horizon Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
          {(['daily', 'weekly', 'monthly'] as const).map((h) => (
            <button
              key={h}
              onClick={() => setHorizon(h)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                horizon === h
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {h === 'monthly' ? '30-Day Monthly' : `${h} View`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Target className="w-4 h-4 text-violet-600" />
            Goal: Band {user.target_band.toFixed(1)} by {user.exam_date}
          </span>
          <span className="font-mono-score font-bold text-emerald-600">
            {completedCount}/{visibleItems.length} completed
          </span>
        </div>
      </div>

      {/* Plan Timeline Cards */}
      <div className="space-y-3">
        {visibleItems.map((item) => (
          <div
            key={item.id}
            className={`rounded-2xl border p-4 flex items-start gap-4 transition-all bg-white dark:bg-slate-900 ${
              item.completed
                ? 'border-emerald-200 dark:border-emerald-900/50 opacity-75'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <button
              onClick={() => toggleItem(item.id)}
              className={`mt-1 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                item.completed
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'border-slate-300 dark:border-slate-600 hover:border-blue-500 text-transparent'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-mono-score text-slate-500">
                    <CalendarDays className="w-3.5 h-3.5" />
                    {item.plan_date === today ? 'Today' : item.plan_date}
                  </span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                    {item.section}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300">
                    {item.difficulty}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-mono-score text-slate-500">
                  <Clock className="w-3.5 h-3.5" />
                  {item.duration_min} min
                </span>
              </div>

              <h3 className={`text-sm font-bold mt-1.5 ${item.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                {item.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{item.description}</p>
              <div className="text-[11px] text-slate-400 mt-1.5">
                Focus: <strong className="text-slate-600 dark:text-slate-300">{item.skill_focus}</strong> · {item.generated_reason}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
