import { Link } from "react-router-dom";
import { listLoans } from "../../api/loansApi";
import { useAsync } from "../../hooks/useAsync";

export function LoanListPage() {
  const { data, loading, error } = useAsync(() => listLoans(), []);

  return (
    <div>
      <div className="page-header">
        <h2>Prêts</h2>
        <Link to="/loans/new" className="btn">
          Simuler un prêt
        </Link>
      </div>

      {loading && <p className="empty-state">Chargement...</p>}
      {error && <div className="error-banner">{error}</div>}
      {data && data.length === 0 && <p className="empty-state">Aucun prêt pour le moment.</p>}
      {data && data.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Compte</th>
              <th>Montant</th>
              <th>Taux</th>
              <th>Durée</th>
              <th>Mensualité</th>
            </tr>
          </thead>
          <tbody>
            {data.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link to={`/loans/${l.id}`}>#{l.id}</Link>
                </td>
                <td>
                  <Link to={`/accounts/${l.accountId}`}>#{l.accountId}</Link>
                </td>
                <td>{Number(l.principal).toFixed(2)} €</td>
                <td>{l.annualInterestRate}%</td>
                <td>{l.termMonths} mois</td>
                <td>{Number(l.monthlyPayment).toFixed(2)} €</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
