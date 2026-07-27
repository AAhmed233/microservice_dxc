import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { listAccounts } from "../../api/accountsApi";
import { createCardRequest, listMyCardRequests } from "../../api/cardRequestsApi";
import { useAsync } from "../../hooks/useAsync";

const statusLabels: Record<string, string> = {
  PENDING: "En attente",
  APPROVED: "Approuvée",
  REJECTED: "Refusée",
};

export function CardRequestPage() {
  const accounts = useAsync(listAccounts, []);
  const requests = useAsync(listMyCardRequests, []);

  const [accountId, setAccountId] = useState("");
  const [dailyLimit, setDailyLimit] = useState("500");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await createCardRequest(Number(accountId), Number(dailyLimit));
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
        <h2>Demander une carte</h2>
        <Link to="/cards" className="btn secondary">
          ← Retour
        </Link>
      </div>

      <div className="card">
        {submitted && (
          <div className="stat-card" style={{ marginBottom: "1rem" }}>
            Votre demande a été envoyée à un conseiller, qui validera le plafond définitif.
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
            Plafond journalier souhaité
            <input
              type="number"
              step="0.01"
              value={dailyLimit}
              onChange={(e) => setDailyLimit(e.target.value)}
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
        {requests.data && requests.data.length === 0 && <p className="empty-state">Aucune demande envoyée.</p>}
        {requests.data && requests.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Compte</th>
                <th>Plafond souhaité</th>
                <th>Statut</th>
                <th>Carte créée</th>
              </tr>
            </thead>
            <tbody>
              {requests.data.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>
                    <Link to={`/accounts/${r.accountId}`}>#{r.accountId}</Link>
                  </td>
                  <td>{Number(r.requestedDailyLimit).toFixed(2)} €</td>
                  <td>
                    <span className={`status-pill ${r.status.toLowerCase()}`}>{statusLabels[r.status]}</span>
                  </td>
                  <td>{r.resultingCardId ? <Link to={`/cards/${r.resultingCardId}`}>#{r.resultingCardId}</Link> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
