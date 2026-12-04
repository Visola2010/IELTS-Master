export type LatestSourceType = 'reported' | 'predicted' | 'ai_practice';

export interface LatestQuestionItem {
  id: string;
  month: string;
  year: number;
  examType: 'academic' | 'general' | 'both';
  section: 'Speaking Part 1' | 'Speaking Part 2' | 'Speaking Part 3' | 'Writing Task 1' | 'Writing Task 2' | 'Reading' | 'Listening';
  topic: string;
  difficulty: 'Band 6.0-7.0' | 'Band 7.0-8.0' | 'Band 8.0+';
  sourceType: LatestSourceType;
  frequencyScore: number; // 1-100 recurring index
  title: string;
  prompt: string;
  bullets?: string[];
  keyIdeas: string[];
  band8Vocab: string[];
}

export const LATEST_QUESTIONS: LatestQuestionItem[] = [
  {
    id: 'lq-2026-11-sp2-cafe',
    month: 'November',
    year: 2026,
    examType: 'both',
    section: 'Speaking Part 2',
    topic: 'Places & Urban Life',
    difficulty: 'Band 7.0-8.0',
    sourceType: 'reported',
    frequencyScore: 92,
    title: 'A Place Where You Enjoy Reading or Studying',
    prompt: 'Describe a library, café, or public space where you enjoy reading or studying.',
    bullets: [
      'where it is located',
      'what the atmosphere and seating are like',
      'what you usually accomplish there',
      'and explain why it helps you focus better than staying at home.',
    ],
    keyIdeas: ['ambient acoustic balance', 'ergonomic lighting', 'psychological boundary between rest and deep work'],
    band8Vocab: ['conducive to focus', 'uncluttered ambience', 'minimal distractions'],
  },
  {
    id: 'lq-2026-11-sp3-work',
    month: 'November',
    year: 2026,
    examType: 'both',
    section: 'Speaking Part 3',
    topic: 'Technology & Attention',
    difficulty: 'Band 8.0+',
    sourceType: 'reported',
    frequencyScore: 88,
    title: 'Short-Form Video & Sustained Concentration',
    prompt: 'Do short-form video platforms reduce young people’s patience for long-form reading or complex study? How can schools adapt?',
    keyIdeas: ['dopamine feedback loops', 'deep-reading stamina', 'structured offline seminars'],
    band8Vocab: ['fragmented attention', 'cognitive endurance', 'deliberate offline intervals'],
  },
  {
    id: 'lq-2026-11-wt2-housing',
    month: 'November',
    year: 2026,
    examType: 'academic',
    section: 'Writing Task 2',
    topic: 'Urban Housing & Policy',
    difficulty: 'Band 7.0-8.0',
    sourceType: 'reported',
    frequencyScore: 94,
    title: 'Converting Unused Commercial Offices into Housing',
    prompt:
      'Many major cities have surplus office buildings alongside acute shortages of affordable housing. Should local governments subsidise converting commercial towers into apartments, or build new suburban districts instead?',
    keyIdeas: ['adaptive reuse vs greenfield sprawl', 'existing transit infrastructure', 'plumbing & daylight retrofitting costs'],
    band8Vocab: ['adaptive reuse', 'urban infill', 'retrofitting constraints', 'transit-oriented density'],
  },
  {
    id: 'lq-2026-12-wt2-ai-hiring',
    month: 'December',
    year: 2026,
    examType: 'both',
    section: 'Writing Task 2',
    topic: 'AI & Employment',
    difficulty: 'Band 8.0+',
    sourceType: 'predicted',
    frequencyScore: 85,
    title: 'Automated Resume Screening & Algorithmic Fairness',
    prompt:
      'Large employers increasingly rely on automated software to screen job applications before human interviews. Do the efficiency gains of this practice outweigh the risks of unfair bias?',
    keyIdeas: ['high-volume triage speed', 'historical training-data bias', 'transparent human-in-the-loop audits'],
    band8Vocab: ['algorithmic opacity', 'structured rubric', 'auditable criteria', 'human oversight'],
  },
  {
    id: 'lq-2026-12-sp1-sleep',
    month: 'December',
    year: 2026,
    examType: 'both',
    section: 'Speaking Part 1',
    topic: 'Health & Lifestyle',
    difficulty: 'Band 6.0-7.0',
    sourceType: 'reported',
    frequencyScore: 81,
    title: 'Sleep Schedules & Screen Curfews',
    prompt: 'How many hours of sleep do you usually need to feel sharp? Do you ever use screens right before bed?',
    keyIdeas: ['consistent wake times', 'blue-light dimming', 'weekend catch-up sleep'],
    band8Vocab: ['circadian rhythm', 'wind-down routine', 'sleep hygiene'],
  },
  {
    id: 'lq-2026-11-wt1-grid',
    month: 'November',
    year: 2026,
    examType: 'academic',
    section: 'Writing Task 1',
    topic: 'Energy & Engineering',
    difficulty: 'Band 7.0-8.0',
    sourceType: 'predicted',
    frequencyScore: 79,
    title: 'Battery Storage vs Pumped-Hydro Capacity (2018–2026)',
    prompt:
      'Compare regional grid-scale energy storage capacity across lithium-ion batteries, pumped hydro, and thermal storage from 2018 to 2026, noting inflection points and dominant shares.',
    keyIdeas: ['legacy dominance of pumped hydro', 'post-2022 surge in grid batteries', 'overtaking trend'],
    band8Vocab: ['utility-scale storage', 'inflection point', 'displaced the long-standing leader'],
  },
  {
    id: 'lq-2026-12-read-rewilding',
    month: 'December',
    year: 2026,
    examType: 'academic',
    section: 'Reading',
    topic: 'Ecology & Rewilding',
    difficulty: 'Band 7.0-8.0',
    sourceType: 'ai_practice',
    frequencyScore: 89,
    title: 'Urban Rewilding & Pollinator Corridors',
    prompt:
      'Frequently tested Reading theme: How replacing manicured municipal lawns with native meadow strips restores wild bee diversity, and why public perception initially resisted "untidy" verges.',
    keyIdeas: ['monoculture turf vs native flora', 'signage framing ("Pollinator Meadow")', 'municipal mowing budget savings'],
    band8Vocab: ['biodiversity corridor', 'aesthetic resistance', 'ecological stewardship'],
  },
  {
    id: 'lq-2026-11-list-museum',
    month: 'November',
    year: 2026,
    examType: 'both',
    section: 'Listening',
    topic: 'Campus & Heritage Tours',
    difficulty: 'Band 6.0-7.0',
    sourceType: 'reported',
    frequencyScore: 86,
    title: 'Section 2 Map & Audio-Guide Distractors',
    prompt:
      'Recurring Section 2 pattern: A curator explains relocated galleries ("moved from the west wing last spring"), seasonal entry rules, and accessible lift routes.',
    keyIdeas: ['past-tense location distractors', 'compass vs left/right orientation', 'synonym shifts (exhibit -> display)'],
    band8Vocab: ['relocated', 'adjacent to', 'temporary refurbishment'],
  },
  {
    id: 'lq-2026-10-gt-wt1-council',
    month: 'October',
    year: 2026,
    examType: 'general',
    section: 'Writing Task 1',
    topic: 'Community & Civic Letters',
    difficulty: 'Band 6.0-7.0',
    sourceType: 'reported',
    frequencyScore: 83,
    title: 'Letter to Local Council About Unsafe Cycle Junction',
    prompt:
      'Write to your local council regarding poor lighting and faded lane markings at a busy neighbourhood roundabout, describing a recent near-miss and proposing practical improvements.',
    keyIdeas: ['formal register ("Dear Sir or Madam / Transport Officer")', 'specific safety incident', 'cost-effective LED & paint fixes'],
    band8Vocab: ['hazardous visibility', 'remedial road markings', 'prompt attention'],
  },
];
