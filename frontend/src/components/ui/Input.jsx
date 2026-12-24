import { forwardRef, useId } from 'react'

const Input = forwardRef(function Input({ label, hint, error, className = '', id, ...props }, ref) {
  const generatedId = useId()
  const inputId = id || generatedId

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-content">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        className={`w-full rounded-xl border bg-surface-alt px-3.5 py-2.5 text-sm text-content placeholder:text-content-muted/60 transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-danger focus:border-danger focus:ring-danger/20'
            : 'border-border-strong focus:border-primary focus:ring-primary/20'
        } ${className}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={hint ? `${inputId}-hint` : undefined}
        {...props}
      />
      {hint && !error && (
        <p id={`${inputId}-hint`} className="text-xs text-content-muted">
          {hint}
        </p>
      )}
    </div>
  )
})

export default Input
