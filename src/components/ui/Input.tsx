import type {
  ComponentType,
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
} from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/cn'

const fieldClass =
  'h-11 w-full rounded-control border border-line bg-surface text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ComponentType<{ className?: string }>
  trailing?: ReactNode
  ref?: Ref<HTMLInputElement>
}

export function Input({
  icon: Icon,
  trailing,
  className,
  ref,
  ...props
}: InputProps) {
  return (
    <div className="relative">
      {Icon && (
        <Icon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
      )}
      <input
        ref={ref}
        className={cn(
          fieldClass,
          'px-3.5',
          Icon && 'pl-10',
          trailing ? 'pr-12' : undefined,
          className,
        )}
        {...props}
      />
      {trailing && (
        <div className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">
          {trailing}
        </div>
      )}
    </div>
  )
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  compact?: boolean
}

export function Select({
  className,
  compact,
  children,
  ...props
}: SelectProps) {
  return (
    <div className="relative">
      <select
        className={cn(
          fieldClass,
          'cursor-pointer appearance-none pr-9 pl-3.5',
          compact && 'h-10',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function Field({
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  label: string
  hint?: string
  error?: string
  required?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="flex items-center gap-1 text-[13px] font-semibold text-ink">
        {label}
        {required && <span className="text-primary-600">*</span>}
      </span>
      {children}
      {error ? (
        <span className="block text-xs font-medium text-red-700">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-muted">{hint}</span>
      ) : null}
    </label>
  )
}
