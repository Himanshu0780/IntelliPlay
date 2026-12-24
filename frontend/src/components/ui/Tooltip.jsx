export default function Tooltip({ label, show = false, children }) {
  if (!show) return children

  return (
    <div className="group relative flex items-center">
      {children}
      <span className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-lg border border-border bg-surface-alt px-2.5 py-1.5 text-xs font-medium text-content opacity-0 shadow-soft transition-opacity duration-150 group-hover:opacity-100">
        {label}
      </span>
    </div>
  )
}
