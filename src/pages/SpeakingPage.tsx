import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Play,
  Shuffle,
  Clock,
  Sparkles,
  FileAudio,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { apiFetch, ApiError, fetchAuthorizedBlobUrl, getAuthToken } from '../lib/api';
import { speakSingleWord } from '../lib/speechEngine';
import { AiConfigBanner } from '../components/AiConfigBanner';
import { useToast } from '../components/Toast';
import type { AiConfigStatus, NavSectionId } from '../types/ielts';

interface Part1Topic {
  id: string;
  topic: string;
  questions: string[];
}

interface CueCard {
  id: string;
  topic: string;
  prompt: string;
  bullets: string[];
  part3Questions: string[];
}

interface RecordingItem {
  id: number;
  part: string;
  topic: string;
  prompt_text: string;
  duration_sec: number;
  transcript: string;
  audioUrl: string;
  band_overall: number | null;
  localMetrics: {
    wordCount: number;
    wpm: number;
    totalFillers: number;
    fillers: Array<{ word: string; count: number }>;
    repeatedWords: Array<{ word: string; count: number }>;
  };
  evaluation: {
    overallBand?: number;
    criteria?: {
      fluencyCoherence?: { score: number; feedback: string };
      lexicalResource?: { score: number; feedback: string };
      grammaticalRange?: { score: number; feedback: string };
      pronunciation?: { score: number; feedback: string };
    };
    fillerWordAnalysis?: string;
    repetitionAnalysis?: string;
    fluencyAnalysis?: string;
    pronunciationFeedback?: string;
    vocabularySuggestions?: Array<{ used: string; better: string; example: string }>;
    grammarCorrections?: Array<{ original: string; corrected: string; explanation: string }>;
    recommendations?: string[];
  };
  created_at: string;
}

export function SpeakingPage({
  aiStatus,
  onNavigate,
  onUpdated,
}: {
  aiStatus: AiConfigStatus | null;
  onNavigate: (page: NavSectionId) => void;
  onUpdated?: () => void;
}) {
  const { showToast } = useToast();
  const [part, setPart] = useState<'part1' | 'part2' | 'part3'>('part2');
  const [part1Topics, setPart1Topics] = useState<Part1Topic[]>([]);
  const [cueCards, setCueCards] = useState<CueCard[]>([]);
  const [selectedP1Idx, setSelectedP1Idx] = useState(0);
  const [selectedP1QIdx, setSelectedP1QIdx] = useState(0);
  const [selectedCueIdx, setSelectedCueIdx] = useState(0);
  const [selectedP3QIdx, setSelectedP3QIdx] = useState(0);

  // Part 2 timers
  const [prepSec, setPrepSec] = useState(60);
  const [prepRunning, setPrepRunning] = useState(false);

  // Recording state
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [selectedRec, setSelectedRec] = useState<RecordingItem | null>(null);
  const [audioPlaybackUrl, setAudioPlaybackUrl] = useState<string>('');
  const [evaluatingId, setEvaluatingId] = useState<number | null>(null);
  const [transcribingId, setTranscribingId] = useState<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const recSecRef = useRef(0);

  const loadLibrary = async () => {
    const [pData, rData] = await Promise.all([
      apiFetch<{ part1Topics: Part1Topic[]; cueCards: CueCard[] }>('/api/speaking/prompts'),
      apiFetch<{ recordings: RecordingItem[] }>('/api/speaking/recordings'),
    ]);
    setPart1Topics(pData.part1Topics);
    setCueCards(pData.cueCards);
    setRecordings(rData.recordings);
    if (rData.recordings.length > 0 && !selectedRec) {
      selectRecording(rData.recordings[0]);
    }
  };

  useEffect(() => {
    loadLibrary().catch(() => showToast('Failed to load Speaking Lab', 'error'));
    return () => {
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      speechRecRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!prepRunning) return;
    const id = window.setInterval(() => {
      setPrepSec((s) => {
        if (s <= 1) {
          setPrepRunning(false);
          showToast('1-minute preparation complete! Start speaking now.', 'info');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [prepRunning]);

  const currentPromptInfo = (() => {
    if (part === 'part1') {
      const t = part1Topics[selectedP1Idx];
      return {
        topic: t?.topic || 'Everyday Topic',
        prompt: t?.questions[selectedP1QIdx] || '',
      };
    }
    const c = cueCards[selectedCueIdx];
    if (part === 'part2') {
      return {
        topic: c?.topic || 'Cue Card',
        prompt: c ? `${c.prompt}\n• ${c.bullets.join('\n• ')}` : '',
      };
    }
    return {
      topic: `${c?.topic || 'Discussion'} (Part 3)`,
      prompt: c?.part3Questions[selectedP3QIdx] || '',
    };
  })();

  const randomizeQuestion = () => {
    if (part === 'part1' && part1Topics.length) {
      const ti = Math.floor(Math.random() * part1Topics.length);
      setSelectedP1Idx(ti);
      setSelectedP1QIdx(Math.floor(Math.random() * part1Topics[ti].questions.length));
    } else if (cueCards.length) {
      const ci = Math.floor(Math.random() * cueCards.length);
      setSelectedCueIdx(ci);
      setSelectedP3QIdx(Math.floor(Math.random() * cueCards[ci].part3Questions.length));
      setPrepSec(60);
      setPrepRunning(false);
    }
  };

  const selectRecording = async (rec: RecordingItem) => {
    setSelectedRec(rec);
    if (audioPlaybackUrl) URL.revokeObjectURL(audioPlaybackUrl);
    try {
      const blobUrl = await fetchAuthorizedBlobUrl(rec.audioUrl);
      setAudioPlaybackUrl(blobUrl);
    } catch {
      setAudioPlaybackUrl('');
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      setLiveTranscript('');
      setRecSec(0);
      recSecRef.current = 0;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recTimerRef.current) window.clearInterval(recTimerRef.current);
        speechRecRef.current?.stop();

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        await uploadRecording(blob, recorder.mimeType || 'audio/webm');
      };

      // Optional browser live SpeechRecognition transcription
      const SpeechRec = (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
      if (typeof SpeechRec === 'function') {
        try {
          const sr = new (SpeechRec as new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
            start: () => void;
            stop: () => void;
          })();
          sr.continuous = true;
          sr.interimResults = true;
          sr.lang = 'en-US';
          sr.onresult = (ev) => {
            let full = '';
            for (let i = 0; i < ev.results.length; i++) {
              full += ev.results[i][0].transcript + ' ';
            }
            setLiveTranscript(full.trim());
          };
          sr.start();
          speechRecRef.current = sr;
        } catch {
          // ignore if speech recognition blocked
        }
      }

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecording(true);
      recTimerRef.current = window.setInterval(() => {
        recSecRef.current += 1;
        setRecSec(recSecRef.current);
      }, 1000);
    } catch {
      showToast('Microphone access denied or unavailable in this browser.', 'error');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const uploadRecording = async (blob: Blob, mimeType: string) => {
    const form = new FormData();
    form.append('audio', blob, 'speaking.webm');
    form.append('part', part);
    form.append('topic', currentPromptInfo.topic);
    form.append('promptText', currentPromptInfo.prompt);
    form.append('durationSec', String(Math.max(1, recSecRef.current)));
    form.append('transcript', liveTranscript);

    try {
      const token = getAuthToken();
      const resp = await fetch('/api/speaking/recordings', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
        credentials: 'include',
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to save recording');
      await loadLibrary();
      showToast('Speaking recording saved to your private library!', 'success');
      onUpdated?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to upload audio', 'error');
    }
  };

  const transcribeWithAi = async (rec: RecordingItem) => {
    setTranscribingId(rec.id);
    try {
      await apiFetch(`/api/speaking/recordings/${rec.id}/transcribe`, { method: 'POST' });
      await loadLibrary();
      showToast('Audio transcribed accurately!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Transcription failed', 'error');
    } finally {
      setTranscribingId(null);
    }
  };

  const evaluateWithAi = async (rec: RecordingItem, transcriptOverride?: string) => {
    setEvaluatingId(rec.id);
    try {
      await apiFetch(`/api/speaking/recordings/${rec.id}/evaluate`, {
        method: 'POST',
        body: JSON.stringify({ transcript: transcriptOverride ?? rec.transcript }),
      });
      await loadLibrary();
      onUpdated?.();
      showToast('AI Speaking Evaluation complete!', 'success');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') {
        showToast('Connect Gemini or OpenAI API key in Settings to run AI Speaking Evaluation.', 'info');
      } else {
        showToast(err instanceof Error ? err.message : 'Evaluation failed', 'error');
      }
    } finally {
      setEvaluatingId(null);
    }
  };

  const deleteRec = async (id: number) => {
    try {
      await apiFetch(`/api/speaking/recordings/${id}`, { method: 'DELETE' });
      if (selectedRec?.id === id) setSelectedRec(null);
      await loadLibrary();
      showToast('Recording deleted', 'info');
    } catch {
      showToast('Could not delete recording', 'error');
    }
  };

  const currentDetail = recordings.find((r) => r.id === selectedRec?.id) || selectedRec;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">AI Speaking Simulator & Recording Library</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Full Part 1, Part 2 (1-min prep + 2-min talk), and Part 3 practice with microphone recording, speech transcription, and examiner feedback.
        </p>
      </div>

      <AiConfigBanner aiStatus={aiStatus} onNavigate={onNavigate} featureName="AI Speaking Transcription & Grading" />

      {/* Simulator Panel */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {(['part1', 'part2', 'part3'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPart(p)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                    part === p
                      ? 'bg-[#0B162C] dark:bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {p.replace('part', 'Part ')}
                </button>
              ))}
            </div>
            <button
              onClick={randomizeQuestion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Random Question
            </button>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-[#0B162C] to-[#1E1B4B] text-white p-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-blue-200">
              <span className="font-semibold uppercase tracking-wider">{currentPromptInfo.topic}</span>
              <button
                onClick={() => speakSingleWord(currentPromptInfo.prompt)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Hear Examiner
              </button>
            </div>
            <p className="text-base font-medium whitespace-pre-line leading-relaxed">{currentPromptInfo.prompt}</p>

            {part === 'part2' && (
              <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 font-mono-score">
                  <Clock className="w-4 h-4 text-violet-300" />
                  1-Min Prep Timer: <strong>{prepSec}s</strong>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setPrepSec(60);
                      setPrepRunning(true);
                    }}
                    className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
                  >
                    Start 1m Prep
                  </button>
                  <span className="text-slate-300 self-center">Target Talk: 2:00</span>
                </div>
              </div>
            )}
          </div>

          {/* Microphone Recorder */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {!recording ? (
                  <button
                    onClick={startRecording}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                    Record Answer
                  </button>
                ) : (
                  <button
                    onClick={stopRecording}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 text-white text-xs font-bold cursor-pointer animate-pulse"
                  >
                    <Square className="w-4 h-4" />
                    Stop & Save ({Math.floor(recSec / 60)}:{String(recSec % 60).padStart(2, '0')})
                  </button>
                )}
              </div>
              <span className="text-xs font-mono-score text-slate-500">
                {part === 'part2' && recSec > 120 ? '2:00 reached' : `${recSec}s recorded`}
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Live Speech Transcript (auto-captured where supported, or edit/type notes)
              </label>
              <textarea
                rows={3}
                value={liveTranscript}
                onChange={(e) => setLiveTranscript(e.target.value)}
                placeholder="Your spoken words appear here live in Chrome/Edge, or use AI Transcribe after saving..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Right: Selected Recording Playback & AI Evaluation */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
          {!currentDetail ? (
            <div className="py-16 text-center space-y-2">
              <FileAudio className="w-9 h-9 text-blue-500 mx-auto" />
              <div className="text-sm font-bold">Select or Record a Speaking Response</div>
              <p className="text-xs text-slate-500">Your private audio recordings are saved securely and organized by topic and date.</p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-violet-600">
                    {currentDetail.part.toUpperCase()} · {currentDetail.topic}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    Recorded {currentDetail.created_at.slice(0, 16).replace('T', ' ')}
                  </h3>
                </div>
                {currentDetail.band_overall && (
                  <div className="px-3 py-1 rounded-xl bg-blue-600 text-white font-mono-score text-sm font-bold">
                    Band {currentDetail.band_overall.toFixed(1)}
                  </div>
                )}
              </div>

              {audioPlaybackUrl && (
                <audio controls src={audioPlaybackUrl} className="w-full h-10" />
              )}

              {/* Local Deterministic Speech Metrics */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60">
                  <div className="text-slate-400">Pace</div>
                  <div className="font-bold font-mono-score">{currentDetail.localMetrics.wpm || 0} WPM</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60">
                  <div className="text-slate-400">Fillers</div>
                  <div className="font-bold font-mono-score">{currentDetail.localMetrics.totalFillers || 0} detected</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60">
                  <div className="text-slate-400">Duration</div>
                  <div className="font-bold font-mono-score">{currentDetail.duration_sec}s</div>
                </div>
              </div>

              <div className="text-xs">
                <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Transcript</div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 max-h-28 overflow-y-auto">
                  {currentDetail.transcript || 'No transcript yet. Click AI Transcribe below.'}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => transcribeWithAi(currentDetail)}
                  disabled={transcribingId === currentDetail.id}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {transcribingId === currentDetail.id ? 'Transcribing...' : 'AI Transcribe Audio'}
                </button>
                <button
                  onClick={() => evaluateWithAi(currentDetail)}
                  disabled={evaluatingId === currentDetail.id}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {evaluatingId === currentDetail.id ? 'Evaluating...' : 'Evaluate with AI Examiner'}
                </button>
              </div>

              {currentDetail.evaluation?.criteria && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs max-h-64 overflow-y-auto">
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: 'Fluency & Coherence', d: currentDetail.evaluation.criteria.fluencyCoherence },
                      { label: 'Lexical Resource', d: currentDetail.evaluation.criteria.lexicalResource },
                      { label: 'Grammatical Range', d: currentDetail.evaluation.criteria.grammaticalRange },
                      { label: 'Pronunciation', d: currentDetail.evaluation.criteria.pronunciation },
                    ].map((c) => (
                      <div key={c.label} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                        <div className="flex justify-between font-bold">
                          <span>{c.label}</span>
                          <span className="font-mono-score text-blue-600">{c.d?.score}</span>
                        </div>
                        <p className="text-slate-500 mt-1">{c.d?.feedback}</p>
                      </div>
                    ))}
                  </div>
                  <p><strong>Filler Analysis:</strong> {currentDetail.evaluation.fillerWordAnalysis}</p>
                  <p><strong>Fluency Analysis:</strong> {currentDetail.evaluation.fluencyAnalysis}</p>
                  <p><strong>Pronunciation Feedback:</strong> {currentDetail.evaluation.pronunciationFeedback}</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Personal Speaking Recording Library */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Personal Speaking Recording Library</h2>
          <span className="text-xs text-slate-500">{recordings.length} saved recordings</span>
        </div>
        {recordings.length === 0 ? (
          <p className="text-sm text-slate-500 py-3">Record your first Speaking answer above to build your library and track fluency over time.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recordings.map((rec) => (
              <div
                key={rec.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  currentDetail?.id === rec.id
                    ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold uppercase text-violet-600">{rec.part}</span>
                  <span className="font-mono-score font-bold text-blue-600">
                    {rec.band_overall ? `Band ${rec.band_overall.toFixed(1)}` : `${rec.duration_sec}s`}
                  </span>
                </div>
                <div className="font-semibold text-sm mt-1 truncate">{rec.topic}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{rec.created_at.slice(0, 10)}</div>
                <div className="mt-3 flex items-center justify-between">
                  <button
                    onClick={() => selectRecording(rec)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Listen & Review
                  </button>
                  <button
                    onClick={() => deleteRec(rec.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Delete recording"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
