import { useState, type FormEvent } from "react";
import { createBeneficiary, deleteBeneficiary, listBeneficiaries } from "../../api/beneficiariesApi";
import { useAsync } from "../../hooks/useAsync";

export function BeneficiaryListPage() {
  const { data, loading, error, reload } = useAsync(listBeneficiaries, []);
  const [label, setLabel] = useState("");
  const [iban, setIban] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      await createBeneficiary(label, iban);
      setLabel("");
      setIban("");
      reload();
    } catch (err: unknown) {
      const message = (err as { response?: { data?: string } })?.response?.data;
      setFormError(message ?? "Impossible d'ajouter ce bénéficiaire");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Supprimer ce bénéficiaire ?")) return;
    setDeletingId(id);
    try {
      await deleteBeneficiary(id);
      reload();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Bénéficiaires</h2>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Ajouter un bénéficiaire</h3>
        {formError && <div className="error-banner">{formError}</div>}
        <form className="form" onSubmit={handleSubmit}>
          <label>
            Nom du bénéficiaire
            <input value={label} onChange={(e) => setLabel(e.target.value)} required placeholder="Ex: Maman" />
          </label>
          <label>
            IBAN
            <input value={iban} onChange={(e) => setIban(e.target.value)} required placeholder="FR76..." />
          </label>
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Ajout..." : "Ajouter"}
          </button>
        </form>
      </div>

      <div className="card">
        {loading && <p className="empty-state">Chargement...</p>}
        {error && <div className="error-banner">{error}</div>}
        {data && data.length === 0 && <p className="empty-state">Aucun bénéficiaire enregistré.</p>}
        {data && data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>IBAN</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.map((b) => (
                <tr key={b.id}>
                  <td>{b.label}</td>
                  <td>{b.iban}</td>
                  <td>
                    <button
                      className="btn danger"
                      style={{ padding: "0.3rem 0.7rem", fontSize: "0.8rem" }}
                      onClick={() => handleDelete(b.id)}
                      disabled={deletingId === b.id}
                    >
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
