import React, { useState } from 'react';
import {
  Target,
  Flame,
  CalendarClock,
  ClipboardCheck,
  TrendingUp,
  Headphones,
  BookOpen,
  PenTool,
  Mic,
  AlertTriangle,
  Sparkles,
  Volume2,
  BookmarkPlus,
  CheckCircle2,
  ArrowRight,
  Download,
  Zap,
} from 'lucide-react';
import type { DashboardData, NavSectionId, UserProfile } from '../types/ielts';
import { BandProgressionChart, WeeklyStudyBars } from '../components/Charts';
import { speakSingleWord } from '../lib/speechEngine';
import { apiFetch } from '../lib/api';
import { exportProgressReportPdf } from '../lib/pdfExport';
import { useToast } from '../components/Toast';

export function DashboardPage({
  user,
  data,
  onNavigate,
  onRefresh,
}: {
  user: UserProfile;
  data: DashboardData;
  onNavigate: (page: NavSectionId) => void;
  onRefresh: () => void;
}) {
  const { showToast } = useToast();
  const [selectedChallengeOpt, setSelectedChallengeOpt] = useState<string>(data.dailyChallenge.userAnswer || '');
  const [challengeResult, setChallengeResult] = useState<{
    isCorrect: boolean;
    correctKey: string;
    explanation: string;
  } | null>(
    data.dailyChallenge.completed
      ? {
          isCorrect: Boolean(data.dailyChallenge.isCorrect),
          correctKey: data.dailyChallenge.correctKey,
          explanation: data.dailyChallenge.explanation,
        }
      : null
  );
  const [submittingChallenge, setSubmittingChallenge] = useState(false);

  const submitChallenge = async () => {
    if (!selectedChallengeOpt) return;
    setSubmittingChallenge(true);
    try {
      const res = await apiFetch<{ isCorrect: boolean; correctKey: string; explanation: string }>(
        '/api/dashboard/daily-challenge',
        {
          method: 'POST',
          body: JSON.stringify({ challengeId: data.dailyChallenge.id, answer: selectedChallengeOpt }),
        }
      );
      setChallengeResult(res);
      showToast(res.isCorrect ? 'Daily Challenge solved! +10 min logged.' : 'Answer checked—review explanation.', res.isCorrect ? 'success' : 'info');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit challenge', 'error');
    } finally {
      setSubmittingChallenge(false);
    }
  };

  const saveDailyVocab = async () => {
    try {
      const res = await apiFetch<{ alreadySaved?: boolean }>('/api/vocab/items', {
        method: 'POST',
        body: JSON.stringify({
          word: data.dailyVocab.word,
          phonetic: data.dailyVocab.phonetic,
          partOfSpeech: data.dailyVocab.partOfSpeech,
          definition: data.dailyVocab.definition,
          example: data.dailyVocab.example,
          synonyms: data.dailyVocab.synonyms,
          collocations: data.dailyVocab.collocations,
          topic: 'Daily Word',
          source: 'built_in',
        }),
      });
      showToast(
        res.alreadySaved ? `"${data.dailyVocab.word}" is already in your Vocabulary library.` : `Saved "${data.dailyVocab.word}" to your Vocabulary flashcards!`,
        'success'
      );
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save word', 'error');
    }
  };

  const toggleUpcomingSession = async (id: number) => {
    try {
      await apiFetch(`/api/study-plan/${id}/toggle`, { method: 'POST' });
      showToast('Study session completed and logged!', 'success');
      onRefresh();
    } catch {
      showToast('Failed to update study session', 'error');
    }
  };

  const skillCards: Array<{
    id: NavSectionId;
    label: string;
    score: number;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }> = [
    { id: 'listening', label: 'Listening', score: data.sectionScores.listening, icon: Headphones, accent: 'from-blue-500 to-sky-500' },
    { id: 'reading', label: 'Reading', score: data.sectionScores.reading, icon: BookOpen, accent: 'from-indigo-500 to-blue-600' },
    { id: 'writing', label: 'Writing', score: data.sectionScores.writing, icon: PenTool, accent: 'from-violet-500 to-purple-600' },
    { id: 'speaking', label: 'Speaking', score: data.sectionScores.speaking, icon: Mic, accent: 'from-cyan-500 to-blue-600' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0B162C] via-[#132347] to-[#23194D] text-white p-6 sm:p-7 shadow-lg border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-200 bg-white/10 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5 text-violet-300" />
              Personal Command Centre
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, {data.welcomeName}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              You are <strong className="text-white">{Math.max(0, data.targetBand - data.estimatedOverall).toFixed(1)} bands</strong> away from your Band{' '}
              <strong className="text-white">{data.targetBand.toFixed(1)}</strong> goal. Today&apos;s focus: close your{' '}
              <span className="text-blue-300 font-semibold">{user.weakest_section}</span> gap and review{' '}
              <span className="text-violet-300 font-semibold">{data.dueFlashcards} due flashcards</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => exportProgressReportPdf(user, data)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export PDF Report
            </button>
            <button
              onClick={() => onNavigate('mock-tests')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-violet-600 hover:from-blue-600 hover:to-violet-700 text-xs font-semibold text-white shadow-md transition-all cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              Start Full Mock Exam
            </button>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-6 pt-5 border-t border-white/10">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-300 font-medium">Overall Learning Progress Toward Band {data.targetBand.toFixed(1)}</span>
            <span className="font-mono-score font-bold text-blue-300">{data.overallProgressPct}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-400 via-sky-400 to-violet-400 transition-all duration-500"
              style={{ width: `${data.overallProgressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Estimated Band</span>
            <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 text-3xl font-bold font-mono-score text-slate-900 dark:text-white">
            {data.estimatedOverall.toFixed(1)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Official 0.5-rounded average</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Target Band</span>
            <Target className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div className="mt-2 text-3xl font-bold font-mono-score text-violet-600 dark:text-violet-400">
            {data.targetBand.toFixed(1)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{user.exam_type === 'academic' ? 'Academic' : 'General'} Goal</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Study Streak</span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="mt-2 text-3xl font-bold font-mono-score text-slate-900 dark:text-white">
            {data.streakDays} <span className="text-sm font-normal text-slate-500">days</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Today: {data.todayMinutes}/{data.dailyGoalMinutes} min</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Completed Tests</span>
            <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-3xl font-bold font-mono-score text-slate-900 dark:text-white">
            {data.completedMockTests}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{data.unmasteredMistakes} active mistake notes</div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Exam Countdown</span>
            <CalendarClock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 text-3xl font-bold font-mono-score text-slate-900 dark:text-white">
            {data.daysToExam} <span className="text-sm font-normal text-slate-500">days</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Exam: {data.examDate}</div>
        </div>
      </section>

      {/* Four Skill Scores */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {skillCards.map((skill) => {
          const Icon = skill.icon;
          const pct = Math.min(100, Math.round((skill.score / 9) * 100));
          return (
            <button
              key={skill.id}
              onClick={() => onNavigate(skill.id)}
              className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-400 dark:hover:border-blue-600 transition-all shadow-xs group cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${skill.accent} flex items-center justify-center text-white`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xl font-bold font-mono-score text-slate-900 dark:text-white">
                  {skill.score.toFixed(1)}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center justify-between">
                <span>{skill.label}</span>
                <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-blue-500" />
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full rounded-full bg-gradient-to-r ${skill.accent}`} style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </section>

      {/* Charts Row */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Band Score Progression</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Trajectory across timed diagnostics, writing & speaking</p>
            </div>
            <button
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Full Analytics →
            </button>
          </div>
          <BandProgressionChart data={data.scoreHistory} targetBand={data.targetBand} />
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Weekly Study Statistics</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total this week: <strong className="text-slate-800 dark:text-slate-200">{data.weeklyTotalMinutes} min</strong>
              </p>
            </div>
          </div>
          <WeeklyStudyBars data={data.weeklyStats} goalMinutes={data.dailyGoalMinutes} />
        </div>
      </section>

      {/* Recommendations, Weaknesses & Upcoming Sessions */}
      <section className="grid lg:grid-cols-3 gap-6">
        {/* Daily Personalized Study Recommendations */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">Daily Personalized Recommendations</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Calibrated to your current Band {data.estimatedOverall.toFixed(1)} profile</p>
          <div className="space-y-3 flex-1">
            {data.dailyRecommendations.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">{rec.title}</span>
                  <span className="text-[11px] font-mono-score px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                    {rec.durationMin}m
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{rec.reason}</p>
                <button
                  onClick={() => onNavigate(rec.targetPage)}
                  className="mt-2.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  Open Module <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Weakness Detection */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Weakness Detection</h2>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Sub-skills holding back your next +0.5 band jump</p>
          <div className="space-y-3 flex-1">
            {data.weaknesses.map((w, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    {w.section}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200">
                    {w.priority} Priority
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">{w.area}</div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{w.advice}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Practice Sessions */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Upcoming Practice Sessions</h2>
            <button
              onClick={() => onNavigate('study-plan')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Full Plan →
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Scheduled from your adaptive AI Study Plan</p>
          <div className="space-y-2.5 flex-1">
            {data.upcomingSessions.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <button
                  onClick={() => toggleUpcomingSession(s.id)}
                  className="mt-0.5 w-5 h-5 rounded-md border border-slate-300 dark:border-slate-600 flex items-center justify-center hover:border-blue-500 text-transparent hover:text-blue-500 cursor-pointer shrink-0"
                  title="Mark completed"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{s.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {s.plan_date} · {s.duration_min} min · {s.section.toUpperCase()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Daily Vocabulary + Daily IELTS Challenge */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Daily Band 8.0 Vocabulary
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => speakSingleWord(data.dailyVocab.word)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Pronounce word"
              >
                <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </button>
              <button
                onClick={saveDailyVocab}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-xs font-semibold hover:bg-violet-100 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Save Word
              </button>
            </div>
          </div>
          <div className="flex items-baseline gap-2.5">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{data.dailyVocab.word}</h3>
            <span className="text-xs font-mono-score text-slate-500">{data.dailyVocab.phonetic}</span>
            <span className="text-xs italic text-slate-400">({data.dailyVocab.partOfSpeech})</span>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">{data.dailyVocab.definition}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 italic mt-2 bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
            “{data.dailyVocab.example}”
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {data.dailyVocab.collocations.map((c) => (
              <span
                key={c}
                className="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900"
              >
                {c}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Zap className="w-3.5 h-3.5" />
              Daily IELTS Challenge · {data.dailyChallenge.section}
            </span>
            <span className="text-xs font-semibold text-slate-500">{data.dailyChallenge.title}</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800 leading-relaxed">
            {data.dailyChallenge.context}
          </p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white mt-3">{data.dailyChallenge.question}</p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
            {data.dailyChallenge.options.map((opt) => {
              const chosen = selectedChallengeOpt === opt.key;
              return (
                <button
                  key={opt.key}
                  disabled={Boolean(challengeResult)}
                  onClick={() => setSelectedChallengeOpt(opt.key)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    chosen
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {!challengeResult ? (
            <button
              onClick={submitChallenge}
              disabled={!selectedChallengeOpt || submittingChallenge}
              className="mt-3 px-4 py-2 rounded-xl bg-[#0B162C] dark:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submittingChallenge ? 'Checking...' : 'Check Answer'}
            </button>
          ) : (
            <div
              className={`mt-3 rounded-xl p-3 text-xs border ${
                challengeResult.isCorrect
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              <div className="font-bold">
                {challengeResult.isCorrect ? 'Correct!' : `Incorrect — Correct Answer: ${challengeResult.correctKey}`}
              </div>
              <p className="mt-1 opacity-90">{challengeResult.explanation}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
