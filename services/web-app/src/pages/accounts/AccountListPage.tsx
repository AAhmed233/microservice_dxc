import { Link } from "react-router-dom";
import { listAccounts } from "../../api/accountsApi";
import { useAsync } from "../../hooks/useAsync";

export function AccountListPage() {
  const { data, loading, error } = useAsync(listAccounts, []);

  return (
    <div>
      <div className="page-header">
        <h2>Comptes</h2>
        <Link to="/accounts/request" className="btn">
          Demander un compte
        </Link>
      </div>

      {loading && <p className="empty-state">Chargement...</p>}
      {error && <div className="error-banner">{error}</div>}
      {data && data.length === 0 && <p className="empty-state">Aucun compte pour le moment.</p>}
      {data && data.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>IBAN</th>
              <th>Solde</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.map((a) => (
              <tr key={a.id}>
                <td>#{a.id}</td>
                <td>{a.iban}</td>
                <td>{Number(a.balance).toFixed(2)} €</td>
                <td>
                  <Link to={`/accounts/${a.id}`}>Détails →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
