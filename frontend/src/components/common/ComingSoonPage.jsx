import { motion } from 'framer-motion'
import PageContainer from '../layout/PageContainer'
import Badge from '../ui/Badge'

export default function ComingSoonPage({ icon: Icon, title, description, phase }) {
  return (
    <PageContainer>
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 rounded-3xl border border-border bg-surface/60 px-6 py-16 text-center">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-secondary/15"
        >
          <Icon className="h-7 w-7 text-primary" strokeWidth={1.75} aria-hidden="true" />
        </motion.div>
        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-semibold text-content">{title}</h2>
          <p className="mx-auto max-w-md text-sm text-content-muted">{description}</p>
        </div>
        {phase && <Badge variant="primary">{phase}</Badge>}
      </div>
    </PageContainer>
  )
}
