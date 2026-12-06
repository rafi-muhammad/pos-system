import { CheckCircle2, Info, XCircle } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

type ToastVariant = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  title: string
  description?: string
  variant: ToastVariant
}

type ToastInput =
  | string
  | { title: string; description?: string; variant?: ToastVariant }

type ToastFn = (input: ToastInput) => void

const ToastContext = createContext<ToastFn | null>(null)

const icons = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
}

const accents: Record<ToastVariant, string> = {
  success: 'text-emerald-500 bg-emerald-50',
  error: 'text-red-500 bg-red-50',
  info: 'text-primary-500 bg-primary-50',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const counter = useRef(0)

  const push = useCallback<ToastFn>((input) => {
    const id = ++counter.current
    const item: ToastItem =
      typeof input === 'string'
        ? { id, title: input, variant: 'success' }
        : {
            id,
            title: input.title,
            description: input.description,
            variant: input.variant ?? 'success',
          }

    setToasts((current) => [...current.slice(-3), item])
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, 3800)
  }, [])

  const value = useMemo(() => push, [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:top-20 sm:right-6 sm:bottom-auto sm:items-end sm:p-0">
        {toasts.map((toast) => {
          const Icon = icons[toast.variant]
          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xl animate-slide-up"
              role="status"
            >
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-xl',
                  accents[toast.variant],
                )}
              >
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-bold text-slate-900">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    {toast.description}
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastFn {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used inside <ToastProvider>')
  }
  return context
}
