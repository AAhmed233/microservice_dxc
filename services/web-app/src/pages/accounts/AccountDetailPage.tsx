import { Link, useParams } from "react-router-dom";
import { getAccount } from "../../api/accountsApi";
import { listPayments } from "../../api/paymentsApi";
import { listCards } from "../../api/cardsApi";
import { listLoans } from "../../api/loansApi";
import { useAsync } from "../../hooks/useAsync";

export function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const account = useAsync(() => getAccount(id!), [id]);
  const payments = useAsync(() => listPayments(id), [id]);
  const cards = useAsync(() => listCards(id), [id]);
  const loans = useAsync(() => listLoans(id), [id]);

  return (
    <div>
      <div className="page-header">
        <h2>Compte #{id}</h2>
        <Link to="/accounts" className="btn secondary">
          ← Retour
        </Link>
      </div>

      {account.loading && <p className="empty-state">Chargement...</p>}
      {account.error && <div className="error-banner">{account.error}</div>}
      {account.data && (
        <div className="card">
          <div className="stat-grid" style={{ marginBottom: 0 }}>
            <div>
              <div className="label" style={{ color: "var(--color-text-muted)", fontSize: "0.8rem" }}>
                IBAN
              </div>
              <div style={{ fontWeight: 600 }}>{account.data.iban}</div>
            </div>
            <div>
              <div className="label" style={{ color: "var(--color-text-muted)", fontSize: "0.8rem" }}>
                Solde
              </div>
              <div style={{ fontWeight: 600 }}>{Number(account.data.balance).toFixed(2)} €</div>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Virements liés</h3>
        {payments.data && payments.data.length === 0 && (
          <p className="empty-state">Aucun virement pour ce compte.</p>
        )}
        {payments.data && payments.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>De</th>
                <th>Vers</th>
                <th>Montant</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {payments.data.map((p) => (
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

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Cartes liées</h3>
        {cards.data && cards.data.length === 0 && <p className="empty-state">Aucune carte pour ce compte.</p>}
        {cards.data && cards.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Numéro</th>
                <th>Plafond</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {cards.data.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link to={`/cards/${c.id}`}>#{c.id}</Link>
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

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Prêts liés</h3>
        {loans.data && loans.data.length === 0 && <p className="empty-state">Aucun prêt pour ce compte.</p>}
        {loans.data && loans.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Montant</th>
                <th>Taux</th>
                <th>Durée</th>
                <th>Mensualité</th>
              </tr>
            </thead>
            <tbody>
              {loans.data.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link to={`/loans/${l.id}`}>#{l.id}</Link>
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
    </div>
  );
}
