import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { blockCard, getCard } from "../../api/cardsApi";
import { useAsync } from "../../hooks/useAsync";

export function CardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useAsync(() => getCard(id!), [id]);
  const [blocking, setBlocking] = useState(false);

  async function handleBlock() {
    if (!confirm("Confirmer l'opposition sur cette carte ?")) return;
    setBlocking(true);
    try {
      await blockCard(id!);
      reload();
    } finally {
      setBlocking(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Carte #{id}</h2>
        <Link to="/cards" className="btn secondary">
          ← Retour
        </Link>
      </div>

      {loading && <p className="empty-state">Chargement...</p>}
      {error && <div className="error-banner">{error}</div>}
      {data && (
        <div className="card">
          <table style={{ marginBottom: "1.25rem" }}>
            <tbody>
              <tr>
                <th>Compte</th>
                <td>
                  <Link to={`/accounts/${data.accountId}`}>#{data.accountId}</Link>
                </td>
              </tr>
              <tr>
                <th>Numéro</th>
                <td>{data.maskedNumber}</td>
              </tr>
              <tr>
                <th>Plafond journalier</th>
                <td>{Number(data.dailyLimit).toFixed(2)} €</td>
              </tr>
              <tr>
                <th>Statut</th>
                <td>
                  <span className={`badge ${data.status.toLowerCase()}`}>{data.status}</span>
                </td>
              </tr>
            </tbody>
          </table>
          {data.status === "ACTIVE" && (
            <button className="btn danger" onClick={handleBlock} disabled={blocking}>
              {blocking ? "Blocage..." : "Faire opposition"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
