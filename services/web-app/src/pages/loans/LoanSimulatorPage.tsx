import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { listAccounts } from "../../api/accountsApi";
import { estimateMonthlyPayment } from "../../api/loansApi";
import { createLoanRequest, listMyLoanRequests } from "../../api/loanRequestsApi";
import { useAsync } from "../../hooks/useAsync";

const statusLabels: Record<string, string> = {
  PENDING: "En attente",
  APPROVED: "Approuvée",
  REJECTED: "Refusée",
};

export function LoanSimulatorPage() {
  const accounts = useAsync(listAccounts, []);
  const requests = useAsync(listMyLoanRequests, []);

  const [accountId, setAccountId] = useState("");
  const [principal, setPrincipal] = useState("10000");
  const [indicativeRate, setIndicativeRate] = useState("3.5");
  const [termMonths, setTermMonths] = useState("24");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const simulatedMonthly = useMemo(() => {
    const p = Number(principal);
    const r = Number(indicativeRate);
    const t = Number(termMonths);
    if (!p || !t) return null;
    return estimateMonthlyPayment(p, r, t);
  }, [principal, indicativeRate, termMonths]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await createLoanRequest(Number(accountId), Number(principal), Number(termMonths));
      setSubmitted(true);
      requests.reload();
    } catch {
      setError("Impossible d'envoyer la demande");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Simuler et demander un prêt</h2>
      </div>
      <div className="card">
        {submitted && (
          <div className="stat-card" style={{ marginBottom: "1rem" }}>
            Votre demande a été envoyée. Un conseiller fixera le taux définitif et validera le prêt.
          </div>
        )}
        {error && <div className="error-banner">{error}</div>}
        <form className="form" onSubmit={handleSubmit}>
          <label>
            Compte lié
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
              <option value="" disabled>
                Sélectionner un compte
              </option>
              {accounts.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  #{a.id} — {a.iban}
                </option>
              ))}
            </select>
          </label>
          <label>
            Montant emprunté
            <input
              type="number"
              step="0.01"
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
              required
            />
          </label>
          <label>
            Taux indicatif (%) — estimation seulement, fixé par un conseiller à la validation
            <input
              type="number"
              step="0.01"
              value={indicativeRate}
              onChange={(e) => setIndicativeRate(e.target.value)}
            />
          </label>
          <label>
            Durée (mois)
            <input
              type="number"
              value={termMonths}
              onChange={(e) => setTermMonths(e.target.value)}
              required
            />
          </label>

          {simulatedMonthly !== null && (
            <div className="stat-card">
              <div className="label">Mensualité estimée</div>
              <div className="value">{simulatedMonthly.toFixed(2)} €</div>
            </div>
          )}

          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Envoi..." : "Envoyer la demande"}
          </button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Mes demandes</h3>
        {requests.data && requests.data.length === 0 && <p className="empty-state">Aucune demande envoyée.</p>}
        {requests.data && requests.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Compte</th>
                <th>Montant</th>
                <th>Durée</th>
                <th>Statut</th>
                <th>Prêt créé</th>
              </tr>
            </thead>
            <tbody>
              {requests.data.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>
                    <Link to={`/accounts/${r.accountId}`}>#{r.accountId}</Link>
                  </td>
                  <td>{Number(r.principal).toFixed(2)} €</td>
                  <td>{r.termMonths} mois</td>
                  <td>
                    <span className={`status-pill ${r.status.toLowerCase()}`}>{statusLabels[r.status]}</span>
                  </td>
                  <td>{r.resultingLoanId ? <Link to={`/loans/${r.resultingLoanId}`}>#{r.resultingLoanId}</Link> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
