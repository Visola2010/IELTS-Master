export type WritingTaskType = 'academic_t1' | 'gt_t1' | 't2';

export interface WritingChartData {
  kind: 'bar' | 'line' | 'table';
  title: string;
  unit: string;
  labels: string[];
  series: Array<{ name: string; values: number[]; color: string }>;
}

export interface WritingPrompt {
  id: string;
  taskType: WritingTaskType;
  taskLabel: string;
  title: string;
  topic: string;
  difficulty: 'Band 6.0-7.0' | 'Band 7.0-8.5';
  minWords: number;
  recommendedMinutes: number;
  promptText: string;
  chartData?: WritingChartData;
  planningOutline: {
    paragraph1: string;
    paragraph2: string;
    paragraph3: string;
    paragraph4?: string;
    keyLexis: string[];
  };
  sampleBand8Answer: string;
}

export const WRITING_PROMPTS: WritingPrompt[] = [
  {
    id: 'wt1-acad-energy',
    taskType: 'academic_t1',
    taskLabel: 'Academic Task 1 (Line/Bar Comparison)',
    title: 'Household Renewable Electricity Adoption (2015–2025)',
    topic: 'Energy & Demographics',
    difficulty: 'Band 7.0-8.5',
    minWords: 150,
    recommendedMinutes: 20,
    promptText:
      'The chart below shows the percentage of households using rooftop solar power across four European countries in 2015, 2020, and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    chartData: {
      kind: 'bar',
      title: 'Share of Households with Rooftop Solar (%)',
      unit: '%',
      labels: ['Netherlands', 'Germany', 'Spain', 'Poland'],
      series: [
        { name: '2015', values: [6, 11, 3, 1], color: '#94a3b8' },
        { name: '2020', values: [18, 19, 9, 8], color: '#3b82f6' },
        { name: '2025', values: [34, 29, 22, 24], color: '#7c3aed' },
      ],
    },
    planningOutline: {
      paragraph1: 'Paraphrase the chart description: four European nations, rooftop solar adoption across 2015, 2020, and 2025.',
      paragraph2: 'Overview (CRITICAL for Band 7+): Universal upward trajectory across all four nations; Netherlands surged to lead by 2025 while Poland recorded the sharpest relative jump from near-zero.',
      paragraph3: 'Body 1 (Early leaders): Contrast Germany (11% -> 29%) and Netherlands (6% -> 34%, overtaking Germany after 2020).',
      paragraph4: 'Body 2 (Rapid catch-up): Detail Poland (1% -> 24%) surpassing Spain (3% -> 22%) by 2025.',
      keyLexis: ['upward trajectory', 'overtook', 'exponential growth', 'modest baseline', 'converged'],
    },
    sampleBand8Answer: `The bar chart compares the proportion of households equipped with rooftop solar panels in the Netherlands, Germany, Spain, and Poland across three benchmark years: 2015, 2020, and 2025.

Overall, residential solar adoption expanded substantially in every surveyed country over the ten-year period. While Germany began with the highest penetration in 2015, the Netherlands experienced the steepest absolute growth to become the clear leader by 2025, and Poland overtook Spain in the final five years.

In 2015, Germany led at 11% of households, nearly double the Dutch figure of 6%. Over the subsequent decade, however, German adoption rose steadily to 19% in 2020 and 29% in 2025, whereas the Netherlands accelerated sharply—tripling to 18% by 2020 before surging to 34% in 2025.

Meanwhile, Spain and Poland started from minimal baselines in 2015 at 3% and 1% respectively. Both remained below 10% in 2020 (9% in Spain and 8% in Poland), yet rapid expansion thereafter lifted Poland to 24% in 2025, slightly ahead of Spain at 22%.`,
  },
  {
    id: 'wt1-acad-commute',
    taskType: 'academic_t1',
    taskLabel: 'Academic Task 1 (Data Table)',
    title: 'University Campus Travel Modes & Satisfaction',
    topic: 'Transport & Education',
    difficulty: 'Band 6.0-7.0',
    minWords: 150,
    recommendedMinutes: 20,
    promptText:
      'The chart compares student commuting modes at Northbridge University in 2014 and 2024 (percentage of daily trips). Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    chartData: {
      kind: 'bar',
      title: 'Student Daily Commute Mode Share (%)',
      unit: '%',
      labels: ['Public Bus', 'Bicycle / E-Bike', 'Private Car', 'Walking'],
      series: [
        { name: '2014', values: [38, 14, 28, 20], color: '#3b82f6' },
        { name: '2024', values: [34, 31, 12, 23], color: '#7c3aed' },
      ],
    },
    planningOutline: {
      paragraph1: 'Paraphrase prompt: student transport shares at Northbridge University in 2014 vs 2024.',
      paragraph2: 'Overview: Clear shift away from private cars toward cycling, while public buses remained the single largest mode in both years.',
      paragraph3: 'Body 1: Cycling more than doubled (14% to 31%) while private car commuting fell by more than half (28% to 12%).',
      paragraph4: 'Body 2: Public bus dipped slightly (38% to 34%) and walking edged upward (20% to 23%).',
      keyLexis: ['modal shift', 'more than doubled', 'plummeted', 'remained predominant', 'marginal increase'],
    },
    sampleBand8Answer: `The grouped bar chart illustrates changes in how Northbridge University students travelled to campus daily in 2014 and 2024.

Overall, a pronounced shift away from private motoring toward active transport occurred over the decade. Cycling recorded the sharpest expansion, whereas private car usage fell by more than half; nevertheless, public buses retained the largest share of journeys in both years.

Specifically, bicycle and e-bike trips more than doubled from 14% in 2014 to 31% in 2024, nearly matching the dominant bus share. Conversely, commuting by private car dropped sharply from 28%—the second most common mode in 2014—to just 12% ten years later.

More modest adjustments took place among the remaining modes. Public bus travel edged down slightly from 38% to 34%, while walking experienced a minor gain from 20% to 23%, reinforcing the broader decline in car dependency.`,
  },
  {
    id: 'wt1-gt-workspace',
    taskType: 'gt_t1',
    taskLabel: 'General Training Task 1 (Formal Letter)',
    title: 'Requesting Flexible Hybrid Hours from Your Manager',
    topic: 'Workplace Communication',
    difficulty: 'Band 6.0-7.0',
    minWords: 150,
    recommendedMinutes: 20,
    promptText:
      'You have been commuting 90 minutes each way to your office and believe working remotely two days a week would improve your productivity. Write a formal letter to your line manager. In your letter:\n• explain why the current commute is affecting your routine\n• outline how a two-day hybrid arrangement would work\n• reassure your manager about team communication and deadlines.',
    planningOutline: {
      paragraph1: 'Opening & purpose: State clearly why you are writing (propose a two-day remote trial).',
      paragraph2: 'Bullet 1: Describe the 90-minute commute fatigue politely without sounding complaining.',
      paragraph3: 'Bullet 2 & 3: Propose Tuesday/Thursday WFH, core availability hours, daily stand-up sync, and 6-week trial review.',
      keyLexis: ['formal request', 'pilot arrangement', 'uninterrupted focus', 'core office hours', 'seamless collaboration'],
    },
    sampleBand8Answer: `Dear Ms. Henderson,

I am writing to propose a trial hybrid working arrangement under which I would work from home on Tuesdays and Thursdays while continuing to attend the office on Mondays, Wednesdays, and Fridays.

Over the past year, regional rail disruptions have extended my daily commute to roughly ninety minutes each way. Although I remain fully committed to my role, spending three hours in transit each day leaves less time for uninterrupted analytical tasks and increases fatigue during peak project weeks.

Under a two-day remote schedule, I would dedicate home-working days to deep-focus deliverables such as quarterly financial audits and client documentation, while scheduling in-person workshops and mentoring sessions on my three office days. To ensure seamless collaboration, I will remain continuously reachable via Teams during core hours, attend every morning stand-up by video, and maintain all current submission deadlines.

I would welcome a six-week pilot period after which we can review measurable output together. Thank you for considering this request.

Yours sincerely,
Alex Mercer`,
  },
  {
    id: 'wt2-remote-work',
    taskType: 't2',
    taskLabel: 'Writing Task 2 (Advantages vs Disadvantages)',
    title: 'Remote Work & Urban Infrastructure',
    topic: 'Work & Cities',
    difficulty: 'Band 7.0-8.5',
    minWords: 250,
    recommendedMinutes: 40,
    promptText:
      'In many countries, a growing proportion of the workforce now works remotely from home rather than commuting to city-centre offices. Do the advantages of this trend outweigh the disadvantages?',
    planningOutline: {
      paragraph1: 'Introduction: Paraphrase the rise of remote work + clear thesis stating whether advantages outweigh disadvantages.',
      paragraph2: 'Body 1 (Drawbacks acknowledged): Team isolation for junior staff and reduced footfall for downtown hospitality/transit.',
      paragraph3: 'Body 2 (Stronger Advantages): Commute emission cuts, deep-focus productivity, regional economic decentralisation, and work-life retention.',
      paragraph4: 'Conclusion: Reiterate balanced stance—structured hybrid policies solve drawbacks while preserving major societal gains.',
      keyLexis: ['decentralisation', 'spontaneous mentorship', 'commercial footfall', 'emissions abatement', 'net benefit'],
    },
    sampleBand8Answer: `Across many industrialised economies, remote and hybrid work arrangements have shifted from emergency measures to permanent employment norms. While reduced office attendance poses genuine challenges for downtown service economies and early-career mentoring, I contend that the environmental, economic, and personal advantages of this transition substantially outweigh its drawbacks.

Admittedly, emptying city-centre offices carries tangible downsides. Cafés, transit operators, and independent retailers clustered around financial districts rely heavily on weekday commuter footfall, and prolonged declines in occupancy can hollow out urban vitality. Furthermore, junior employees working solely from bedrooms often miss the informal osmosis of sitting beside experienced colleagues, which can slow professional onboarding and weaken organisational cohesion.

Nevertheless, the structural benefits of reduced commuting are far more consequential. First, eliminating millions of daily car and rail journeys directly curtails transport-related greenhouse gas emissions and eases peak-hour road congestion, benefiting even essential workers who cannot work remotely. Second, decoupling high-skilled employment from expensive metropolitan cores allows talented professionals to settle in smaller towns, revitalising regional housing markets and reducing acute urban housing inflation. On an individual level, reclaiming two hours daily from transit consistently lowers burnout and enables working parents to remain in full-time careers.

Crucially, most drawbacks stem from rigid, all-or-nothing remote mandates rather than flexibility itself. Organisations adopting balanced hybrid schedules—anchoring two or three collaborative office days alongside remote deep-work days—preserve mentorship while retaining lower emissions and broader geographic opportunity. Consequently, the shift away from mandatory daily commuting represents a clear net gain for modern societies.`,
  },
  {
    id: 'wt2-ai-education',
    taskType: 't2',
    taskLabel: 'Writing Task 2 (Discuss Both Views + Opinion)',
    title: 'Generative AI in University Assessments',
    topic: 'Education & Technology',
    difficulty: 'Band 7.0-8.5',
    minWords: 250,
    recommendedMinutes: 40,
    promptText:
      'Some educators argue that universities should ban generative AI tools from student coursework to protect critical thinking. Others believe institutions should integrate AI literacy into every degree programme. Discuss both views and give your own opinion.',
    planningOutline: {
      paragraph1: 'Introduction: Frame debate around AI in higher education + clear personal stance (integrate responsibly while redesigning assessment).',
      paragraph2: 'Body 1 (View A — Ban/Restrict): Cognitive offloading risk, plagiarism, superficial mastery if students outsource drafting.',
      paragraph3: 'Body 2 (View B + Opinion): Prohibition is unenforceable; modern workplaces require critical auditing of AI outputs, paired with oral vivas/in-class exams.',
      paragraph4: 'Conclusion: Synthesise both concerns—teach AI literacy while verifying independent reasoning.',
      keyLexis: ['cognitive offloading', 'unenforceable prohibition', 'academic integrity', 'algorithmic literacy', 'authentic assessment'],
    },
    sampleBand8Answer: `The rapid proliferation of generative artificial intelligence has sparked fierce debate across higher education. While some academics advocate prohibiting these tools in coursework to safeguard independent reasoning, others contend that universities must embed AI fluency across the curriculum. In my view, outright bans are both impractical and shortsighted; instead, institutions should teach critical AI literacy while redesigning assessments to verify genuine comprehension.

Those favouring strict bans raise legitimate pedagogical concerns. Writing an essay from scratch forces students to wrestle with conflicting evidence, structure logical transitions, and uncover gaps in their own understanding. If undergraduates habitually outsource outlining and drafting to language models, they risk "cognitive offloading"—producing polished prose without developing analytical depth. Moreover, automated detection software remains notoriously unreliable, frequently flagging non-native English writers falsely while missing subtly edited AI text.

Conversely, proponents of integration argue that universities exist to prepare graduates for an evolving labour market in which AI co-pilots are already standard in law, medicine, and software engineering. Banning such tools on campus creates an artificial disconnect between academic tasks and workplace reality. When guided effectively, students can use AI as a Socratic tutor—testing counterarguments, critiquing biased summaries, and auditing citations—activities that sharpen rather than replace critical judgement.

The most coherent path forward combines AI literacy with assessment reform. Universities can permit transparent AI assistance for brainstorming while relying on oral examinations, supervised problem-solving, and process portfolios to grade true mastery. By doing so, educators uphold academic rigour without ignoring technological reality.`,
  },
];
