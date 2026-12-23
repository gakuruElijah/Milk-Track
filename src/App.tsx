import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './components/Toast';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { DeliveriesPage } from './pages/DeliveriesPage';
import { ClientsListPage } from './pages/ClientsListPage';
import { ClientDetailsPage } from './pages/ClientDetailsPage';
import { ClientFormPage } from './pages/ClientFormPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { SupplierDetailsPage } from './pages/SupplierDetailsPage';
import { RecordPurchasePage } from './pages/RecordPurchasePage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/deliveries" element={<DeliveriesPage />} />
                  <Route path="/clients" element={<ClientsListPage />} />
                  <Route path="/clients/new" element={<ClientFormPage />} />
                  <Route path="/clients/:id" element={<ClientDetailsPage />} />
                  <Route path="/clients/:id/edit" element={<ClientFormPage />} />
                  <Route path="/suppliers" element={<SuppliersPage />} />
                  <Route path="/suppliers/purchase/new" element={<RecordPurchasePage />} />
                  <Route path="/suppliers/:id" element={<SupplierDetailsPage />} />
                  <Route path="/payments" element={<PaymentsPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
