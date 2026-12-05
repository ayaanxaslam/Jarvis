/** Marks a feature that is designed but not built yet. */
export function StageBadge({ stage }: { stage: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full border border-slate-500/30 bg-slate-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400"
      title={`Planned for Stage ${stage} — not implemented yet`}
    >
      Stage {stage}
    </span>
  );
}
