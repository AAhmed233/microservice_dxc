import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { listAccounts } from "../../api/accountsApi";
import { listBeneficiaries } from "../../api/beneficiariesApi";
import { createPayment } from "../../api/paymentsApi";
import { useAsync } from "../../hooks/useAsync";

export function NewPaymentPage() {
  const navigate = useNavigate();
  const accounts = useAsync(listAccounts, []);
  const beneficiaries = useAsync(listBeneficiaries, []);

  const [fromAccountId, setFromAccountId] = useState("");
  const [beneficiaryId, setBeneficiaryId] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payment = await createPayment(Number(fromAccountId), Number(beneficiaryId), Number(amount));
      navigate(`/payments/${payment.id}`);
    } catch {
      setError("Impossible de créer le virement");
    } finally {
      setSubmitting(false);
    }
  }

  const noBeneficiaries = beneficiaries.data?.length === 0;

  return (
    <div>
      <div className="page-header">
        <h2>Nouveau virement</h2>
      </div>
      <div className="card">
        {error && <div className="error-banner">{error}</div>}
        {noBeneficiaries && (
          <div className="stat-card" style={{ marginBottom: "1rem" }}>
            Vous n'avez aucun bénéficiaire enregistré. <Link to="/beneficiaries">Ajoutez-en un</Link> avant de faire un
            virement.
          </div>
        )}
        <form className="form" onSubmit={handleSubmit}>
          <label>
            Compte source
            <select value={fromAccountId} onChange={(e) => setFromAccountId(e.target.value)} required>
              <option value="" disabled>
                Sélectionner un compte
              </option>
              {accounts.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  #{a.id} — {a.iban} ({Number(a.balance).toFixed(2)} €)
                </option>
              ))}
            </select>
          </label>
          <label>
            Bénéficiaire
            <select value={beneficiaryId} onChange={(e) => setBeneficiaryId(e.target.value)} required>
              <option value="" disabled>
                Sélectionner un bénéficiaire
              </option>
              {beneficiaries.data?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label} — {b.iban}
                </option>
              ))}
            </select>
          </label>
          <label>
            Montant
            <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </label>
          <button className="btn" type="submit" disabled={submitting || noBeneficiaries}>
            {submitting ? "Envoi..." : "Effectuer le virement"}
          </button>
        </form>
      </div>
    </div>
  );
}
