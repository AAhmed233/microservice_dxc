import { Link, useParams } from "react-router-dom";
import { getPayment } from "../../api/paymentsApi";
import { useAsync } from "../../hooks/useAsync";

export function PaymentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useAsync(() => getPayment(id!), [id]);

  return (
    <div>
      <div className="page-header">
        <h2>Virement #{id}</h2>
        <Link to="/payments" className="btn secondary">
          ← Retour
        </Link>
      </div>

      {loading && <p className="empty-state">Chargement...</p>}
      {error && <div className="error-banner">{error}</div>}
      {data && (
        <div className="card">
          <table>
            <tbody>
              <tr>
                <th>Compte source</th>
                <td>
                  <Link to={`/accounts/${data.fromAccountId}`}>#{data.fromAccountId}</Link>
                </td>
              </tr>
              <tr>
                <th>Compte destination</th>
                <td>
                  <Link to={`/accounts/${data.toAccountId}`}>#{data.toAccountId}</Link>
                </td>
              </tr>
              <tr>
                <th>Montant</th>
                <td>{Number(data.amount).toFixed(2)} €</td>
              </tr>
              <tr>
                <th>Statut</th>
                <td>
                  <span className={`badge ${data.status.toLowerCase()}`}>{data.status}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
