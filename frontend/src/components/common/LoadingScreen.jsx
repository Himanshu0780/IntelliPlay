import { Loader2 } from 'lucide-react'
import LogoMark from './LogoMark'

export default function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20">
        <LogoMark className="h-6 w-6" />
      </div>
      <Loader2 className="h-5 w-5 animate-spin text-content-muted" aria-label="Loading" />
    </div>
  )
}
