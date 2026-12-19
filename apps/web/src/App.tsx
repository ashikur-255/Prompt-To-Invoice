import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store, setSession, type RootState } from './app/store/store';
import { useMeQuery } from './services/endpoints';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './features/marketing/LandingPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './features/auth/ResetPasswordPage';
import { VerifyEmailPage } from './features/auth/VerifyEmailPage';
import { OnboardingPage } from './features/onboarding/OnboardingPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { AiInvoicePage } from './features/ai-invoice/AiInvoicePage';
import { InvoicesPage } from './features/invoices/InvoicesPage';
import { CreateInvoicePage } from './features/invoices/CreateInvoicePage';
import { InvoiceDetailPage } from './features/invoices/InvoiceDetailPage';
import { ClientsPage } from './features/clients/ClientsPage';
import { ClientDetailPage } from './features/clients/ClientDetailPage';
import { BusinessProfilesPage } from './features/businesses/BusinessProfilesPage';
import { PaymentsPage } from './features/payments/PaymentsPage';
import { AnalyticsPage } from './features/analytics/AnalyticsPage';
import { BillingPage } from './features/subscriptions/BillingPage';
import { TeamPage } from './features/team/TeamPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { AdminLayout } from './features/admin/AdminLayout';
import { AdminOverviewPage } from './features/admin/AdminOverviewPage';
import {
  AdminOrganizationsPage,
  AdminUsersPage,
  AdminSubscriptionsPage,
  AdminPlansPage,
  AdminPlatformPaymentsPage,
  AdminInvoicePaymentsPage,
} from './features/admin/AdminTenantModules';
import {
  AdminAiUsagePage,
  AdminAnalyticsPage,
  AdminSupportPage,
  AdminAuditLogsPage,
  AdminSecurityPage,
  AdminIntegrationsPage,
  AdminSystemHealthPage,
  AdminSettingsPage,
} from './features/admin/AdminOperationsModules';
import { AdminLoginPage } from './features/admin/AdminLoginPage';
import { PublicPaymentPage } from './features/payments/PublicPaymentPage';

function AdminProtectedRoute() {
  const dispatch = useDispatch();
  const user = useSelector((s: RootState) => s.auth.user);
  const { data, isLoading, isError } = useMeQuery();

  useEffect(() => {
    if (data) {
      dispatch(setSession(data));
    }
  }, [data, dispatch]);

  if (isLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#101C35] text-sm text-white/80">
        Loading Super Admin Console...
      </div>
    );
  }

  if (isError && !user) {
    return <Navigate to="/admin/login" replace />;
  }

  return <AdminLayout />;
}

function ProtectedRoutes() {
  const dispatch = useDispatch();
  const user = useSelector((s: RootState) => s.auth.user);
  const { data, isLoading, isError } = useMeQuery();

  useEffect(() => {
    if (data) {
      dispatch(setSession(data));
    }
  }, [data, dispatch]);

  if (isLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] text-sm text-[#697586]">
        Loading PromptToInvoice...
      </div>
    );
  }

  if (isError && !user) {
    return <Navigate to="/login" replace />;
  }

  return <AppShell />;
}

export function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/pay/:token" element={<PublicPaymentPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminProtectedRoute />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="organizations" element={<AdminOrganizationsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
            <Route path="plans" element={<AdminPlansPage />} />
            <Route path="platform-payments" element={<AdminPlatformPaymentsPage />} />
            <Route path="invoice-payments" element={<AdminInvoicePaymentsPage />} />
            <Route path="ai-usage" element={<AdminAiUsagePage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="support" element={<AdminSupportPage />} />
            <Route path="audit-logs" element={<AdminAuditLogsPage />} />
            <Route path="security" element={<AdminSecurityPage />} />
            <Route path="integrations" element={<AdminIntegrationsPage />} />
            <Route path="system-health" element={<AdminSystemHealthPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          <Route element={<ProtectedRoutes />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/ai-invoice" element={<AiInvoicePage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/invoices/new" element={<CreateInvoicePage />} />
            <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
            <Route path="/clients" element={<ClientsPage />} />
            <Route path="/clients/:id" element={<ClientDetailPage />} />
            <Route path="/businesses" element={<BusinessProfilesPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Provider>
  );
}

export default App;
