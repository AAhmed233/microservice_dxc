import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import { AnimatedNumber } from "../components/AnimatedNumber";
import { listAccounts } from "../api/accountsApi";
import { listPayments } from "../api/paymentsApi";
import { listCards } from "../api/cardsApi";
import { listLoans } from "../api/loansApi";
import { listAllAccountRequests } from "../api/accountRequestsApi";
import { listAllCardRequests } from "../api/cardRequestsApi";
import { listAllLoanRequests } from "../api/loanRequestsApi";
import { useAsync } from "../hooks/useAsync";

export function DashboardPage() {
  const { isAdmin } = useAuth();
  const { t } = useLanguage();
  const accounts = useAsync(listAccounts, []);
  const payments = useAsync(() => listPayments(), []);
  const cards = useAsync(() => listCards(), []);
  const loans = useAsync(() => listLoans(), []);

  const accountRequests = useAsync(listAllAccountRequests, [isAdmin]);
  const cardRequests = useAsync(listAllCardRequests, [isAdmin]);
  const loanRequests = useAsync(listAllLoanRequests, [isAdmin]);

  const totalBalance = accounts.data?.reduce((sum, a) => sum + Number(a.balance), 0) ?? 0;

  if (isAdmin) {
    const pendingAccounts = accountRequests.data?.filter((r) => r.status === "PENDING").length ?? "…";
    const pendingCards = cardRequests.data?.filter((r) => r.status === "PENDING").length ?? "…";
    const pendingLoans = loanRequests.data?.filter((r) => r.status === "PENDING").length ?? "…";

    return (
      <div>
        <div className="page-header">
          <h2>{t("dashboard.adminTitle")}</h2>
        </div>
        <div className="stat-grid">
          <div className="stat-card">
            <div className="label">{t("dashboard.adminAccountsTotal")}</div>
            <div className="value">{accounts.data?.length ?? "…"}</div>
          </div>
          <div className="stat-card">
            <div className="label">{t("dashboard.pendingAccounts")}</div>
            <div className="value">{pendingAccounts}</div>
          </div>
          <div className="stat-card">
            <div className="label">{t("dashboard.pendingCards")}</div>
            <div className="value">{pendingCards}</div>
          </div>
          <div className="stat-card">
            <div className="label">{t("dashboard.pendingLoans")}</div>
            <div className="value">{pendingLoans}</div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>{t("dashboard.quickActions")}</h3>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Link to="/admin/account-requests" className="btn">
              {t("nav.accountRequests")}
            </Link>
            <Link to="/admin/card-requests" className="btn">
              {t("nav.cardRequests")}
            </Link>
            <Link to="/admin/loan-requests" className="btn">
              {t("nav.loanRequests")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h2>{t("dashboard.title")}</h2>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">{t("dashboard.accounts")}</div>
          <div className="value">{accounts.data ? <AnimatedNumber value={accounts.data.length} /> : "…"}</div>
        </div>
        <div className="stat-card">
          <div className="label">{t("dashboard.totalBalance")}</div>
          <div className="value">
            {accounts.data ? <AnimatedNumber value={totalBalance} decimals={2} suffix=" €" /> : "…"}
          </div>
        </div>
        <div className="stat-card">
          <div className="label">{t("dashboard.payments")}</div>
          <div className="value">{payments.data ? <AnimatedNumber value={payments.data.length} /> : "…"}</div>
        </div>
        <div className="stat-card">
          <div className="label">{t("dashboard.activeCards")}</div>
          <div className="value">
            {cards.data ? (
              <AnimatedNumber value={cards.data.filter((c) => c.status === "ACTIVE").length} />
            ) : (
              "…"
            )}
          </div>
        </div>
        <div className="stat-card">
          <div className="label">{t("dashboard.loans")}</div>
          <div className="value">{loans.data ? <AnimatedNumber value={loans.data.length} /> : "…"}</div>
        </div>
      </div>

      {accounts.data && accounts.data.length === 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{t("dashboard.welcomeTitle")}</h3>
          <p>{t("dashboard.welcomeText")}</p>
          <Link to="/accounts/request" className="btn">
            {t("dashboard.requestAccount")}
          </Link>
        </div>
      )}

      {accounts.data && accounts.data.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{t("dashboard.recentAccounts")}</h3>
          {accounts.loading && <p className="empty-state">Chargement...</p>}
          {accounts.error && <div className="error-banner">{accounts.error}</div>}
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>IBAN</th>
                <th>Solde</th>
              </tr>
            </thead>
            <tbody>
              {accounts.data.slice(0, 5).map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link to={`/accounts/${a.id}`}>#{a.id}</Link>
                  </td>
                  <td>{a.iban}</td>
                  <td>{Number(a.balance).toFixed(2)} €</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: "0.75rem" }}>
            <Link to="/accounts">{t("dashboard.viewAll")}</Link>
          </div>
        </div>
      )}
    </div>
  );
}
