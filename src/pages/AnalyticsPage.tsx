import React, { useEffect, useState } from 'react';
import { BarChart3, Clock, Target, TrendingUp, BookOpen, Download } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { BandProgressionChart } from '../components/Charts';
import { exportProgressReportPdf } from '../lib/pdfExport';
import type { DashboardData, UserProfile } from '../types/ielts';

interface AnalyticsOverview {
  targetBand: number;
  overallAccuracyPct: number;
  avgSecondsPerQuestion: number;
  questionTypeBreakdown: Array<{ type: string; correct: number; total: number; accuracyPct: number }>;
  attempts: Array<{
    id: number;
    test_title: string;
    section: string;
    score_raw: number;
    total_questions: number;
    band_score: number;
    time_spent_sec: number;
    completed_at: string;
  }>;
  vocabStats: { total: number; mastered: number };
  studyComparisons: { thisWeekMins: number; prevWeekMins: number; thisMonthMins: number };
}

export function AnalyticsPage({ user, dashboard }: { user: UserProfile; dashboard: DashboardData | null }) {
  const [data, setData] = useState<AnalyticsOverview | null>(null);

  useEffect(() => {
    apiFetch<AnalyticsOverview>('/api/analytics/overview')
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading performance analytics...</div>;
  }

  const weekDelta = data.studyComparisons.thisWeekMins - data.studyComparisons.prevWeekMins;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics & Target Band Gap Analysis</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Longitudinal band progression, question-type accuracy, time management, and weekly vs monthly study comparisons.
          </p>
        </div>
        {dashboard && (
          <button
            onClick={() => exportProgressReportPdf(user, dashboard)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B162C] dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download PDF Progress Report
          </button>
        )}
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Overall Accuracy</span>
            <Target className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-bold font-mono-score mt-2">{data.overallAccuracyPct}%</div>
          <div className="text-[11px] text-slate-400 mt-1">Across Listening & Reading</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Avg Time / Question</span>
            <Clock className="w-4 h-4 text-violet-600" />
          </div>
          <div className="text-3xl font-bold font-mono-score mt-2">{data.avgSecondsPerQuestion}s</div>
          <div className="text-[11px] text-slate-400 mt-1">Target pace: ≤ 75s / Q in Reading</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Weekly vs Prior Week</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-bold font-mono-score mt-2">{data.studyComparisons.thisWeekMins}m</div>
          <div className="text-[11px] text-slate-400 mt-1">
            {weekDelta >= 0 ? `+${weekDelta}m` : `${weekDelta}m`} vs prev week · {data.studyComparisons.thisMonthMins}m this month
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Vocabulary Growth</span>
            <BookOpen className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-bold font-mono-score mt-2">
            {data.vocabStats.mastered}/{data.vocabStats.total}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Mastered (SRS Box 3+)</div>
        </div>
      </div>

      {/* Band Progression & Gap To Target */}
      {dashboard && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-base font-bold mb-3">Estimated Band Trajectory</h2>
            <BandProgressionChart data={dashboard.scoreHistory} targetBand={dashboard.targetBand} />
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-base font-bold">What You Need to Reach Band {data.targetBand.toFixed(1)}</h2>
            {(['listening', 'reading', 'writing', 'speaking'] as const).map((sec) => {
              const cur = dashboard.sectionScores[sec];
              const gap = Math.max(0, data.targetBand - cur);
              return (
                <div key={sec} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex justify-between font-bold">
                    <span className="uppercase">{sec}</span>
                    <span className="font-mono-score">
                      {cur.toFixed(1)} → {data.targetBand.toFixed(1)}{' '}
                      <span className={gap > 0 ? 'text-amber-600' : 'text-emerald-600'}>
                        ({gap > 0 ? `-${gap.toFixed(1)} gap` : 'On Target'})
                      </span>
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600"
                      style={{ width: `${Math.min(100, Math.round((cur / data.targetBand) * 100))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Question-Type Weaknesses */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-4 h-4 text-violet-600" />
          <h2 className="text-base font-bold">Question-Type Weaknesses (Lowest Accuracy First)</h2>
        </div>
        {data.questionTypeBreakdown.length === 0 ? (
          <p className="text-sm text-slate-500">Complete a Reading or Listening test to unlock granular question-type analytics.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.questionTypeBreakdown.map((qt) => (
              <div key={qt.type} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{qt.type}</span>
                  <span className="font-mono-score">
                    {qt.correct}/{qt.total} ({qt.accuracyPct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      qt.accuracyPct >= 75 ? 'bg-emerald-500' : qt.accuracyPct >= 55 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${qt.accuracyPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
