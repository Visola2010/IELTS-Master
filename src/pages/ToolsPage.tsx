import React, { useEffect, useState } from 'react';
import { Calculator, Lightbulb, Calendar, Bookmark, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { cefrFromBand, rawToBand, roundIeltsOverall } from '../lib/bandCalculator';
import { useToast } from '../components/Toast';

interface StrategyGuide {
  id: string;
  section: string;
  title: string;
  targetJump: string;
  summary: string;
  tactics: string[];
  commonPitfall: string;
}

interface BookmarkItem {
  id: number;
  item_type: string;
  item_id: string;
  title: string;
  subtitle: string;
  created_at: string;
}

interface PlanCalItem {
  id: number;
  plan_date: string;
  title: string;
  section: string;
  completed: number;
}

export function ToolsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'calculator' | 'strategies' | 'calendar' | 'bookmarks'>('calculator');
  const [strategies, setStrategies] = useState<StrategyGuide[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [calendarItems, setCalendarItems] = useState<PlanCalItem[]>([]);

  // Band Score Calculator state
  const [listeningRaw, setListeningRaw] = useState(31);
  const [readingRaw, setReadingRaw] = useState(29);
  const [readingTrack, setReadingTrack] = useState<'academic_reading' | 'gt_reading'>('academic_reading');
  const [writingBand, setWritingBand] = useState(6.5);
  const [speakingBand, setSpeakingBand] = useState(7.0);

  useEffect(() => {
    apiFetch<{ strategies: StrategyGuide[] }>('/api/analytics/strategies').then((d) => setStrategies(d.strategies));
    apiFetch<{ bookmarks: BookmarkItem[] }>('/api/analytics/bookmarks').then((d) => setBookmarks(d.bookmarks));
    apiFetch<{ items: PlanCalItem[] }>('/api/study-plan').then((d) => setCalendarItems(d.items));
  }, []);

  const lBand = rawToBand(listeningRaw, 'listening');
  const rBand = rawToBand(readingRaw, readingTrack);
  const overall = roundIeltsOverall([lBand, rBand, writingBand, speakingBand]);

  const deleteBookmark = async (id: number) => {
    await apiFetch(`/api/analytics/bookmarks/${id}`, { method: 'DELETE' });
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
    showToast('Bookmark removed', 'info');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">IELTS Tools, Strategies & Calendar</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Official Band Score Calculator, high-yield exam strategies, 30-day Study Calendar, and saved Bookmarks.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'calculator', label: 'Band Score Calculator', icon: Calculator },
          { id: 'strategies', label: 'Tips & Strategies', icon: Lightbulb },
          { id: 'calendar', label: 'Study Calendar', icon: Calendar },
          { id: 'bookmarks', label: `Bookmarks (${bookmarks.length})`, icon: Bookmark },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? 'bg-[#0B162C] dark:bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'calculator' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span>Listening Raw Score (out of 40)</span>
                <span className="font-mono-score text-blue-600">
                  {listeningRaw}/40 → Band {lBand.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={listeningRaw}
                onChange={(e) => setListeningRaw(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold mb-1.5">
                <div className="flex items-center gap-2">
                  <span>Reading Raw Score (out of 40)</span>
                  <select
                    value={readingTrack}
                    onChange={(e) => setReadingTrack(e.target.value as 'academic_reading' | 'gt_reading')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-0.5 text-[11px]"
                  >
                    <option value="academic_reading">Academic</option>
                    <option value="gt_reading">General Training</option>
                  </select>
                </div>
                <span className="font-mono-score text-blue-600">
                  {readingRaw}/40 → Band {rBand.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={readingRaw}
                onChange={(e) => setReadingRaw(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Writing Band</label>
                <select
                  value={writingBand}
                  onChange={(e) => setWritingBand(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono-score"
                >
                  {[4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0].map((b) => (
                    <option key={b} value={b}>
                      {b.toFixed(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Speaking Band</label>
                <select
                  value={speakingBand}
                  onChange={(e) => setSpeakingBand(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono-score"
                >
                  {[4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0].map((b) => (
                    <option key={b} value={b}>
                      {b.toFixed(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#0B162C] to-[#1E1B4B] text-white p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs uppercase tracking-wider text-blue-200 font-semibold">Official Rounded Result</div>
              <div className="text-6xl font-bold font-mono-score mt-3">{overall.toFixed(1)}</div>
              <div className="text-sm text-violet-300 font-semibold mt-2">{cefrFromBand(overall)}</div>
            </div>
            <div className="pt-4 border-t border-white/15 text-xs text-slate-300 space-y-1">
              <div>Exact mean: {((lBand + rBand + writingBand + speakingBand) / 4).toFixed(2)}</div>
              <div>IELTS rounds .25 up to .5 and .75 up to the next whole band.</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'strategies' && (
        <div className="grid md:grid-cols-2 gap-5">
          {strategies.map((s) => (
            <div key={s.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                  {s.section}
                </span>
                <span className="font-mono-score text-violet-600 font-semibold">{s.targetJump}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{s.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{s.summary}</p>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {s.tactics.map((t, i) => (
                  <li key={i}>• {t}</li>
                ))}
              </ul>
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200">
                <strong>Common Pitfall:</strong> {s.commonPitfall}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'calendar' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-bold mb-4">30-Day Study Schedule Calendar</h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-7 gap-2.5">
            {Array.from(new Set(calendarItems.map((i) => i.plan_date)))
              .slice(0, 28)
              .map((dateStr) => {
                const dayTasks = calendarItems.filter((i) => i.plan_date === dateStr);
                const allDone = dayTasks.length > 0 && dayTasks.every((t) => t.completed);
                return (
                  <div
                    key={dateStr}
                    className={`p-2.5 rounded-xl border text-xs ${
                      allDone
                        ? 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="font-mono-score font-bold text-[11px]">{dateStr.slice(5)}</div>
                    <div className="mt-1 space-y-1">
                      {dayTasks.map((dt) => (
                        <div key={dt.id} className="truncate text-[10px] text-slate-600 dark:text-slate-300">
                          {dt.completed ? '✓ ' : '• '}
                          {dt.section.toUpperCase()}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {tab === 'bookmarks' && (
        <div className="space-y-3">
          {bookmarks.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              No bookmarked questions yet. Bookmark items from Latest IELTS Questions to review them here.
            </div>
          ) : (
            bookmarks.map((b) => (
              <div key={b.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-violet-600 uppercase">{b.subtitle}</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{b.title}</div>
                </div>
                <button onClick={() => deleteBookmark(b.id)} className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
