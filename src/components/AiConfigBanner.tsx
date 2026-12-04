import React from 'react';
import { KeyRound, ArrowRight, Sparkles } from 'lucide-react';
import type { AiConfigStatus, NavSectionId } from '../types/ielts';

export function AiConfigBanner({
  aiStatus,
  onNavigate,
  featureName = 'Live AI Evaluation',
}: {
  aiStatus: AiConfigStatus | null;
  onNavigate: (page: NavSectionId) => void;
  featureName?: string;
}) {
  if (aiStatus?.configured) return null;

  return (
    <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 dark:border-amber-700/60 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 shrink-0">
          <KeyRound className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {featureName} Requires an AI API Key
          </h4>
          <p className="text-xs text-amber-800 dark:text-amber-200/90 mt-1 leading-relaxed">
            This platform never generates fake AI scores. Connect a <strong>Google Gemini API key</strong> or{' '}
            <strong>OpenAI API key</strong> in Settings (or in server <code className="px-1 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900">.env</code>) to run real examiner grading, AI Writing Coach, and audio transcription.
          </p>
        </div>
      </div>
      <button
        onClick={() => onNavigate('settings')}
        className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold transition-colors cursor-pointer"
      >
        Connect AI Key
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
