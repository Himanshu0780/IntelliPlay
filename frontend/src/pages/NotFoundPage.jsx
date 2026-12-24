import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import PageContainer from '../components/layout/PageContainer'
import Button from '../components/ui/Button'

export default function NotFoundPage() {
  return (
    <PageContainer>
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-alt">
          <Compass className="h-7 w-7 text-content-muted" strokeWidth={1.75} />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-semibold text-content">This page doesn&rsquo;t exist</h2>
          <p className="text-sm text-content-muted">The page you&rsquo;re looking for isn&rsquo;t part of IntelliPlay.</p>
        </div>
        <Link to="/dashboard">
          <Button variant="primary">Back to Dashboard</Button>
        </Link>
      </div>
    </PageContainer>
  )
}
