import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { createAccountRequest, listMyAccountRequests } from "../../api/accountRequestsApi";
import { useAsync } from "../../hooks/useAsync";

const statusLabels: Record<string, string> = {
  PENDING: "En attente",
  APPROVED: "Approuvée",
  REJECTED: "Refusée",
};

export function AccountRequestPage() {
  const { data, loading, error, reload } = useAsync(listMyAccountRequests, []);
  const [initialDeposit, setInitialDeposit] = useState("0");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    try {
      await createAccountRequest(Number(initialDeposit));
      setSubmitted(true);
      reload();
    } catch {
      setSubmitError("Impossible d'envoyer la demande");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Demander l'ouverture d'un compte</h2>
        <Link to="/accounts" className="btn secondary">
          ← Retour
        </Link>
      </div>

      <div className="card">
        {submitted && (
          <div className="stat-card" style={{ marginBottom: "1rem" }}>
            Votre demande a été envoyée à un conseiller. Vous serez notifié dès qu'elle sera traitée.
          </div>
        )}
        {submitError && <div className="error-banner">{submitError}</div>}
        <form className="form" onSubmit={handleSubmit}>
          <label>
            Dépôt initial souhaité
            <input
              type="number"
              step="0.01"
              min="0"
              value={initialDeposit}
              onChange={(e) => setInitialDeposit(e.target.value)}
              required
            />
          </label>
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Envoi..." : "Envoyer la demande"}
          </button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Mes demandes</h3>
        {loading && <p className="empty-state">Chargement...</p>}
        {error && <div className="error-banner">{error}</div>}
        {data && data.length === 0 && <p className="empty-state">Aucune demande envoyée.</p>}
        {data && data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Dépôt initial</th>
                <th>Statut</th>
                <th>Compte créé</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>{Number(r.initialDeposit).toFixed(2)} €</td>
                  <td>
                    <span className={`status-pill ${r.status.toLowerCase()}`}>{statusLabels[r.status]}</span>
                  </td>
                  <td>
                    {r.resultingAccountId ? <Link to={`/accounts/${r.resultingAccountId}`}>#{r.resultingAccountId}</Link> : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
