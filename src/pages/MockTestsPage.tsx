import React, { useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Shuffle,
  Headphones,
  BookOpen,
  PenTool,
  Mic,
  ArrowRight,
  Clock,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../components/Toast';
import type { NavSectionId, UserProfile } from '../types/ielts';

interface AttemptRow {
  id: number;
  test_id: string;
  test_title: string;
  mode: string;
  exam_type: string;
  section: string;
  score_raw: number;
  total_questions: number;
  band_score: number;
  time_spent_sec: number;
  status: string;
  started_at: string;
  completed_at: string | null;
}

export function MockTestsPage({
  user,
  onLaunchSection,
}: {
  user: UserProfile;
  onLaunchSection: (section: NavSectionId, testId?: string) => void;
}) {
  const { showToast } = useToast();
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [examTrack, setExamTrack] = useState<'academic' | 'general'>(user.exam_type);
  const [fullSimActive, setFullSimActive] = useState(false);
  const [simStep, setSimStep] = useState<0 | 1 | 2 | 3>(0);
  const [randomPack, setRandomPack] = useState<{
    mockId: string;
    examType: string;
    listeningId: string;
    readingId: string;
    writingPrompts: Array<{ id: string; title: string; taskLabel: string }>;
    speakingPack: { part1: { topic: string }; cueCard: { topic: string; prompt: string } };
  } | null>(null);

  const loadAttempts = () => {
    apiFetch<{ attempts: AttemptRow[] }>('/api/tests/attempts')
      .then((d) => setAttempts(d.attempts))
      .catch(() => {});
  };

  useEffect(() => {
    loadAttempts();
  }, []);

  const generateRandomMock = async () => {
    try {
      const res = await apiFetch<typeof randomPack>('/api/tests/random-mock', {
        method: 'POST',
        body: JSON.stringify({ examType: examTrack }),
      });
      setRandomPack(res);
      showToast(`Generated a fresh ${examTrack.toUpperCase()} Random Mock Test!`, 'success');
    } catch {
      showToast('Failed to generate random mock test', 'error');
    }
  };

  const simStages = [
    {
      name: 'Stage 1: Listening (30 min · 40 Qs)',
      section: 'listening' as NavSectionId,
      testId: 'acad-listening-1',
      icon: Headphones,
      desc: '4 sections with multi-accent audio, map labelling, and distractor review.',
    },
    {
      name: 'Stage 2: Reading (60 min · 40 Qs)',
      section: 'reading' as NavSectionId,
      testId: examTrack === 'general' ? 'gt-reading-1' : 'acad-reading-1',
      icon: BookOpen,
      desc:
        examTrack === 'general'
          ? 'General Training 3-section Reading (Notices, Workplace Policy & Maritime Chronometers).'
          : 'Academic 3-passage Reading covering all 10 IELTS question formats.',
    },
    {
      name: 'Stage 3: Writing (60 min · Task 1 & Task 2)',
      section: 'writing' as NavSectionId,
      icon: PenTool,
      desc:
        examTrack === 'general'
          ? 'Formal/Semi-formal Letter (Task 1) + Discursive Essay (Task 2) with AI Examiner evaluation.'
          : 'Academic Chart/Data Report (Task 1) + Discursive Essay (Task 2) with AI Examiner evaluation.',
    },
    {
      name: 'Stage 4: Speaking Simulator (11–14 min)',
      section: 'speaking' as NavSectionId,
      icon: Mic,
      desc: 'Part 1 Everyday Topics, Part 2 Cue Card (1m prep + 2m record), and Part 3 Abstract Discussion.',
    },
  ];

  const completed = attempts.filter((a) => a.status === 'completed');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Full IELTS Mock Examinations</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Official 4-skill Academic & General Training exam simulation, random mock generator, and historical comparison.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 self-start">
          <button
            onClick={() => setExamTrack('academic')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              examTrack === 'academic'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Academic IELTS
          </button>
          <button
            onClick={() => setExamTrack('general')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              examTrack === 'general'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            General Training
          </button>
        </div>
      </div>

      {/* Full Exam Orchestrator Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0B162C] via-[#132347] to-[#1E1B4B] text-white p-6 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-200 bg-white/10 px-3 py-1 rounded-full mb-3">
              <ClipboardCheck className="w-3.5 h-3.5" />
              2h 45m Full Exam Structure · {examTrack === 'academic' ? 'Academic' : 'General Training'}
            </div>
            <h2 className="text-xl font-bold">Full 4-Section IELTS Mock Simulator</h2>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Reproduces official IELTS exam sequence and section timings with automatic answer persistence, question navigator, review flags, and instant diagnostic reports.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={generateRandomMock}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              Random Mock Generator
            </button>
            <button
              onClick={() => {
                setFullSimActive(true);
                setSimStep(0);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-violet-600 hover:from-blue-600 hover:to-violet-700 text-xs font-bold shadow-md cursor-pointer"
            >
              Begin Full Mock Sequence
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {(fullSimActive || randomPack) && (
          <div className="mt-6 pt-5 border-t border-white/10 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {simStages.map((stage, idx) => {
              const Icon = stage.icon;
              const isCurrent = fullSimActive && simStep === idx;
              return (
                <div
                  key={stage.name}
                  className={`rounded-xl p-4 border transition-all ${
                    isCurrent
                      ? 'bg-blue-500/20 border-blue-400'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Icon className="w-4 h-4 text-blue-300" />
                    <span className="text-[10px] font-mono-score text-slate-300">Step {idx + 1}/4</span>
                  </div>
                  <div className="text-sm font-bold">{stage.name}</div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{stage.desc}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={() => onLaunchSection(stage.section, stage.testId)}
                      className="px-3 py-1.5 rounded-lg bg-white text-[#0B162C] text-xs font-bold hover:bg-blue-50 cursor-pointer"
                    >
                      Launch Stage
                    </button>
                    {fullSimActive && idx < 3 && (
                      <button
                        onClick={() => setSimStep((idx + 1) as 0 | 1 | 2 | 3)}
                        className="text-[11px] text-blue-200 hover:underline cursor-pointer"
                      >
                        Next →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {randomPack && (
          <div className="mt-4 rounded-xl bg-white/10 p-3.5 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong>Random Pack ({randomPack.mockId}):</strong> Listening ({randomPack.listeningId}) · Reading (
              {randomPack.readingId}) · Writing ({randomPack.writingPrompts.map((w) => w.title).join(' & ')}) · Speaking (
              {randomPack.speakingPack.cueCard.topic})
            </div>
          </div>
        )}
      </div>

      {/* Individual Section Practice Quick Launchers */}
      <div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">Individual Section Practice</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              title: 'Listening (30 min)',
              sub: '4 sections · 40 questions · Multi-accent',
              icon: Headphones,
              target: 'listening' as NavSectionId,
              testId: 'acad-listening-1',
            },
            {
              title: `${examTrack === 'general' ? 'GT' : 'Academic'} Reading (60 min)`,
              sub: '3 passages · 40 questions · All 10 types',
              icon: BookOpen,
              target: 'reading' as NavSectionId,
              testId: examTrack === 'general' ? 'gt-reading-1' : 'acad-reading-1',
            },
            {
              title: 'Writing Studio (60 min)',
              sub: 'Task 1 & Task 2 · Official 4-criteria AI',
              icon: PenTool,
              target: 'writing' as NavSectionId,
            },
            {
              title: 'Speaking Lab (14 min)',
              sub: 'Parts 1–3 · Mic recording & transcript',
              icon: Mic,
              target: 'speaking' as NavSectionId,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                onClick={() => onLaunchSection(card.target, card.testId)}
                className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-500 transition-all shadow-xs cursor-pointer"
              >
                <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-2.5" />
                <div className="font-bold text-sm text-slate-900 dark:text-white">{card.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{card.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Test History & Performance Comparison */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Mock Test History & Performance Comparison</h2>
          </div>
          <span className="text-xs text-slate-500">{completed.length} completed</span>
        </div>

        {attempts.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No test attempts recorded yet. Start a Listening or Reading exam above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 pr-3">Test</th>
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Raw Score</th>
                  <th className="py-2.5 px-3">Band</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 pl-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attempts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-white">{a.test_title}</td>
                    <td className="py-3 px-3 uppercase font-mono-score text-slate-600 dark:text-slate-300">{a.section}</td>
                    <td className="py-3 px-3">
                      {a.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                          <Clock className="w-3.5 h-3.5" /> In Progress
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-score">
                      {a.score_raw}/{a.total_questions || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono-score font-bold text-blue-600 dark:text-blue-400">
                      {a.status === 'completed' ? a.band_score.toFixed(1) : '—'}
                    </td>
                    <td className="py-3 px-3 font-mono-score text-slate-500">
                      {Math.floor(a.time_spent_sec / 60)}m {a.time_spent_sec % 60}s
                    </td>
                    <td className="py-3 pl-3 text-slate-500">{(a.completed_at || a.started_at).slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
