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
  'inline-flex select-none items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:ring-offset-2 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45'

const variants: Record<Variant, string> = {
  primary:
    'bg-primary-500 text-white shadow-sm shadow-primary-500/30 hover:bg-primary-600 hover:shadow-md hover:shadow-primary-500/30',
  secondary:
    'border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  soft: 'bg-primary-50 text-primary-700 hover:bg-primary-100',
  danger:
    'bg-red-600 text-white shadow-sm shadow-red-600/25 hover:bg-red-700',
  dangerOutline:
    'border border-red-200 bg-white text-red-600 shadow-sm hover:border-red-300 hover:bg-red-50',
  dangerGhost: 'text-slate-400 hover:bg-red-50 hover:text-red-600',
  dark: 'bg-slate-900 text-white shadow-sm hover:bg-slate-800',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 rounded-2xl px-5 text-[15px]',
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
