import { motion } from 'framer-motion'
import Skeleton from '../ui/Skeleton'

export default function StatCard({ icon: Icon, label, value, loading }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl border border-border bg-surface/90 p-4 shadow-soft sm:p-5"
    >
      <div className="flex items-center gap-1.5 text-content-muted">
        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        <span className="truncate text-[11px] font-medium uppercase tracking-wide">{label}</span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-14" />
      ) : (
        <p className="mt-1.5 font-display text-2xl font-bold text-content">{value}</p>
      )}
    </motion.div>
  )
}
