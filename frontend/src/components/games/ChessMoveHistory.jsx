export default function ChessMoveHistory({ moves }) {
  if (moves.length === 0) {
    return <p className="py-8 text-center text-sm text-content-muted">No moves yet</p>
  }

  const pairs = []
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({ number: i / 2 + 1, white: moves[i], black: moves[i + 1] })
  }

  return (
    <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
      {pairs.map((pair) => (
        <div key={pair.number} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm odd:bg-surface-alt/40">
          <span className="w-6 shrink-0 text-content-muted">{pair.number}.</span>
          <span className="w-16 font-medium text-content">{pair.white?.san}</span>
          <span className="w-16 font-medium text-content-muted">{pair.black?.san ?? ''}</span>
        </div>
      ))}
    </div>
  )
}
