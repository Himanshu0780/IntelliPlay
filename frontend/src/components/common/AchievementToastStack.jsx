import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Trophy, X } from 'lucide-react'

function Toast({ achievement, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 5000)
    return () => clearTimeout(timer)
  }, [onDismiss])

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 60, scale: 0.9 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
      className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-surface p-4 shadow-soft"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/15">
        <Trophy className="h-5 w-5 text-warning" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-warning">Achievement Unlocked</p>
        <p className="mt-0.5 truncate font-display font-semibold text-content">{achievement.title}</p>
        <p className="mt-0.5 text-xs text-content-muted">{achievement.description}</p>
      </div>
      <button onClick={onDismiss} aria-label="Dismiss" className="shrink-0 text-content-muted hover:text-content">
        <X className="h-4 w-4" />
      </button>
    </motion.div>
  )
}

export default function AchievementToastStack({ queue, onDismiss }) {
  if (queue.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {queue.map((achievement) => (
          <Toast key={achievement.key} achievement={achievement} onDismiss={() => onDismiss(achievement.key)} />
        ))}
      </AnimatePresence>
    </div>
  )
}
