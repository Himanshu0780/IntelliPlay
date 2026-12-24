import { LogOut, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import SettingsSection from './SettingsSection'
import ChangePasswordForm from './ChangePasswordForm'
import Button from '../ui/Button'
import { useAuth } from '../../context/AuthContext'

export default function AccountSection() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <SettingsSection icon={ShieldCheck} title="Account" description="Your sign-in details and password.">
      <div className="space-y-6">
        <p className="text-sm text-content">
          Signed in as <span className="font-medium">{user?.email}</span>
        </p>

        <div>
          <h3 className="mb-3 text-sm font-medium text-content">Change password</h3>
          <ChangePasswordForm />
        </div>

        <div className="border-t border-border pt-5">
          <Button variant="danger" size="sm" onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" /> Log out
          </Button>
        </div>
      </div>
    </SettingsSection>
  )
}
