import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { Layout } from "./components/Layout";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AccountListPage } from "./pages/accounts/AccountListPage";
import { AccountDetailPage } from "./pages/accounts/AccountDetailPage";
import { AccountRequestPage } from "./pages/accounts/AccountRequestPage";
import { BeneficiaryListPage } from "./pages/beneficiaries/BeneficiaryListPage";
import { PaymentListPage } from "./pages/payments/PaymentListPage";
import { PaymentDetailPage } from "./pages/payments/PaymentDetailPage";
import { NewPaymentPage } from "./pages/payments/NewPaymentPage";
import { CardListPage } from "./pages/cards/CardListPage";
import { CardDetailPage } from "./pages/cards/CardDetailPage";
import { CardRequestPage } from "./pages/cards/CardRequestPage";
import { LoanListPage } from "./pages/loans/LoanListPage";
import { LoanDetailPage } from "./pages/loans/LoanDetailPage";
import { LoanSimulatorPage } from "./pages/loans/LoanSimulatorPage";
import { AdminAccountRequestsPage } from "./pages/admin/AdminAccountRequestsPage";
import { AdminCardRequestsPage } from "./pages/admin/AdminCardRequestsPage";
import { AdminLoanRequestsPage } from "./pages/admin/AdminLoanRequestsPage";

function Protected({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route path="/dashboard" element={<Protected><DashboardPage /></Protected>} />
          <Route path="/settings" element={<Protected><SettingsPage /></Protected>} />

          <Route path="/accounts" element={<Protected><AccountListPage /></Protected>} />
          <Route path="/accounts/request" element={<Protected><AccountRequestPage /></Protected>} />
          <Route path="/accounts/:id" element={<Protected><AccountDetailPage /></Protected>} />

          <Route path="/beneficiaries" element={<Protected><BeneficiaryListPage /></Protected>} />

          <Route path="/payments" element={<Protected><PaymentListPage /></Protected>} />
          <Route path="/payments/new" element={<Protected><NewPaymentPage /></Protected>} />
          <Route path="/payments/:id" element={<Protected><PaymentDetailPage /></Protected>} />

          <Route path="/cards" element={<Protected><CardListPage /></Protected>} />
          <Route path="/cards/request" element={<Protected><CardRequestPage /></Protected>} />
          <Route path="/cards/:id" element={<Protected><CardDetailPage /></Protected>} />

          <Route path="/loans" element={<Protected><LoanListPage /></Protected>} />
          <Route path="/loans/new" element={<Protected><LoanSimulatorPage /></Protected>} />
          <Route path="/loans/:id" element={<Protected><LoanDetailPage /></Protected>} />

          <Route path="/admin/account-requests" element={<Protected><AdminAccountRequestsPage /></Protected>} />
          <Route path="/admin/card-requests" element={<Protected><AdminCardRequestsPage /></Protected>} />
          <Route path="/admin/loan-requests" element={<Protected><AdminLoanRequestsPage /></Protected>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
