export interface StrategyGuide {
  id: string;
  section: 'Listening' | 'Reading' | 'Writing' | 'Speaking' | 'General';
  title: string;
  targetJump: string;
  summary: string;
  tactics: string[];
  commonPitfall: string;
}

export const IELTS_STRATEGIES: StrategyGuide[] = [
  {
    id: 'strat-tfng',
    section: 'Reading',
    title: 'Mastering True / False / Not Given vs Yes / No / Not Given',
    targetJump: 'Band 6.0 -> Band 7.5+',
    summary: 'Stop relying on memory or general knowledge—evaluate every claim purely as strict logical entailment against one located sentence.',
    tactics: [
      'Convert the statement into a concrete yes/no question and watch out for extreme qualifiers ("only", "always", "never", "all").',
      'FALSE / NO requires an explicit contradiction in the passage (e.g. "90%" vs "around half").',
      'NOT GIVEN means the topic or noun may appear, yet the specific relationship, motive, or comparison is absent.',
      'Questions follow passage order—anchor Q1 and Q3 first to narrow the search window for Q2.',
    ],
    commonPitfall: 'Marking FALSE simply because a detail feels implausible or is missing from the text.',
  },
  {
    id: 'strat-distractors',
    section: 'Listening',
    title: 'Spotting IELTS Self-Corrections & Distractor Traps',
    targetJump: 'Band 6.0 -> Band 7.5+',
    summary: 'Speakers in Sections 1 and 3 routinely state an initial number, date, or preference and then revise it.',
    tactics: [
      'Listen for pivot markers: "actually", "wait", "was supposed to", "used to be", "rather than", "however".',
      'Predict the exact grammar before audio starts (singular vs plural noun, currency, time, adjective).',
      'In Section 2 maps, anchor yourself on the starting landmark and distinguish "on your left / west" from past-tense history.',
      'Check spelling strictly—double consonants (e.g. Gallagher, paraffin) cost easy marks.',
    ],
    commonPitfall: 'Writing down the first matching word heard and mentally tuning out the rest of the speaker’s turn.',
  },
  {
    id: 'strat-writing-overview',
    section: 'Writing',
    title: 'The Band 7+ Task 1 Overview & Task 2 Thesis Architecture',
    targetJump: 'Band 6.0 -> Band 7.5+',
    summary: 'Examiners cap Task Achievement at Band 5 or 6 when Task 1 lacks a clear overall summary or Task 2 blurs its position.',
    tactics: [
      'In Academic Task 1, place a 2-sentence Overview immediately after the paraphrased introduction—highlighting overall direction and leaders WITHOUT quoting granular numbers yet.',
      'In Task 2, state your exact position in the introduction AND sustain it consistently in topic sentences and the conclusion.',
      'Use one clear central idea per body paragraph supported by a concrete mechanism ("why") and realistic example.',
      'Reserve the final 4 minutes to audit subject-verb agreement, articles, and repeated words.',
    ],
    commonPitfall: 'Listing every single bar/year mechanically in Task 1 instead of grouping trends and making meaningful comparisons.',
  },
  {
    id: 'strat-speaking-fluency',
    section: 'Speaking',
    title: 'Eliminating Fillers & Extending Part 2 / Part 3 Naturally',
    targetJump: 'Band 6.0 -> Band 8.0',
    summary: 'Fluency is judged on smooth forward momentum and natural topic development—not speaking as fast as possible.',
    tactics: [
      'Replace "um / uh / like" pauses with natural discourse markers: "To be honest...", "What stood out most was...", "Looking back...".',
      'Use the 1-minute Part 2 prep window to jot 4 keyword clusters—not full sentences—plus one vivid past story.',
      'In Part 3, follow the A.R.E. pattern: Answer directly -> Reason ("primarily because...") -> Example or Contrast.',
      'Self-correcting occasional slips naturally shows grammatical awareness rather than penalising you heavily.',
    ],
    commonPitfall: 'Giving 10-second answers in Part 3 or reciting memorised idioms unnaturally.',
  },
];

export interface DailyChallengeItem {
  id: string;
  section: 'Reading' | 'Listening' | 'Vocabulary' | 'Writing';
  title: string;
  question: string;
  context: string;
  options: Array<{ key: string; label: string }>;
  correctKey: string;
  explanation: string;
}

export const DAILY_CHALLENGES: DailyChallengeItem[] = [
  {
    id: 'dc-1',
    section: 'Reading',
    title: 'TFNG Precision Trap',
    context: 'Passage excerpt: "While municipal rebates lifted rooftop solar installations in 2024, researchers have not yet established whether lower electricity bills led households to run air conditioners longer."',
    question: 'Statement: "Household solar rebates caused families to use air conditioning more frequently."',
    options: [
      { key: 'TRUE', label: 'TRUE' },
      { key: 'FALSE', label: 'FALSE' },
      { key: 'NOT GIVEN', label: 'NOT GIVEN' },
    ],
    correctKey: 'NOT GIVEN',
    explanation: 'The text explicitly says researchers "have not yet established" whether this causal link occurred, so it is NOT GIVEN.',
  },
  {
    id: 'dc-2',
    section: 'Vocabulary',
    title: 'Band 8.0 Academic Collocation',
    context: 'Essay sentence: "Expanding affordable suburban rail can ______ severe housing pressure inside metropolitan cores."',
    question: 'Which verb collocates most accurately and naturally in formal Academic Writing?',
    options: [
      { key: 'A', label: 'alleviate' },
      { key: 'B', label: 'exacerbate' },
      { key: 'C', label: 'aggravate' },
      { key: 'D', label: 'proliferate' },
    ],
    correctKey: 'A',
    explanation: '"Alleviate pressure" means to reduce severe pressure. B and C mean to make worse; D is intransitive.',
  },
  {
    id: 'dc-3',
    section: 'Listening',
    title: 'Self-Correction Distractor Check',
    context: 'Audio excerpt: "Our shuttle usually departs from Bay 4, though because of resurfacing work this fortnight you’ll catch it at Bay 9—no, sorry, Bay 9 is for airport coaches; regional buses are using Bay 12."',
    question: 'From which bay do regional buses depart during the resurfacing work?',
    options: [
      { key: 'Bay 4', label: 'Bay 4' },
      { key: 'Bay 9', label: 'Bay 9' },
      { key: 'Bay 12', label: 'Bay 12' },
    ],
    correctKey: 'Bay 12',
    explanation: 'Bay 4 is the usual bay; Bay 9 is immediately corrected ("no, sorry"); Bay 12 is the final confirmed answer.',
  },
];
