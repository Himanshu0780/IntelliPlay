import { forwardRef } from 'react'
import { Loader2 } from 'lucide-react'
import { motion } from 'framer-motion'

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover shadow-glow',
  secondary: 'bg-surface-alt text-content border border-border hover:bg-surface-alt/70',
  ghost: 'bg-transparent text-content-muted hover:bg-surface-alt hover:text-content',
  danger: 'bg-danger text-on-danger hover:opacity-90',
}

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
}

const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, disabled = false, className = '', children, ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      disabled={disabled || loading}
      className={`inline-flex select-none items-center justify-center rounded-xl font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </motion.button>
  )
})

export default Button
