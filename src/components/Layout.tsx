import React, { useState } from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  Headphones,
  BookOpen,
  PenTool,
  Mic,
  Flame,
  CalendarDays,
  Library,
  BarChart3,
  BookX,
  Calculator,
  Settings,
  Sun,
  Moon,
  Bell,
  LogOut,
  Menu,
  X,
  GraduationCap,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import type { AiConfigStatus, NavSectionId, UserProfile } from '../types/ielts';

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Core' | 'Skills' | 'Intelligence' | 'Account';
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Core' },
  { id: 'mock-tests', label: 'Full Mock Exams', icon: ClipboardCheck, group: 'Core' },
  { id: 'listening', label: 'Listening Practice', icon: Headphones, group: 'Skills' },
  { id: 'reading', label: 'Reading Practice', icon: BookOpen, group: 'Skills' },
  { id: 'writing', label: 'AI Writing Studio', icon: PenTool, group: 'Skills' },
  { id: 'speaking', label: 'AI Speaking Lab', icon: Mic, group: 'Skills' },
  { id: 'latest', label: 'Latest Questions', icon: Sparkles, group: 'Intelligence', badge: '2026' },
  { id: 'study-plan', label: 'AI Study Plan', icon: CalendarDays, group: 'Intelligence' },
  { id: 'vocabulary', label: 'Vocabulary Builder', icon: Library, group: 'Intelligence' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'Intelligence' },
  { id: 'mistakes', label: 'Mistake Notebook', icon: BookX, group: 'Intelligence' },
  { id: 'tools', label: 'Tools & Strategies', icon: Calculator, group: 'Account' },
  { id: 'settings', label: 'Settings & AI Key', icon: Settings, group: 'Account' },
];

export function Layout({
  user,
  aiStatus,
  activePage,
  onNavigate,
  theme,
  onToggleTheme,
  onLogout,
  daysToExam,
  streakDays,
  children,
}: {
  user: UserProfile;
  aiStatus: AiConfigStatus | null;
  activePage: NavSectionId;
  onNavigate: (page: NavSectionId) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => void;
  daysToExam: number;
  streakDays: number;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const requestPush = async () => {
    if ('Notification' in window) {
      await Notification.requestPermission();
    }
    setNotifOpen(false);
    onNavigate('settings');
  };

  const renderNavContent = () => (
    <div className="flex flex-col h-full bg-[#0B162C] text-slate-200">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-md">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold text-white text-base leading-tight tracking-tight">IELTS Mastery</div>
            <div className="text-[11px] text-blue-300/80 font-medium">
              {user.exam_type === 'academic' ? 'Academic Track' : 'General Training'}
            </div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {(['Core', 'Skills', 'Intelligence', 'Account'] as const).map((group) => (
          <div key={group}>
            <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {group}
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-blue-600/90 to-violet-600/80 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-violet-500/25 text-violet-200 border border-violet-400/20">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 border-t border-white/10 space-y-2">
        <button
          onClick={() => {
            onNavigate('settings');
            setMobileOpen(false);
          }}
          className="w-full rounded-xl bg-white/5 hover:bg-white/10 px-3 py-2.5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">AI Examiner Engine</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                aiStatus?.configured
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {aiStatus?.configured ? aiStatus.provider.toUpperCase() : 'Setup Needed'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 truncate">
            {aiStatus?.configured ? aiStatus.model : 'Click to connect Gemini / OpenAI'}
          </div>
        </button>

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out ({user.name.split(' ')[0]})
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070D19] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen z-30 no-print">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full shadow-2xl">{renderNavContent()}</div>
          <div className="flex-1 bg-slate-950/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B162C]/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span>IELTS Mastery</span>
              <ChevronRight className="w-4 h-4" />
              <span className="font-semibold text-slate-900 dark:text-white">
                {NAV_ITEMS.find((i) => i.id === activePage)?.label ?? 'Dashboard'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-50 dark:bg-orange-950/50 border border-orange-200/80 dark:border-orange-800/60 text-xs font-semibold text-orange-700 dark:text-orange-300">
              <Flame className="w-3.5 h-3.5" />
              <span>{streakDays}d Streak</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-xs font-semibold text-blue-700 dark:text-blue-300">
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{daysToExam}d to Exam</span>
            </div>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                aria-label="Reminders & notifications"
              >
                <Bell className="w-4 h-4" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-4 z-40">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Study Reminders
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Daily reminder scheduled for <strong className="font-mono-score">{user.reminder_time}</strong>.
                    Target: <strong>{user.daily_study_minutes} min/day</strong> toward Band{' '}
                    <strong>{user.target_band.toFixed(1)}</strong>.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={requestPush}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Configure Alerts
                    </button>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={onToggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Toggle light/dark mode"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => onNavigate('settings')}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white text-xs font-bold flex items-center justify-center cursor-pointer"
              title={user.name}
            >
              {user.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
