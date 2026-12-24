export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-2xl border border-border bg-surface/90 shadow-soft ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className = '', children }) {
  return <div className={`p-5 pb-0 ${className}`}>{children}</div>
}

export function CardTitle({ className = '', children }) {
  return <h3 className={`font-display text-base font-semibold text-content ${className}`}>{children}</h3>
}

export function CardDescription({ className = '', children }) {
  return <p className={`mt-1 text-sm text-content-muted ${className}`}>{children}</p>
}

export function CardContent({ className = '', children }) {
  return <div className={`p-5 ${className}`}>{children}</div>
}
