import React, { useEffect, useState } from 'react';
import { Library, Volume2, BookmarkPlus, RotateCw, Check, X, Plus, Brain } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { speakSingleWord } from '../lib/speechEngine';
import { useToast } from '../components/Toast';

interface VocabItem {
  id: number;
  collection_id: number | null;
  word: string;
  phonetic: string;
  part_of_speech: string;
  definition: string;
  example: string;
  synonyms: string[];
  collocations: string[];
  topic: string;
  srs_box: number;
  next_review_at: string;
}

interface CuratedEntry {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  category: string;
  bandLevel: string;
  definition: string;
  example: string;
  synonyms: string[];
  paraphrases: string[];
  collocations: string[];
}

export function VocabularyPage({ onUpdated }: { onUpdated?: () => void }) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'flashcards' | 'library' | 'explore' | 'quiz'>('flashcards');
  const [items, setItems] = useState<VocabItem[]>([]);
  const [curated, setCurated] = useState<CuratedEntry[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Flashcard state
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizAnswered, setQuizAnswered] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);

  // Add custom word
  const [newWord, setNewWord] = useState('');
  const [newDef, setNewDef] = useState('');
  const [newExample, setNewExample] = useState('');

  const loadVocab = async () => {
    const [iData, cData] = await Promise.all([
      apiFetch<{ items: VocabItem[] }>('/api/vocab/items'),
      apiFetch<{ curated: CuratedEntry[] }>('/api/vocab/curated'),
    ]);
    setItems(iData.items);
    setCurated(cData.curated);
  };

  useEffect(() => {
    loadVocab().catch(() => showToast('Failed to load Vocabulary Builder', 'error'));
  }, []);

  const dueCards = items.filter((i) => new Date(i.next_review_at).getTime() <= Date.now());
  const activeDeck = dueCards.length > 0 ? dueCards : items;
  const currentCard = activeDeck[cardIdx % Math.max(1, activeDeck.length)];

  const reviewCard = async (recalled: boolean) => {
    if (!currentCard) return;
    try {
      const res = await apiFetch<{ intervalDays: number }>(`/api/vocab/items/${currentCard.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ recalled }),
      });
      setFlipped(false);
      setCardIdx((i) => i + 1);
      await loadVocab();
      onUpdated?.();
      showToast(
        recalled ? `Mastery increased! Next review in ${res.intervalDays}d` : 'Reset to Box 1 for tomorrow',
        recalled ? 'success' : 'info'
      );
    } catch {
      showToast('Failed to record review', 'error');
    }
  };

  const saveCurated = async (c: CuratedEntry) => {
    try {
      const res = await apiFetch<{ alreadySaved?: boolean }>('/api/vocab/items', {
        method: 'POST',
        body: JSON.stringify({
          word: c.word,
          phonetic: c.phonetic,
          partOfSpeech: c.partOfSpeech,
          definition: c.definition,
          example: c.example,
          synonyms: c.synonyms,
          collocations: c.collocations,
          topic: c.category,
          source: 'built_in',
        }),
      });
      await loadVocab();
      onUpdated?.();
      showToast(res.alreadySaved ? `"${c.word}" already in your deck.` : `Added "${c.word}" to your flashcards!`, 'success');
    } catch {
      showToast('Failed to save word', 'error');
    }
  };

  const addCustomWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim() || !newDef.trim()) return;
    try {
      await apiFetch('/api/vocab/items', {
        method: 'POST',
        body: JSON.stringify({
          word: newWord.trim(),
          definition: newDef.trim(),
          example: newExample.trim(),
          topic: 'Personal',
          source: 'custom',
        }),
      });
      setNewWord('');
      setNewDef('');
      setNewExample('');
      await loadVocab();
      onUpdated?.();
      showToast('Custom word added to your collection!', 'success');
    } catch {
      showToast('Could not add word', 'error');
    }
  };

  const categories = ['All', ...Array.from(new Set(curated.map((c) => c.category)))];
  const visibleCurated = curated.filter((c) => categoryFilter === 'All' || c.category === categoryFilter);

  const quizSource = curated[quizIdx % Math.max(1, curated.length)];
  const quizOptions = curated
    .slice(0, 4)
    .map((c) => c.word)
    .includes(quizSource?.word)
    ? curated.slice(0, 4)
    : [quizSource, ...curated.slice(0, 3)].filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">IELTS Vocabulary Builder & Spaced Repetition</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Academic lexis, collocations, idioms, phrasal verbs, audio pronunciation, and active recall flashcards.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'flashcards', label: `Spaced Repetition (${dueCards.length} due)` },
          { id: 'explore', label: 'Band 7.5–8.5 Bank' },
          { id: 'library', label: `My Collection (${items.length})` },
          { id: 'quiz', label: 'Vocabulary Quiz' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === t.id
                ? 'bg-[#0B162C] dark:bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'flashcards' && (
        <div className="max-w-xl mx-auto">
          {!currentCard ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <Library className="w-8 h-8 text-blue-500 mx-auto mb-2" />
              <div className="font-bold">Your flashcard deck is empty</div>
              <p className="text-xs text-slate-500 mt-1">Add words from the Band 7.5–8.5 Bank or from Reading/Listening passages.</p>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-md space-y-6">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>SRS Box {currentCard.srs_box}/5 · {currentCard.topic}</span>
                <button
                  onClick={() => speakSingleWord(currentCard.word)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 font-semibold cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Pronounce
                </button>
              </div>

              <div
                onClick={() => setFlipped((f) => !f)}
                className="min-h-[180px] flex flex-col items-center justify-center text-center cursor-pointer select-none py-4"
              >
                <h2 className="text-3xl font-bold text-slate-900 dark:text-white">{currentCard.word}</h2>
                <div className="text-xs font-mono-score text-slate-400 mt-1">
                  {currentCard.phonetic} · {currentCard.part_of_speech}
                </div>

                {flipped ? (
                  <div className="mt-5 space-y-2 text-sm max-w-md">
                    <p className="text-slate-700 dark:text-slate-200 font-medium">{currentCard.definition}</p>
                    {currentCard.example && (
                      <p className="text-xs italic text-slate-500">“{currentCard.example}”</p>
                    )}
                    {currentCard.synonyms.length > 0 && (
                      <div className="text-xs text-violet-600 dark:text-violet-400">
                        Synonyms: {currentCard.synonyms.join(', ')}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-6 inline-flex items-center gap-1.5 text-xs text-blue-600 font-semibold">
                    <RotateCw className="w-3.5 h-3.5" />
                    Click card to reveal meaning & collocations
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => reviewCard(false)}
                  className="py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  Needs Practice (Box 1)
                </button>
                <button
                  onClick={() => reviewCard(true)}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Recalled Easily
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'explore' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCategoryFilter(c)}
                className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                  categoryFilter === c
                    ? 'bg-violet-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {visibleCurated.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-slate-900 dark:text-white">{c.word}</span>
                      <span className="text-xs font-mono-score text-slate-400">{c.phonetic}</span>
                    </div>
                    <div className="text-[11px] text-violet-600 dark:text-violet-400 font-semibold">
                      {c.category} · {c.partOfSpeech} · {c.bandLevel}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => speakSingleWord(c.word)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4 text-blue-600" />
                    </button>
                    <button
                      onClick={() => saveCurated(c)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">{c.definition}</p>
                <p className="text-xs italic text-slate-500">“{c.example}”</p>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {c.collocations.map((col) => (
                    <span key={col} className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'library' && (
        <div className="space-y-5">
          <form
            onSubmit={addCustomWord}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid sm:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="New word / collocation"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={newDef}
              onChange={(e) => setNewDef(e.target.value)}
              placeholder="Clear definition"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newExample}
              onChange={(e) => setNewExample(e.target.value)}
              placeholder="Example sentence (optional)"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#0B162C] dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer py-2"
            >
              <Plus className="w-4 h-4" />
              Save Word
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((it) => (
              <div key={it.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{it.word}</span>
                  <span className="text-[10px] font-mono-score px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                    Box {it.srs_box}/5
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{it.definition}</p>
                <div className="text-[11px] text-slate-400">{it.topic}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'quiz' && quizSource && (
        <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-bold text-violet-600">
              <Brain className="w-4 h-4" />
              IELTS Lexical Quiz
            </span>
            <span className="font-mono-score">Score: {quizScore}</span>
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            Which IELTS vocabulary item matches: <em>“{quizSource.definition}”</em>?
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {quizOptions.map((opt) => {
              const isChosen = quizAnswered === opt.word;
              const isRight = opt.word === quizSource.word;
              return (
                <button
                  key={opt.id}
                  disabled={Boolean(quizAnswered)}
                  onClick={() => {
                    setQuizAnswered(opt.word);
                    if (isRight) setQuizScore((s) => s + 1);
                  }}
                  className={`p-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    quizAnswered
                      ? isRight
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700'
                        : isChosen
                          ? 'border-rose-500 bg-rose-50 text-rose-700'
                          : 'border-slate-200 dark:border-slate-800 opacity-60'
                      : 'border-slate-200 dark:border-slate-700 hover:border-blue-500'
                  }`}
                >
                  {opt.word}
                </button>
              );
            })}
          </div>
          {quizAnswered && (
            <button
              onClick={() => {
                setQuizAnswered(null);
                setQuizIdx((i) => i + 1);
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              Next Question →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
