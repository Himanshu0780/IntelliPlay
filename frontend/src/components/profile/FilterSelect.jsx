import { titleCase } from '../../utils/labels'

/** options: plain strings ("win" → shown as "Win") or { value, label } objects. */
export default function FilterSelect({ label, value, onChange, options }) {
  const items = options.map((option) =>
    typeof option === 'string' ? { value: option, label: titleCase(option) } : option,
  )

  return (
    <label className="flex flex-col gap-1 text-xs text-content-muted">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-border-strong bg-surface-alt/60 px-2.5 py-1.5 text-sm text-content focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      >
        <option value="">All</option>
        {items.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  )
}
