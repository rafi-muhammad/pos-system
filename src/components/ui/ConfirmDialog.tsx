import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from './Button'
import { Modal } from './Modal'

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  tone = 'danger',
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
}) {
  return (
    <Modal open={open} onClose={onClose} size="sm" hideHeader>
      <div className="flex flex-col items-center pt-2 text-center sm:items-start sm:text-left">
        <span
          className={
            tone === 'danger'
              ? 'grid size-12 place-items-center rounded-2xl bg-red-50 text-red-500'
              : 'grid size-12 place-items-center rounded-2xl bg-primary-50 text-primary-500'
          }
        >
          <AlertTriangle className="size-6" />
        </span>
        <h2 className="mt-4 text-lg font-bold tracking-tight text-slate-900">
          {title}
        </h2>
        <div className="mt-1 text-sm leading-relaxed text-slate-500">
          {description}
        </div>
      </div>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} className="w-full sm:w-auto">
          {cancelLabel}
        </Button>
        <Button
          variant={tone === 'danger' ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm()
            onClose()
          }}
          className="w-full sm:w-auto"
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
