interface AiScoreGaugeProps {
  humanWrittenScore: number;
  resemblesAiScore: number;
  overlapPercent: number;
  cadenceScore: number;
  sentenceSpread: number;
  flagCount: number;
  modeLabel: string;
}

export function AiScoreGauge({
  humanWrittenScore,
  resemblesAiScore,
  overlapPercent,
  cadenceScore,
  sentenceSpread,
  flagCount,
  modeLabel,
}: AiScoreGaugeProps) {
  const clampedHuman = Math.max(0, Math.min(100, Math.round(humanWrittenScore)));
  const clampedAi = Math.max(0, Math.min(100, Math.round(resemblesAiScore)));
  const radius = 56;
  const circumference = Math.PI * radius; // semicircle arc length
  const humanArc = (clampedHuman / 100) * circumference;

  const headline =
    clampedHuman >= 80
      ? `${clampedHuman}% of this text reads as human-written`
      : clampedHuman >= 55
        ? `${clampedHuman}% human-written · ${clampedAi}% resembles AI`
        : `${clampedAi}% of this text appears AI-generated`;

  const arcColor =
    clampedHuman >= 80 ? '#10B981' : clampedHuman >= 55 ? '#F59E0B' : '#6366F1';

  return (
    <div className="space-y-4" data-testid="ai-score-gauge">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#0F172A]">AI Detection Check</span>
        <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
          {modeLabel}
        </span>
      </div>

      <p className="text-xs font-semibold text-[#0F172A] text-center leading-snug">
        {headline}
      </p>

      {/* Semicircular Grammarly-style Gauge */}
      <div className="relative flex flex-col items-center justify-center pt-1">
        <svg viewBox="0 0 140 80" className="w-40 h-22 overflow-visible" aria-hidden="true">
          <path
            d="M 14 70 A 56 56 0 0 1 126 70"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d="M 14 70 A 56 56 0 0 1 126 70"
            fill="none"
            stroke={arcColor}
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={`${humanArc} ${circumference}`}
          />
        </svg>
        <div className="-mt-8 text-center">
          <span className="font-display text-2xl font-bold tabular-nums text-[#0F172A]">
            {clampedHuman}%
          </span>
          <span className="block text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
            Human Score
          </span>
        </div>
      </div>

      {/* Dot Breakdown Legend */}
      <div className="space-y-2 pt-2 border-t border-[#E2E8F0] text-xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-[#334155]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" aria-hidden="true" />
            No AI patterns found
          </span>
          <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
            {clampedHuman}%
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-[#334155]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6366F1]" aria-hidden="true" />
            Resembles AI text
          </span>
          <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
            {clampedAi}%
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-[#334155]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
            Plagiarism / source overlap
          </span>
          <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
            {overlapPercent.toFixed(1)}%
          </span>
        </div>
      </div>

      <p className="text-[11px] font-mono tabular-nums text-[#64748B] pt-1 border-t border-[#F1F5F9]">
        Cadence: {cadenceScore}/100 · Spread: {sentenceSpread}w · Flags: {flagCount}
      </p>
    </div>
  );
}
