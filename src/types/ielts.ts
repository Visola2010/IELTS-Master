export type NavSectionId =
  | 'dashboard'
  | 'mock-tests'
  | 'listening'
  | 'reading'
  | 'writing'
  | 'speaking'
  | 'latest'
  | 'study-plan'
  | 'vocabulary'
  | 'analytics'
  | 'mistakes'
  | 'tools'
  | 'settings';

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  current_band: number;
  target_band: number;
  exam_date: string;
  exam_type: 'academic' | 'general';
  english_level: string;
  daily_study_minutes: number;
  weakest_section: string;
  reminder_time: string;
  email_reminders: number;
  push_reminders: number;
  weekly_report_enabled: number;
  theme: 'light' | 'dark';
  onboarding_completed: number;
  created_at: string;
}

export interface AiConfigStatus {
  configured: boolean;
  provider: 'gemini' | 'openai';
  model: string;
  source: 'user' | 'env' | 'none';
  envGeminiAvailable: boolean;
  envOpenAiAvailable: boolean;
  instructions: string;
}

export interface DashboardData {
  welcomeName: string;
  estimatedOverall: number;
  targetBand: number;
  overallProgressPct: number;
  sectionScores: {
    listening: number;
    reading: number;
    writing: number;
    speaking: number;
  };
  weeklyStats: Array<{ date: string; label: string; minutes: number }>;
  weeklyTotalMinutes: number;
  todayMinutes: number;
  dailyGoalMinutes: number;
  streakDays: number;
  completedMockTests: number;
  upcomingSessions: Array<{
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
  }>;
  dailyRecommendations: Array<{
    id: string;
    title: string;
    reason: string;
    targetPage: NavSectionId;
    durationMin: number;
  }>;
  weaknesses: Array<{
    area: string;
    section: string;
    advice: string;
    priority: 'High' | 'Medium';
  }>;
  daysToExam: number;
  examDate: string;
  scoreHistory: Array<{ date: string; label: string; band: number; section: string }>;
  dailyVocab: {
    id: string;
    word: string;
    phonetic: string;
    partOfSpeech: string;
    definition: string;
    example: string;
    synonyms: string[];
    collocations: string[];
  };
  dailyChallenge: {
    id: string;
    section: string;
    title: string;
    context: string;
    question: string;
    options: Array<{ key: string; label: string }>;
    correctKey: string;
    explanation: string;
    completed: boolean;
    userAnswer: string | null;
    isCorrect: boolean | null;
  };
  vocabCount: number;
  dueFlashcards: number;
  unmasteredMistakes: number;
}
