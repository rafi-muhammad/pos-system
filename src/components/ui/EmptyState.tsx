import { PackageOpen } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        className,
      )}
    >
      <div className="grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
        {icon ?? <PackageOpen className="size-6" />}
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-800">{title}</p>
      {description && (
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
