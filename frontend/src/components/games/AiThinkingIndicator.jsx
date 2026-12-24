import { motion, useReducedMotion } from 'framer-motion'

export default function AiThinkingIndicator() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <div className="flex items-center gap-2 text-sm text-content-muted">
      <motion.span
        className="h-2 w-2 rounded-full bg-primary"
        animate={prefersReducedMotion ? { opacity: 0.7 } : { opacity: [1, 0.3, 1] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
      />
      AI is thinking...
    </div>
  )
}
