import { useId } from 'react'

export default function SegmentedControl({ label, description, value, onChange, options, disabled = false }) {
  const id = useId()

  return (
    <div>
      <p id={id} className="text-sm font-medium text-content">
        {label}
      </p>
      {description && <p className="mt-0.5 text-xs text-content-muted">{description}</p>}
      <div role="radiogroup" aria-labelledby={id} className="mt-2 inline-flex rounded-xl border border-border bg-surface-alt/60 p-1">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 ${
              value === option.value ? 'bg-primary text-on-primary' : 'text-content-muted hover:text-content'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
