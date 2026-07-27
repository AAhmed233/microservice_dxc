import { Link } from "react-router-dom";
import { listCards } from "../../api/cardsApi";
import { useAsync } from "../../hooks/useAsync";

export function CardListPage() {
  const { data, loading, error } = useAsync(() => listCards(), []);

  return (
    <div>
      <div className="page-header">
        <h2>Cartes</h2>
        <Link to="/cards/request" className="btn">
          Demander une carte
        </Link>
      </div>

      {loading && <p className="empty-state">Chargement...</p>}
      {error && <div className="error-banner">{error}</div>}
      {data && data.length === 0 && <p className="empty-state">Aucune carte pour le moment.</p>}
      {data && data.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Compte</th>
              <th>Numéro</th>
              <th>Plafond journalier</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link to={`/cards/${c.id}`}>#{c.id}</Link>
                </td>
                <td>
                  <Link to={`/accounts/${c.accountId}`}>#{c.accountId}</Link>
                </td>
                <td>{c.maskedNumber}</td>
                <td>{Number(c.dailyLimit).toFixed(2)} €</td>
                <td>
                  <span className={`badge ${c.status.toLowerCase()}`}>{c.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
