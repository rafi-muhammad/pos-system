import { Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Variant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'soft'
  | 'danger'
  | 'dangerOutline'
  | 'dangerGhost'
  | 'dark'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const base =
  'inline-flex select-none items-center justify-center gap-2 rounded-control font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper active:translate-y-px disabled:pointer-events-none disabled:opacity-50'

const variants: Record<Variant, string> = {
  primary: 'bg-primary-500 text-white hover:bg-primary-600',
  secondary:
    'border border-line bg-surface text-ink hover:border-ink/30 hover:bg-paper',
  ghost: 'text-muted hover:bg-ink/5 hover:text-ink',
  soft: 'bg-primary-50 text-primary-700 hover:bg-primary-100',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  dangerOutline:
    'border border-red-200 bg-surface text-red-700 hover:border-red-300 hover:bg-red-50',
  dangerGhost: 'text-muted hover:bg-red-50 hover:text-red-700',
  dark: 'bg-ink text-white hover:bg-ink/85',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm max-sm:h-11',
  lg: 'h-11 px-5 text-sm',
  icon: 'size-10',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  )
}
