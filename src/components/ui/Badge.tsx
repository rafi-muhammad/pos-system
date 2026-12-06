import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'neutral' | 'primary' | 'success' | 'warning' | 'danger'

const variants: Record<Variant, string> = {
  neutral: 'bg-paper text-muted ring-line',
  primary: 'bg-primary-50 text-primary-700 ring-primary-200',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-red-50 text-red-700 ring-red-200',
}

export function Badge({
  variant = 'neutral',
  dot = false,
  className,
  children,
}: {
  variant?: Variant
  dot?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-control px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        variants[variant],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}
