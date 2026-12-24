export default function EmptyChartState({ label }) {
  return (
    <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-1 text-center">
      <p className="text-sm font-medium text-content">{label}</p>
      <p className="text-xs text-content-muted">This chart fills in as you play.</p>
    </div>
  )
}
