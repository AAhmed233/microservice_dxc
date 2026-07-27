import { Link } from "react-router-dom";
import { listPayments } from "../../api/paymentsApi";
import { useAsync } from "../../hooks/useAsync";

export function PaymentListPage() {
  const { data, loading, error } = useAsync(() => listPayments(), []);

  return (
    <div>
      <div className="page-header">
        <h2>Virements</h2>
        <Link to="/payments/new" className="btn">
          Nouveau virement
        </Link>
      </div>

      {loading && <p className="empty-state">Chargement...</p>}
      {error && <div className="error-banner">{error}</div>}
      {data && data.length === 0 && <p className="empty-state">Aucun virement pour le moment.</p>}
      {data && data.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Compte source</th>
              <th>Compte destination</th>
              <th>Montant</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link to={`/payments/${p.id}`}>#{p.id}</Link>
                </td>
                <td>#{p.fromAccountId}</td>
                <td>#{p.toAccountId}</td>
                <td>{Number(p.amount).toFixed(2)} €</td>
                <td>
                  <span className={`badge ${p.status.toLowerCase()}`}>{p.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
