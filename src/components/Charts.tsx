import React, { useState } from 'react';

export function BandProgressionChart({
  data,
  targetBand,
}: {
  data: Array<{ date: string; label: string; band: number; section: string }>;
  targetBand: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Complete a practice test to plot your Band progression.
      </div>
    );
  }

  const width = 620;
  const height = 220;
  const padL = 38;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const minBand = 4.0;
  const maxBand = 9.0;

  const xPos = (i: number) =>
    data.length === 1 ? padL + chartW / 2 : padL + (i / (data.length - 1)) * chartW;
  const yPos = (b: number) => {
    const clamped = Math.max(minBand, Math.min(maxBand, b));
    return padT + chartH - ((clamped - minBand) / (maxBand - minBand)) * chartH;
  };

  const points = data.map((d, i) => ({ ...d, x: xPos(i), y: yPos(d.band) }));
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(
    1
  )} L ${points[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`;

  const targetY = yPos(targetBand);
  const gridBands = [4, 5, 6, 7, 8, 9];

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56 overflow-visible">
        <defs>
          <linearGradient id="bandGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {gridBands.map((b) => (
          <g key={b}>
            <line
              x1={padL}
              y1={yPos(b)}
              x2={width - padR}
              y2={yPos(b)}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={yPos(b) + 4}
              textAnchor="end"
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono-score"
            >
              {b.toFixed(1)}
            </text>
          </g>
        ))}

        {/* Target Band Line */}
        <line
          x1={padL}
          y1={targetY}
          x2={width - padR}
          y2={targetY}
          stroke="#7c3aed"
          strokeDasharray="5 4"
          strokeWidth="1.5"
        />
        <text
          x={width - padR}
          y={targetY - 5}
          textAnchor="end"
          className="fill-violet-600 dark:fill-violet-400 text-[10px] font-semibold"
        >
          Target {targetBand.toFixed(1)}
        </text>

        {/* Area & Line */}
        <path d={areaPath} fill="url(#bandGrad)" />
        <path d={linePath} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {points.map((p, i) => (
          <g key={`${p.date}-${i}`}>
            <circle
              cx={p.x}
              cy={p.y}
              r={hoveredIdx === i ? 6 : 4.2}
              className="fill-white stroke-blue-600 dark:fill-slate-900 dark:stroke-blue-400 cursor-pointer transition-all"
              strokeWidth="2.5"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
            <text
              x={p.x}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px]"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>

      {hoveredIdx !== null && points[hoveredIdx] && (
        <div
          className="absolute top-2 right-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 py-1.5 text-xs shadow-md"
        >
          <span className="font-semibold text-slate-900 dark:text-white">
            Band {points[hoveredIdx].band.toFixed(1)}
          </span>{' '}
          <span className="text-slate-500 dark:text-slate-400">
            · {points[hoveredIdx].section} ({points[hoveredIdx].date})
          </span>
        </div>
      )}
    </div>
  );
}

export function WeeklyStudyBars({
  data,
  goalMinutes,
}: {
  data: Array<{ date: string; label: string; minutes: number }>;
  goalMinutes: number;
}) {
  const maxVal = Math.max(goalMinutes, ...data.map((d) => d.minutes), 30);

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-2 h-36 pt-4">
        {data.map((d) => {
          const pct = Math.max(4, Math.round((d.minutes / maxVal) * 100));
          const metGoal = d.minutes >= goalMinutes;
          return (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
              <span className="text-[10px] font-mono-score text-slate-500 dark:text-slate-400 opacity-80 group-hover:opacity-100">
                {d.minutes}m
              </span>
              <div className="w-full max-w-[34px] flex-1 flex items-end bg-slate-100 dark:bg-slate-800/70 rounded-lg overflow-hidden">
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full rounded-t-lg transition-all duration-300 ${
                    metGoal
                      ? 'bg-gradient-to-t from-blue-600 to-violet-500'
                      : 'bg-blue-400/80 dark:bg-blue-500/60'
                  }`}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">{d.label}</span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
        <span>Daily target: {goalMinutes} min</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-r from-blue-600 to-violet-500 inline-block" />
          Goal achieved
        </span>
      </div>
    </div>
  );
}
