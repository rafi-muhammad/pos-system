import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react'
import type { Dispatch, ReactNode } from 'react'
import type {
  AuditEntry,
  CartState,
  CashMovement,
  Category,
  Order,
  Product,
  Session,
  Settings,
  Shift,
  User,
} from '../types'
import { categories as seedCategories, defaultSettings } from '../data/seed'
import type { Permission } from '../lib/permissions'
import {
  api,
  errorMessage,
  type BootstrapPayload,
  type CategoryInput,
  type CreateOrderInput,
  type ProductInput,
} from '../lib/api'

export interface AppState {
  products: Product[]
  orders: Order[]
  settings: Settings
  cart: CartState
  users: User[]
  session: Session | null
  shifts: Shift[]
  cashMovements: CashMovement[]
  audit: AuditEntry[]
  categories: Category[]
  permissions: Permission[]
  ready: boolean
  error: string | null
}

export type AppAction =
  | { type: 'cart/add'; product: Product }
  | { type: 'cart/increment'; productId: string }
  | { type: 'cart/decrement'; productId: string }
  | { type: 'cart/note'; productId: string; note: string }
  | { type: 'cart/remove'; productId: string }
  | { type: 'cart/clear' }
  | {
      type: 'cart/discount'
      pct: number
      approvalToken?: string
    }
  | { type: 'cart/service'; enabled: boolean }

type InternalAction =
  | AppAction
  | { type: 'state/hydrate'; payload: Partial<AppState> }

export interface SaveProductOptions {
  file?: File | null
  removeImage?: boolean
}

export interface SaveCategoryOptions {
  file?: File | null
  removeImage?: boolean
}

export interface LoginResult {
  user: User
  openShift: Shift | null
}

interface AppContextValue {
  state: AppState
  dispatch: Dispatch<AppAction>
  refresh: () => Promise<void>
  login: (username: string, pin: string) => Promise<LoginResult>
  logout: () => Promise<void>
  saveProduct: (input: ProductInput & { id?: string }, options?: SaveProductOptions) => Promise<Product>
  deleteProduct: (id: string) => Promise<void>
  receiveStock: (
    id: string,
    input: { qty: number; unitCost?: number; supplier?: string; note?: string },
  ) => Promise<Product>
  adjustStock: (
    id: string,
    input: { countedStock: number; note: string },
  ) => Promise<Product>
  saveCategory: (input: CategoryInput & { id?: string }, options?: SaveCategoryOptions) => Promise<Category>
  deleteCategory: (id: string) => Promise<void>
  moveCategory: (id: string, direction: 'up' | 'down') => Promise<void>
  openShift: (openingCash: number) => Promise<Shift>
  closeShift: (countedCash: number, note?: string) => Promise<Shift>
  addCashMovement: (input: {
    direction: 'in' | 'out'
    amount: number
    reason: string
  }) => Promise<void>
  createOrder: (input: CreateOrderInput) => Promise<Order>
  refundOrder: (orderId: string, reason: string, approvalToken?: string) => Promise<Order>
  saveSettings: (settings: Settings) => Promise<void>
  changePin: (userId: string, newPin: string, currentPin?: string) => Promise<{ signedOut: boolean }>
  updateUser: (
    id: string,
    input: {
      username?: string
      name?: string
      role?: 'owner' | 'kasir'
      active?: boolean
    },
  ) => Promise<void>
  createUser: (input: {
    username: string
    name: string
    role: 'owner' | 'kasir'
    pin: string
  }) => Promise<User>
  deleteUser: (id: string) => Promise<void>
  resetDemo: () => Promise<void>
  authorize: (
    pin: string,
    purpose: 'discount_override' | 'order_refund',
    payload: Record<string, unknown>,
  ) => Promise<string>
}

const emptyCart: CartState = {
  lines: [],
  discountPct: 0,
  serviceEnabled: true,
}

function createInitialState(): AppState {
  return {
    products: [],
    orders: [],
    settings: { ...defaultSettings },
    cart: { ...emptyCart },
    users: [],
    session: null,
    shifts: [],
    cashMovements: [],
    audit: [],
    categories: seedCategories.map((category) => ({ ...category })),
    permissions: [],
    ready: false,
    error: null,
  }
}

/* ------------------------------------------------------------------ */
/* Local cart reducer                                                  */
/* ------------------------------------------------------------------ */

function reducer(state: AppState, action: InternalAction): AppState {
  switch (action.type) {
    case 'state/hydrate': {
      return { ...state, ...action.payload }
    }

    case 'cart/add': {
      const product = state.products.find((candidate) => candidate.id === action.product.id)
      if (!product || product.stock <= 0) return state
      const existing = state.cart.lines.find((line) => line.productId === product.id)
      if (existing) {
        if (existing.qty >= product.stock) return state
        return {
          ...state,
          cart: {
            ...state.cart,
            lines: state.cart.lines.map((line) =>
              line.productId === product.id ? { ...line, qty: line.qty + 1 } : line,
            ),
          },
        }
      }
      return {
        ...state,
        cart: {
          ...state.cart,
          lines: [
            ...state.cart.lines,
            {
              id: product.id,
              productId: product.id,
              name: product.name,
              emoji: product.emoji,
              imageId: product.imageId,
              price: product.price,
              qty: 1,
            },
          ],
        },
      }
    }

    case 'cart/increment': {
      const stock = state.products.find((product) => product.id === action.productId)?.stock ?? 0
      return {
        ...state,
        cart: {
          ...state.cart,
          lines: state.cart.lines.map((line) =>
            line.productId === action.productId && line.qty < stock
              ? { ...line, qty: line.qty + 1 }
              : line,
          ),
        },
      }
    }

    case 'cart/decrement': {
      return {
        ...state,
        cart: {
          ...state.cart,
          lines: state.cart.lines.flatMap((line) => {
            if (line.productId !== action.productId) return [line]
            if (line.qty <= 1) return []
            return [{ ...line, qty: line.qty - 1 }]
          }),
        },
      }
    }

    case 'cart/note': {
      return {
        ...state,
        cart: {
          ...state.cart,
          lines: state.cart.lines.map((line) =>
            line.productId === action.productId
              ? { ...line, note: action.note.trim() || undefined }
              : line,
          ),
        },
      }
    }

    case 'cart/remove': {
      return {
        ...state,
        cart: {
          ...state.cart,
          lines: state.cart.lines.filter((line) => line.productId !== action.productId),
        },
      }
    }

    case 'cart/clear': {
      return {
        ...state,
        cart: { ...state.cart, lines: [], discountPct: 0, discountApproved: false, discountApprovalToken: undefined },
      }
    }

    case 'cart/discount': {
      const pct = Math.min(Math.max(Math.round(action.pct) || 0, 0), 100)
      return {
        ...state,
        cart: {
          ...state.cart,
          discountPct: pct,
          discountApproved: Boolean(action.approvalToken),
          discountApprovalToken: action.approvalToken,
        },
      }
    }

    case 'cart/service': {
      return { ...state, cart: { ...state.cart, serviceEnabled: action.enabled } }
    }

    default:
      return state
  }
}

/* ------------------------------------------------------------------ */
/* Selectors                                                           */
/* ------------------------------------------------------------------ */

export function selectCurrentUser(state: AppState): User | null {
  if (!state.session) return null
  return state.users.find((user) => user.id === state.session?.userId) ?? null
}

export function selectOpenShift(state: AppState): Shift | null {
  return state.shifts.find((shift) => shift.status === 'open') ?? null
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

const AppContext = createContext<AppContextValue | null>(null)

function toSession(payload: BootstrapPayload): Session | null {
  if (!payload.user) return null
  return { userId: payload.user.id, startedAt: new Date().toISOString() }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(reducer, undefined, createInitialState)
  const stateRef = useRef(state)
  stateRef.current = state

  const hydrate = useCallback((payload: BootstrapPayload) => {
    const byId = new Map(payload.products.map((product) => [product.id, product]))
    const cart: CartState = {
      ...stateRef.current.cart,
      lines: stateRef.current.cart.lines.map((line) => {
        const product = byId.get(line.productId)
        if (!product) return line
        return {
          ...line,
          name: product.name,
          emoji: product.emoji,
          imageId: product.imageId,
          price: product.price,
        }
      }),
    }
    rawDispatch({
      type: 'state/hydrate',
      payload: {
        products: payload.products,
        orders: payload.orders,
        settings: payload.settings,
        users: payload.users,
        session: toSession(payload),
        shifts: payload.shifts,
        cashMovements: payload.cashMovements,
        audit: payload.audit,
        categories: payload.categories.length > 0 ? payload.categories : seedCategories,
        permissions: payload.permissions as Permission[],
        cart,
        ready: true,
        error: null,
      },
    })
  }, [])

  const refresh = useCallback(async () => {
    const payload = await api.bootstrap()
    hydrate(payload)
  }, [hydrate])

  useEffect(() => {
    let active = true
    void api
      .bootstrap()
      .then((payload) => {
        if (active) hydrate(payload)
      })
      .catch((error: unknown) => {
        if (!active) return
        rawDispatch({
          type: 'state/hydrate',
          payload: {
            ready: true,
            error: errorMessage(error),
          },
        })
      })
    return () => {
      active = false
    }
  }, [hydrate])

  const dispatch = useCallback<Dispatch<AppAction>>((action) => {
    rawDispatch(action)
  }, [])

  const login = useCallback(
    async (username: string, pin: string): Promise<LoginResult> => {
      const result = await api.login(username, pin)
      const payload = await api.bootstrap()
      hydrate(payload)
      return { user: result.user, openShift: payload.openShift }
    },
    [hydrate],
  )

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      const payload = await api.bootstrap()
      hydrate(payload)
      rawDispatch({ type: 'cart/clear' })
    }
  }, [hydrate])

  const saveProduct = useCallback(
    async (input: ProductInput & { id?: string }, options?: SaveProductOptions) => {
      let product: Product
      if (input.id) {
        const { id, ...patch } = input
        const result = await api.updateProduct(id, patch)
        product = result.product
      } else {
        const result = await api.createProduct(input)
        product = result.product
      }

      if (options?.file) {
        const uploaded = await api.uploadProductImage(product.id, options.file)
        product = uploaded.product
      } else if (options?.removeImage) {
        await api.deleteProductImage(product.id)
      }

      await refresh()
      return product
    },
    [refresh],
  )

  const deleteProduct = useCallback(
    async (id: string) => {
      await api.deleteProduct(id)
      await refresh()
    },
    [refresh],
  )

  const receiveStock = useCallback(
    async (
      id: string,
      input: { qty: number; unitCost?: number; supplier?: string; note?: string },
    ) => {
      const result = await api.recordStock(id, { type: 'restock', ...input })
      await refresh()
      return result.product
    },
    [refresh],
  )

  const adjustStock = useCallback(
    async (id: string, input: { countedStock: number; note: string }) => {
      const result = await api.recordStock(id, { type: 'opname', ...input })
      await refresh()
      return result.product
    },
    [refresh],
  )

  const saveCategory = useCallback(
    async (input: CategoryInput & { id?: string }, options?: SaveCategoryOptions) => {
      let category: Category
      if (input.id) {
        const { id, ...patch } = input
        const result = await api.updateCategory(id, patch)
        category = result.category
      } else {
        const result = await api.createCategory(input)
        category = result.category
      }

      if (options?.file) {
        const uploaded = await api.uploadCategoryImage(category.id, options.file)
        category = uploaded.category
      } else if (options?.removeImage) {
        await api.deleteCategoryImage(category.id)
      }

      await refresh()
      return category
    },
    [refresh],
  )

  const deleteCategory = useCallback(
    async (id: string) => {
      await api.deleteCategory(id)
      await refresh()
    },
    [refresh],
  )

  const moveCategory = useCallback(
    async (id: string, direction: 'up' | 'down') => {
      await api.moveCategory(id, direction)
      await refresh()
    },
    [refresh],
  )

  const openShift = useCallback(
    async (openingCash: number) => {
      const result = await api.openShift(openingCash)
      await refresh()
      return result.shift
    },
    [refresh],
  )

  const closeShift = useCallback(
    async (countedCash: number, note?: string) => {
      const shift = stateRef.current.shifts.find((candidate) => candidate.status === 'open')
      if (!shift) throw new Error('Tidak ada shift terbuka.')
      const result = await api.closeShift(shift.id, countedCash, note)
      await refresh()
      return result.shift
    },
    [refresh],
  )

  const addCashMovement = useCallback(
    async (input: { direction: 'in' | 'out'; amount: number; reason: string }) => {
      const shift = stateRef.current.shifts.find((candidate) => candidate.status === 'open')
      if (!shift) throw new Error('Tidak ada shift terbuka.')
      await api.addCashMovement(shift.id, input)
      await refresh()
    },
    [refresh],
  )

  const createOrder = useCallback(
    async (input: CreateOrderInput) => {
      const result = await api.createOrder(input)
      await refresh()
      return result.order
    },
    [refresh],
  )

  const refundOrder = useCallback(
    async (orderId: string, reason: string, approvalToken?: string) => {
      const result = await api.refundOrder(orderId, {
        reason,
        restock: true,
        approvalToken,
      })
      await refresh()
      return result.order
    },
    [refresh],
  )

  const saveSettings = useCallback(
    async (settings: Settings) => {
      await api.saveSettings(settings)
      await refresh()
    },
    [refresh],
  )

  const changePin = useCallback(
    async (userId: string, newPin: string, currentPin?: string) => {
      const result = await api.changePin(userId, newPin, currentPin)
      await refresh()
      return { signedOut: result.signedOut }
    },
    [refresh],
  )

  const updateUser = useCallback(
    async (
      id: string,
      input: {
        username?: string
        name?: string
        role?: 'owner' | 'kasir'
        active?: boolean
      },
    ) => {
      await api.updateUser(id, input)
      await refresh()
    },
    [refresh],
  )

  const createUser = useCallback(
    async (input: {
      username: string
      name: string
      role: 'owner' | 'kasir'
      pin: string
    }) => {
      const result = await api.createUser(input)
      await refresh()
      return result.user
    },
    [refresh],
  )

  const deleteUser = useCallback(
    async (id: string) => {
      await api.deleteUser(id)
      await refresh()
    },
    [refresh],
  )

  const resetDemo = useCallback(async () => {
    await api.resetDemo()
    await refresh()
    rawDispatch({ type: 'cart/clear' })
  }, [refresh])

  const authorize = useCallback(
    async (
      pin: string,
      purpose: 'discount_override' | 'order_refund',
      payload: Record<string, unknown>,
    ) => {
      const result = await api.createApproval({ pin, purpose, payload })
      return result.token
    },
    [],
  )

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      dispatch,
      refresh,
      login,
      logout,
      saveProduct,
      deleteProduct,
      receiveStock,
      adjustStock,
      saveCategory,
      deleteCategory,
      moveCategory,
      openShift,
      closeShift,
      addCashMovement,
      createOrder,
      refundOrder,
      saveSettings,
      changePin,
      updateUser,
      createUser,
      deleteUser,
      resetDemo,
      authorize,
    }),
    [
      state,
      dispatch,
      refresh,
      login,
      logout,
      saveProduct,
      deleteProduct,
      receiveStock,
      adjustStock,
      saveCategory,
      deleteCategory,
      moveCategory,
      openShift,
      closeShift,
      addCashMovement,
      createOrder,
      refundOrder,
      saveSettings,
      changePin,
      updateUser,
      createUser,
      deleteUser,
      resetDemo,
      authorize,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useApp must be used inside <AppProvider>')
  }
  return context
}

export function AppGate({ children }: { children: ReactNode }) {
  const { state } = useApp()
  if (!state.ready) {
    return (
      <div className="grid min-h-svh place-items-center bg-paper">
        <div className="flex flex-col items-center gap-3 text-muted">
          <img
            src="/logo.png"
            alt=""
            className="size-12 rounded-2xl shadow-card"
          />
          <p className="text-sm font-semibold">Menyambungkan ke server kasir…</p>
        </div>
      </div>
    )
  }
  return <>{children}</>
}
