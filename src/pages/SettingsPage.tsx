import React, { useState } from 'react';
import { KeyRound, Bell, User, CheckCircle2, AlertCircle, Save } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../components/Toast';
import type { AiConfigStatus, UserProfile } from '../types/ielts';

export function SettingsPage({
  user,
  aiStatus,
  theme,
  onToggleTheme,
  onProfileUpdated,
  onAiUpdated,
}: {
  user: UserProfile;
  aiStatus: AiConfigStatus | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onProfileUpdated: (user: UserProfile) => void;
  onAiUpdated: (status: AiConfigStatus) => void;
}) {
  const { showToast } = useToast();

  // Profile fields
  const [name, setName] = useState(user.name);
  const [currentBand, setCurrentBand] = useState(user.current_band);
  const [targetBand, setTargetBand] = useState(user.target_band);
  const [examDate, setExamDate] = useState(user.exam_date);
  const [examType, setExamType] = useState<'academic' | 'general'>(user.exam_type);
  const [dailyMinutes, setDailyMinutes] = useState(user.daily_study_minutes);
  const [weakestSection, setWeakestSection] = useState(user.weakest_section);
  const [reminderTime, setReminderTime] = useState(user.reminder_time);
  const [pushReminders, setPushReminders] = useState(Boolean(user.push_reminders));
  const [emailReminders, setEmailReminders] = useState(Boolean(user.email_reminders));
  const [weeklyReport, setWeeklyReport] = useState(Boolean(user.weekly_report_enabled));
  const [savingProfile, setSavingProfile] = useState(false);

  // AI settings
  const [provider, setProvider] = useState<'gemini' | 'openai'>(aiStatus?.provider || 'gemini');
  const [model, setModel] = useState(aiStatus?.model || 'gemini-2.5-flash');
  const [apiKey, setApiKey] = useState('');
  const [testingAi, setTestingAi] = useState(false);
  const [savingAi, setSavingAi] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          current_band: currentBand,
          target_band: targetBand,
          exam_date: examDate,
          exam_type: examType,
          daily_study_minutes: dailyMinutes,
          weakest_section: weakestSection,
          reminder_time: reminderTime,
          push_reminders: pushReminders,
          email_reminders: emailReminders,
          weekly_report_enabled: weeklyReport,
          regeneratePlan: true,
        }),
      });
      onProfileUpdated(res.user);
      showToast('Profile & study schedule updated!', 'success');
    } catch {
      showToast('Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const saveAiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAi(true);
    try {
      const res = await apiFetch<{ status: AiConfigStatus }>('/api/user/ai-settings', {
        method: 'PUT',
        body: JSON.stringify({ provider, apiKey, model }),
      });
      onAiUpdated(res.status);
      setApiKey('');
      showToast('AI provider settings saved securely!', 'success');
    } catch {
      showToast('Failed to save AI settings', 'error');
    } finally {
      setSavingAi(false);
    }
  };

  const clearUserAiKey = async () => {
    const res = await apiFetch<{ status: AiConfigStatus }>('/api/user/ai-settings', {
      method: 'PUT',
      body: JSON.stringify({ provider, clearKey: true, model }),
    });
    onAiUpdated(res.status);
    showToast('Cleared saved personal API key', 'info');
  };

  const testAiConnection = async () => {
    setTestingAi(true);
    try {
      await apiFetch('/api/user/ai-settings/test', { method: 'POST' });
      showToast('Live AI API connection verified!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI connection test failed', 'error');
    } finally {
      setTestingAi(false);
    }
  };

  const enableBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      showToast('Browser notifications are not supported in this browser.', 'error');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('IELTS Mastery Reminder Active', {
        body: `Daily study reminders set for ${reminderTime}. Keep your streak alive!`,
      });
      setPushReminders(true);
      showToast('Browser push notifications enabled!', 'success');
    } else {
      showToast('Notification permission denied by browser.', 'info');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Account, AI Provider & Reminder Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Configure your IELTS target score, connect Gemini or OpenAI for live AI evaluations, and manage reminders.
        </p>
      </div>

      {/* AI Provider Integration Card */}
      <form
        onSubmit={saveAiSettings}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-violet-600" />
            <h2 className="text-base font-bold">AI Examiner & Transcription Integration</h2>
          </div>
          {aiStatus?.configured ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" /> Connected ({aiStatus.provider} · {aiStatus.source})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
              <AlertCircle className="w-3.5 h-3.5" /> Not Configured
            </span>
          )}
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{aiStatus?.instructions}</p>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Provider</label>
            <select
              value={provider}
              onChange={(e) => {
                const next = e.target.value as 'gemini' | 'openai';
                setProvider(next);
                setModel(next === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash');
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            >
              <option value="gemini">Google Gemini API</option>
              <option value="openai">OpenAI API (+ Whisper)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Model</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono-score"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">API Key (AES-256 encrypted at rest)</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={aiStatus?.source === 'user' ? '•••••••• (saved)' : 'Paste API key...'}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={savingAi}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer"
          >
            {savingAi ? 'Saving...' : 'Save AI Configuration'}
          </button>
          <button
            type="button"
            onClick={testAiConnection}
            disabled={testingAi}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            {testingAi ? 'Testing...' : 'Test Live Connection'}
          </button>
          {aiStatus?.source === 'user' && (
            <button
              type="button"
              onClick={clearUserAiKey}
              className="px-3 py-2 rounded-xl text-xs text-rose-600 hover:underline cursor-pointer"
            >
              Remove Personal Key
            </button>
          )}
        </div>
      </form>

      {/* Profile & Target Goals */}
      <form
        onSubmit={saveProfile}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <User className="w-5 h-5 text-blue-600" />
          <h2 className="text-base font-bold">Student Profile & IELTS Targets</h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Exam Module</label>
            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value as 'academic' | 'general')}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
            >
              <option value="academic">Academic</option>
              <option value="general">General Training</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Current Estimated Band</label>
            <select
              value={currentBand}
              onChange={(e) => setCurrentBand(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
            >
              {[4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0].map((b) => (
                <option key={b} value={b}>
                  {b.toFixed(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Target Band Score</label>
            <select
              value={targetBand}
              onChange={(e) => setTargetBand(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
            >
              {[6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0].map((b) => (
                <option key={b} value={b}>
                  {b.toFixed(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">IELTS Exam Date</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Daily Study Goal (Minutes)</label>
            <input
              type="number"
              min={15}
              max={240}
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Weakest IELTS Section</label>
            <select
              value={weakestSection}
              onChange={(e) => setWeakestSection(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
            >
              <option value="writing">Writing</option>
              <option value="speaking">Speaking</option>
              <option value="reading">Reading</option>
              <option value="listening">Listening</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Appearance Theme</label>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full text-left rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-semibold cursor-pointer"
            >
              Current: {theme === 'dark' ? 'Dark Mode' : 'Light Mode'} (Click to switch)
            </button>
          </div>
        </div>

        {/* Reminders & Notifications */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold">Daily Reminders & Notification Preferences</h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Preferred Reminder Time</label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={enableBrowserNotifications}
                className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold cursor-pointer"
              >
                Enable & Test Browser Push Alert
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={pushReminders} onChange={(e) => setPushReminders(e.target.checked)} />
              Push Reminders
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={emailReminders} onChange={(e) => setEmailReminders(e.target.checked)} />
              Email Reminders (requires SMTP env)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={weeklyReport} onChange={(e) => setWeeklyReport(e.target.checked)} />
              Weekly Progress Digest
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B162C] dark:bg-blue-600 text-white text-xs font-bold cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {savingProfile ? 'Saving & Updating Plan...' : 'Save Settings & Recalibrate Study Plan'}
        </button>
      </form>
    </div>
  );
}
