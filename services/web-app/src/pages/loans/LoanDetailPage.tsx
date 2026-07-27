import { Link, useParams } from "react-router-dom";
import { getLoan } from "../../api/loansApi";
import { useAsync } from "../../hooks/useAsync";

export function LoanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useAsync(() => getLoan(id!), [id]);

  return (
    <div>
      <div className="page-header">
        <h2>Prêt #{id}</h2>
        <Link to="/loans" className="btn secondary">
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
                <th>Compte</th>
                <td>
                  <Link to={`/accounts/${data.accountId}`}>#{data.accountId}</Link>
                </td>
              </tr>
              <tr>
                <th>Montant emprunté</th>
                <td>{Number(data.principal).toFixed(2)} €</td>
              </tr>
              <tr>
                <th>Taux annuel</th>
                <td>{data.annualInterestRate}%</td>
              </tr>
              <tr>
                <th>Durée</th>
                <td>{data.termMonths} mois</td>
              </tr>
              <tr>
                <th>Mensualité</th>
                <td>{Number(data.monthlyPayment).toFixed(2)} €</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
