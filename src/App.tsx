import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import {
  RequireAuth,
  RequirePermission,
} from './components/auth/RequirePermission'
import { AppLayout } from './components/layout/AppLayout'
import { ToastProvider } from './components/ui/Toast'
import { OwnerApprovalProvider } from './features/auth/OwnerApprovalProvider'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { OrdersPage } from './pages/OrdersPage'
import { PosPage } from './pages/PosPage'
import { ProductsPage } from './pages/ProductsPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { ShiftPage } from './pages/ShiftPage'
import { AppGate, AppProvider } from './store/AppStore'

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppProvider>
          <AppGate>
            <OwnerApprovalProvider>
              <Routes>
                <Route path="login" element={<LoginPage />} />
                <Route element={<RequireAuth />}>
                  <Route element={<AppLayout />}>
                    <Route index element={<DashboardPage />} />
                    <Route path="kasir" element={<PosPage />} />
                    <Route path="shift" element={<ShiftPage />} />
                    <Route path="produk" element={<ProductsPage />} />
                    <Route path="transaksi" element={<OrdersPage />} />
                    <Route
                      path="pengaturan"
                      element={
                        <RequirePermission permission="settings:write">
                          <SettingsPage />
                        </RequirePermission>
                      }
                    />
                    <Route
                      path="laporan"
                      element={
                        <RequirePermission permission="report:view">
                          <ReportsPage />
                        </RequirePermission>
                      }
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Route>
              </Routes>
            </OwnerApprovalProvider>
          </AppGate>
        </AppProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}

export default App
