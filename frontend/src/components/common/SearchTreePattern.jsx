import { motion, useReducedMotion } from 'framer-motion'

const NODES = [
  { id: 'root', x: 340, y: 20, r: 5 },
  { id: 'a', x: 200, y: 90, r: 4 },
  { id: 'b', x: 400, y: 90, r: 4 },
  { id: 'c', x: 480, y: 90, r: 4 },
  { id: 'a1', x: 140, y: 165, r: 3.2 },
  { id: 'a2', x: 230, y: 165, r: 3.2 },
  { id: 'b1', x: 400, y: 165, r: 3.2 },
  { id: 'c1', x: 460, y: 165, r: 3.2 },
  { id: 'c2', x: 530, y: 165, r: 3.2 },
]

const EDGES = [
  ['root', 'a'],
  ['root', 'b'],
  ['root', 'c'],
  ['a', 'a1'],
  ['a', 'a2'],
  ['b', 'b1'],
  ['c', 'c1'],
  ['c', 'c2'],
]

const PULSE_IDS = ['a2', 'b1', 'c1']

/**
 * Ambient decoration for the dashboard hero. It's the same branching
 * motif as the logo, scaled up — visually tying the "welcome" moment
 * back to the search trees that drive the AI underneath.
 */
export default function SearchTreePattern({ className = '' }) {
  const prefersReducedMotion = useReducedMotion()
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]))

  return (
    <svg
      viewBox="0 0 620 220"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="search-tree-gradient" x1="0" y1="0" x2="620" y2="220" gradientUnits="userSpaceOnUse">
          <stop stopColor="rgb(var(--color-primary))" />
          <stop offset="1" stopColor="rgb(var(--color-secondary))" />
        </linearGradient>
      </defs>
      {EDGES.map(([from, to]) => {
        const a = byId[from]
        const b = byId[to]
        return (
          <line
            key={`${from}-${to}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="url(#search-tree-gradient)"
            strokeWidth="1"
            strokeOpacity="0.35"
          />
        )
      })}
      {NODES.map((n) => (
        <motion.circle
          key={n.id}
          cx={n.x}
          cy={n.y}
          r={n.r}
          fill="url(#search-tree-gradient)"
          initial={{ opacity: 0.35 }}
          animate={
            prefersReducedMotion || !PULSE_IDS.includes(n.id)
              ? { opacity: 0.35 }
              : { opacity: [0.35, 0.9, 0.35] }
          }
          transition={{ duration: 3.2, repeat: Infinity, delay: PULSE_IDS.indexOf(n.id) * 0.6, ease: 'easeInOut' }}
        />
      ))}
    </svg>
  )
}
