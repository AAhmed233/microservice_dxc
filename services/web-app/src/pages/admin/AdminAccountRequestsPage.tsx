import { useState } from "react";
import { approveAccountRequest, listAllAccountRequests, rejectAccountRequest } from "../../api/accountRequestsApi";
import { useAsync } from "../../hooks/useAsync";

const statusLabels: Record<string, string> = {
  PENDING: "En attente",
  APPROVED: "Approuvée",
  REJECTED: "Refusée",
};

export function AdminAccountRequestsPage() {
  const { data, loading, error, reload } = useAsync(listAllAccountRequests, []);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function handleApprove(id: number) {
    setBusyId(id);
    try {
      await approveAccountRequest(id);
      reload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(id: number) {
    setBusyId(id);
    try {
      await rejectAccountRequest(id);
      reload();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Demandes d'ouverture de compte</h2>
      </div>

      {loading && <p className="empty-state">Chargement...</p>}
      {error && <div className="error-banner">{error}</div>}
      {data && data.length === 0 && <p className="empty-state">Aucune demande.</p>}
      {data && data.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Utilisateur</th>
              <th>Dépôt initial</th>
              <th>Statut</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id}>
                <td>#{r.id}</td>
                <td>{r.username}</td>
                <td>{Number(r.initialDeposit).toFixed(2)} €</td>
                <td>
                  <span className={`status-pill ${r.status.toLowerCase()}`}>{statusLabels[r.status]}</span>
                </td>
                <td>
                  {r.status === "PENDING" && (
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        className="btn"
                        style={{ padding: "0.3rem 0.7rem", fontSize: "0.8rem" }}
                        onClick={() => handleApprove(r.id)}
                        disabled={busyId === r.id}
                      >
                        Approuver
                      </button>
                      <button
                        className="btn danger"
                        style={{ padding: "0.3rem 0.7rem", fontSize: "0.8rem" }}
                        onClick={() => handleReject(r.id)}
                        disabled={busyId === r.id}
                      >
                        Refuser
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
