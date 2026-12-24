import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import LogoMark from '../components/common/LogoMark'
import { passwordProblem } from '../utils/validation'

const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/

function validate({ username, password, confirmPassword }) {
  if (username.length < 3 || username.length > 32 || !USERNAME_PATTERN.test(username)) {
    return 'Username must be 3–32 characters: letters, numbers, or underscores only.'
  }
  const passwordError = passwordProblem(password)
  if (passwordError) {
    return passwordError
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.'
  }
  return null
}

function messageFor(err) {
  if (err.response?.status === 429) return err.response.data?.detail || 'Too many attempts. Please wait a moment and try again.'
  if (err.response?.status === 409) return err.response.data?.detail || 'That email or username is already taken.'
  if (err.response?.status === 422) return 'Please check your details and try again.'
  if (err.response) return 'Something went wrong. Please try again.'
  if (err.request) return 'Unable to connect to the server.'
  return 'Something went wrong. Please try again.'
}

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()

    const validationError = validate({ username, password, confirmPassword })
    if (validationError) {
      setError(validationError)
      return
    }

    setError('')
    setIsSubmitting(true)
    try {
      await register(username, email, password)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="w-full max-w-sm rounded-3xl border border-border bg-surface/80 p-8 shadow-soft"
    >
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20">
          <LogoMark className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-content">Create your account</h1>
        <p className="mt-1 text-sm text-content-muted">Start playing in under a minute</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input label="Username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 8 characters"
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        {error && (
          <p role="alert" className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" className="w-full" loading={isSubmitting}>
          <UserPlus className="h-4 w-4" /> Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-content-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-primary hover:text-primary-hover">
          Sign in
        </Link>
      </p>
    </motion.div>
  )
}
