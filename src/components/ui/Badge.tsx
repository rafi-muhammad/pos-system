import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'neutral' | 'primary' | 'success' | 'warning' | 'danger'

const variants: Record<Variant, string> = {
  neutral: 'bg-paper text-muted ring-line/60',
  primary: 'bg-primary-50 text-primary-700 ring-primary-200/70',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
  warning: 'bg-amber-50 text-amber-700 ring-amber-200/70',
  danger: 'bg-red-50 text-red-700 ring-red-200/70',
}

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: Variant
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold tracking-wide ring-1 ring-inset',
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
