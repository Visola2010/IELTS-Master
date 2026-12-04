import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from './lib/api';
import { ToastProvider, useToast } from './components/Toast';
import { AuthModal } from './components/AuthModal';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { MockTestsPage } from './pages/MockTestsPage';
import { ListeningPage } from './pages/ListeningPage';
import { ReadingPage } from './pages/ReadingPage';
import { WritingPage } from './pages/WritingPage';
import { SpeakingPage } from './pages/SpeakingPage';
import { LatestQuestionsPage } from './pages/LatestQuestionsPage';
import { StudyPlanPage } from './pages/StudyPlanPage';
import { VocabularyPage } from './pages/VocabularyPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { MistakeNotebookPage } from './pages/MistakeNotebookPage';
import { ToolsPage } from './pages/ToolsPage';
import { SettingsPage } from './pages/SettingsPage';
import type { AiConfigStatus, DashboardData, NavSectionId, UserProfile } from './types/ielts';

function AppInner() {
  const { showToast } = useToast();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [aiStatus, setAiStatus] = useState<AiConfigStatus | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [activePage, setActivePage] = useState<NavSectionId>('dashboard');
  const [launchTestId, setLaunchTestId] = useState<string | undefined>(undefined);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('ielts_theme') as 'light' | 'dark') || 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('ielts_theme', theme);
  }, [theme]);

  const loadDashboard = useCallback(async () => {
    try {
      const d = await apiFetch<DashboardData>('/api/dashboard');
      setDashboard(d);
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    apiFetch<{ user: UserProfile; aiStatus: AiConfigStatus }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setAiStatus(res.aiStatus);
        if (res.user.theme === 'dark' || res.user.theme === 'light') {
          setTheme(res.user.theme);
        }
        return loadDashboard();
      })
      .catch(() => {
        setAuthToken(null);
      })
      .finally(() => setCheckingAuth(false));
  }, [loadDashboard]);

  // Daily study reminder watcher (fires browser notification once per day at/after reminder_time if enabled)
  useEffect(() => {
    if (!user || !user.push_reminders) return;
    const checkReminder = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayKey = `ielts_reminded_${now.toISOString().slice(0, 10)}`;
      if (hhmm >= user.reminder_time && !localStorage.getItem(todayKey)) {
        localStorage.setItem(todayKey, '1');
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('IELTS Mastery Daily Study Reminder', {
            body: `Time for your ${user.daily_study_minutes}-minute IELTS session toward Band ${user.target_band.toFixed(1)}!`,
          });
        }
      }
    };
    const id = window.setInterval(checkReminder, 60000);
    return () => window.clearInterval(id);
  }, [user]);

  const handleAuthenticated = (u: UserProfile, ai: AiConfigStatus) => {
    setUser(u);
    setAiStatus(ai);
    if (u.theme === 'dark' || u.theme === 'light') setTheme(u.theme);
    loadDashboard();
  };

  const handleToggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user) {
      try {
        await apiFetch('/api/auth/profile', { method: 'PUT', body: JSON.stringify({ theme: next }) });
      } catch {
        // local state updated anyway
      }
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setDashboard(null);
    showToast('Signed out safely', 'info');
  };

  const handleNavigate = (page: NavSectionId, testId?: string) => {
    setLaunchTestId(testId);
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070D19] text-slate-500 text-sm">
        Loading IELTS Mastery Platform...
      </div>
    );
  }

  if (!user) {
    return <AuthModal onAuthenticated={handleAuthenticated} />;
  }

  return (
    <Layout
      user={user}
      aiStatus={aiStatus}
      activePage={activePage}
      onNavigate={(p) => handleNavigate(p)}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      onLogout={handleLogout}
      daysToExam={dashboard?.daysToExam ?? 30}
      streakDays={dashboard?.streakDays ?? 0}
    >
      {activePage === 'dashboard' && dashboard && (
        <DashboardPage user={user} data={dashboard} onNavigate={(p) => handleNavigate(p)} onRefresh={loadDashboard} />
      )}
      {activePage === 'mock-tests' && (
        <MockTestsPage user={user} onLaunchSection={(sec, testId) => handleNavigate(sec, testId)} />
      )}
      {activePage === 'listening' && (
        <ListeningPage user={user} initialTestId={launchTestId} onCompleted={loadDashboard} />
      )}
      {activePage === 'reading' && (
        <ReadingPage user={user} initialTestId={launchTestId} onCompleted={loadDashboard} />
      )}
      {activePage === 'writing' && (
        <WritingPage aiStatus={aiStatus} onNavigate={(p) => handleNavigate(p)} onUpdated={loadDashboard} />
      )}
      {activePage === 'speaking' && (
        <SpeakingPage aiStatus={aiStatus} onNavigate={(p) => handleNavigate(p)} onUpdated={loadDashboard} />
      )}
      {activePage === 'latest' && (
        <LatestQuestionsPage aiStatus={aiStatus} onNavigate={(p) => handleNavigate(p)} />
      )}
      {activePage === 'study-plan' && <StudyPlanPage user={user} onUpdated={loadDashboard} />}
      {activePage === 'vocabulary' && <VocabularyPage onUpdated={loadDashboard} />}
      {activePage === 'analytics' && <AnalyticsPage user={user} dashboard={dashboard} />}
      {activePage === 'mistakes' && <MistakeNotebookPage onUpdated={loadDashboard} />}
      {activePage === 'tools' && <ToolsPage />}
      {activePage === 'settings' && (
        <SettingsPage
          user={user}
          aiStatus={aiStatus}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onProfileUpdated={(u) => {
            setUser(u);
            loadDashboard();
          }}
          onAiUpdated={(st) => setAiStatus(st)}
        />
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
