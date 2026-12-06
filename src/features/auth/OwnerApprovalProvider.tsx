import { LockKeyhole, ShieldCheck } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { errorMessage } from '../../lib/api'
import { cn } from '../../lib/cn'
import { useApp } from '../../store/AppStore'

export interface ApprovalRequest {
  /** Short reason recorded in the audit trail. */
  summary: string
  /** Server-side purpose; the token is bound to this and the payload. */
  purpose: 'discount_override' | 'order_refund'
  /** Exact action details; changing them invalidates the token. */
  payload: Record<string, unknown>
  title?: string
  description?: string
  actionLabel?: string
}

type ApprovalFn = (request: ApprovalRequest) => Promise<string | null>

const OwnerApprovalContext = createContext<ApprovalFn | null>(null)

/**
 * Sensitive cashier actions call `requestApproval`. The owner types their PIN,
 * the server returns a short-lived single-use token, and the action is applied
 * with that token. Owner sessions never need this.
 */
export function OwnerApprovalProvider({ children }: { children: ReactNode }) {
  const { authorize } = useApp()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [request, setRequest] = useState<ApprovalRequest | null>(null)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const resolver = useRef<((token: string | null) => void) | null>(null)

  const finish = useCallback((token: string | null) => {
    resolver.current?.(token)
    resolver.current = null
    setOpen(false)
    setPin('')
    setError('')
    setBusy(false)
  }, [])

  const requestApproval = useCallback<ApprovalFn>((next) => {
    return new Promise<string | null>((resolve) => {
      resolver.current?.(null)
      resolver.current = resolve
      setRequest(next)
      setPin('')
      setError('')
      setOpen(true)
    })
  }, [])

  const submit = async () => {
    if (!request) return
    setBusy(true)
    setError('')
    try {
      const token = await authorize(pin, request.purpose, request.payload)
      toast({
        title: 'Disetujui owner',
        description: 'Aksi dilanjutkan dan tercatat di laporan aktivitas.',
      })
      finish(token)
    } catch (caught) {
      setError(errorMessage(caught))
      setPin('')
      setBusy(false)
    }
  }

  const value = useMemo(() => requestApproval, [requestApproval])

  return (
    <OwnerApprovalContext.Provider value={value}>
      {children}

      <Modal open={open} onClose={() => finish(null)} size="sm" hideHeader>
        <div className="pt-1 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-panel bg-amber-50 text-amber-500">
            <LockKeyhole className="size-7" />
          </span>
          <h2 className="mt-4 text-lg font-semibold tracking-tight text-ink">
            {request?.title ?? 'Otorisasi Owner'}
          </h2>
          <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed text-muted">
            {request?.description ??
              'Aksi ini membutuhkan persetujuan owner. Minta owner memasukkan PIN.'}
          </p>
        </div>

        <div className="mt-5">
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            value={pin}
            maxLength={6}
            onChange={(event) => {
              setPin(event.target.value.replace(/\D/g, ''))
              setError('')
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submit()
            }}
            placeholder="PIN owner"
            aria-label="PIN owner"
            className={cn(
              'h-12 w-full rounded-control border bg-surface text-center font-mono text-lg font-semibold text-ink outline-none focus:ring-4',
              error
                ? ' border-red-300 focus:ring-red-500/15'
                : 'border-line focus:border-primary-400 focus:ring-primary-500/10',
            )}
          />
          {error && (
            <p className="mt-2 text-center text-xs font-semibold text-red-600">
              {error}
            </p>
          )}
          <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="size-3.5" />
            Persetujuan berlaku 120 detik untuk satu aksi dan dicatat.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => finish(null)}>
            Batal
          </Button>
          <Button
            onClick={() => void submit()}
            disabled={pin.length < 4 || busy}
          >
            {busy ? 'Memeriksa...' : (request?.actionLabel ?? 'Setujui')}
          </Button>
        </div>
      </Modal>
    </OwnerApprovalContext.Provider>
  )
}

export function useOwnerApproval(): ApprovalFn {
  const context = useContext(OwnerApprovalContext)
  if (!context) {
    throw new Error(
      'useOwnerApproval must be used inside <OwnerApprovalProvider>',
    )
  }
  return context
}
