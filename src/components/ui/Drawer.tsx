import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/cn'
import { useOverlay } from '../../lib/useOverlay'

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  className?: string
  bodyClassName?: string
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
  bodyClassName,
}: DrawerProps) {
  useOverlay(open, onClose)

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/45"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'flex h-full w-full max-w-md flex-col border-l border-line bg-surface shadow-overlay animate-slide-in-right',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold tracking-tight text-ink">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-sm text-muted">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 grid size-9 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-paper hover:text-ink"
            aria-label="Tutup"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className={cn('flex-1 overflow-y-auto px-5 py-5', bodyClassName)}>
          {children}
        </div>

        {footer && (
          <div className="border-t border-line bg-paper/60 px-5 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
