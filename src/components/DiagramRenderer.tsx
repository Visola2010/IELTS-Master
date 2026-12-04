import React from 'react';

export function ListeningMapSvg({
  config,
  selectedAnswers,
}: {
  config: {
    title: string;
    subtitle: string;
    landmarks: Array<{ id: string; label: string; x: number; y: number; w: number; h: number; kind: string }>;
    hotspots: Array<{ letter: string; x: number; y: number }>;
  };
  selectedAnswers?: Record<string, string>;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{config.title}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">{config.subtitle}</p>
        </div>
        <div className="text-[11px] font-semibold px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
          N ↑
        </div>
      </div>

      <svg viewBox="0 0 400 325" className="w-full max-w-md mx-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
        {config.landmarks.map((lm) => {
          const fill =
            lm.kind === 'water'
              ? '#bae6fd'
              : lm.kind === 'path'
                ? '#e2e8f0'
                : lm.kind === 'garden'
                  ? '#bbf7d0'
                  : '#cbd5e1';
          return (
            <g key={lm.id}>
              <rect x={lm.x} y={lm.y} width={lm.w} height={lm.h} rx={6} fill={fill} stroke="#94a3b8" strokeWidth="1" />
              <text
                x={lm.x + lm.w / 2}
                y={lm.y + lm.h / 2 + 4}
                textAnchor="middle"
                className="fill-slate-800 text-[10px] font-semibold"
              >
                {lm.label}
              </text>
            </g>
          );
        })}

        {config.hotspots.map((hs) => {
          const isPicked = selectedAnswers && Object.values(selectedAnswers).includes(hs.letter);
          return (
            <g key={hs.letter}>
              <rect
                x={hs.x - 28}
                y={hs.y - 18}
                width={56}
                height={36}
                rx={8}
                fill={isPicked ? '#2563eb' : '#f1f5f9'}
                stroke={isPicked ? '#1d4ed8' : '#64748b'}
                strokeWidth="1.5"
                strokeDasharray={isPicked ? 'none' : '3 2'}
              />
              <text
                x={hs.x}
                y={hs.y + 5}
                textAnchor="middle"
                fill={isPicked ? '#ffffff' : '#0f172a'}
                className="text-sm font-bold font-mono-score"
              >
                {hs.letter}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ReadingMycorrhizalDiagram({
  title,
  caption,
}: {
  title: string;
  caption: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 my-4">
      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{caption}</p>
      <svg viewBox="0 0 420 245" className="w-full max-w-lg mx-auto rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
        {/* Sky & Soil split */}
        <rect x="0" y="0" width="420" height="125" fill="#eff6ff" />
        <rect x="0" y="125" width="420" height="120" fill="#fef3c7" />
        <line x1="0" y1="125" x2="420" y2="125" stroke="#92400e" strokeWidth="2" />

        {/* Mature Tree */}
        <rect x="78" y="65" width="14" height="60" fill="#78350f" />
        <circle cx="85" cy="50" r="32" fill="#15803d" />
        <text x="85" y="14" textAnchor="middle" className="fill-slate-800 text-[10px] font-bold">
          Mature Hub Tree
        </text>

        {/* Shaded Sapling */}
        <rect x="315" y="90" width="8" height="35" fill="#78350f" />
        <circle cx="319" cy="82" r="18" fill="#4ade80" />
        <text x="319" y="56" textAnchor="middle" className="fill-slate-800 text-[10px] font-bold">
          Shaded Sapling
        </text>

        {/* Roots & Fungal Web */}
        <path d="M85 125 C85 170, 140 190, 200 195 C260 195, 319 175, 319 125" fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeDasharray="5 3" />
        <path d="M85 125 L65 165 M85 125 L105 168 M319 125 L298 160 M319 125 L340 158" stroke="#78350f" strokeWidth="2" />

        {/* Label boxes Q9, Q10, Q11 */}
        <g>
          <rect x="22" y="138" width="116" height="28" rx="6" fill="#ffffff" stroke="#2563eb" strokeWidth="1.5" />
          <text x="80" y="156" textAnchor="middle" className="fill-blue-700 text-[10px] font-bold">
            Q9: Downward [ ? ]
          </text>
        </g>
        <g>
          <rect x="142" y="203" width="136" height="28" rx="6" fill="#ffffff" stroke="#7c3aed" strokeWidth="1.5" />
          <text x="210" y="221" textAnchor="middle" className="fill-violet-700 text-[10px] font-bold">
            Q10: Fungal [ ? ]
          </text>
        </g>
        <g>
          <rect x="275" y="138" width="128" height="28" rx="6" fill="#ffffff" stroke="#2563eb" strokeWidth="1.5" />
          <text x="339" y="156" textAnchor="middle" className="fill-blue-700 text-[10px] font-bold">
            Q11: Traced [ ? ]
          </text>
        </g>
      </svg>
    </div>
  );
}

export function WritingTask1ChartSvg({
  chartData,
}: {
  chartData: {
    title: string;
    unit: string;
    labels: string[];
    series: Array<{ name: string; values: number[]; color: string }>;
  };
}) {
  const maxVal = Math.max(40, ...chartData.series.flatMap((s) => s.values)) * 1.15;
  const width = 460;
  const height = 220;
  const padL = 40;
  const padB = 34;
  const padT = 22;
  const plotW = width - padL - 18;
  const plotH = height - padT - padB;
  const groupW = plotW / chartData.labels.length;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          {chartData.title}
        </h4>
        <div className="flex items-center gap-3">
          {chartData.series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48">
        {[0, 10, 20, 30, 40].map((tick) => {
          const y = padT + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={width - 12} y2={y} className="stroke-slate-200 dark:stroke-slate-800" />
              <text x={padL - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono-score">
                {tick}
                {chartData.unit}
              </text>
            </g>
          );
        })}

        {chartData.labels.map((label, gi) => {
          const gx = padL + gi * groupW;
          const barW = Math.min(22, (groupW - 18) / chartData.series.length);
          const totalBarsW = barW * chartData.series.length + (chartData.series.length - 1) * 4;
          const startX = gx + (groupW - totalBarsW) / 2;

          return (
            <g key={label}>
              {chartData.series.map((s, si) => {
                const val = s.values[gi] ?? 0;
                const bh = (val / maxVal) * plotH;
                const bx = startX + si * (barW + 4);
                const by = padT + plotH - bh;
                return (
                  <g key={s.name}>
                    <rect x={bx} y={by} width={barW} height={bh} rx={3} fill={s.color} />
                    <text x={bx + barW / 2} y={by - 4} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[9px] font-mono-score">
                      {val}
                    </text>
                  </g>
                );
              })}
              <text x={gx + groupW / 2} y={height - 10} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[10.5px] font-medium">
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
