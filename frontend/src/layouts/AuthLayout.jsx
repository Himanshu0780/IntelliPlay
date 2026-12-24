import { Outlet } from 'react-router-dom'
import SearchTreePattern from '../components/common/SearchTreePattern'

export default function AuthLayout() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4">
      <SearchTreePattern className="pointer-events-none absolute -right-32 -top-16 h-auto w-[560px] opacity-[0.12]" />
      <SearchTreePattern className="pointer-events-none absolute -bottom-32 -left-32 h-auto w-[480px] rotate-180 opacity-[0.08]" />
      <div className="relative">
        <Outlet />
      </div>
    </div>
  )
}
