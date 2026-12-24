/**
 * IntelliPlay's signature mark: a small branching node tree.
 * It's a deliberate nod to the search trees (Minimax, Alpha-Beta, CSP
 * backtracking) that power every game in the suite, rather than a
 * generic sparkle/gem icon.
 */
export default function LogoMark({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="intelliplay-logo-gradient" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A5B4FC" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <path
        d="M12 6L5.5 12M12 6L18.5 12M12 15.5V19"
        stroke="url(#intelliplay-logo-gradient)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="12" cy="4.5" r="2.1" fill="url(#intelliplay-logo-gradient)" />
      <circle cx="5" cy="13.2" r="1.9" fill="url(#intelliplay-logo-gradient)" />
      <circle cx="19" cy="13.2" r="1.9" fill="url(#intelliplay-logo-gradient)" />
      <circle cx="12" cy="20.5" r="1.6" fill="url(#intelliplay-logo-gradient)" />
    </svg>
  )
}
