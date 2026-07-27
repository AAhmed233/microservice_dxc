import { useState } from "react";
import { Link } from "react-router-dom";
import { approveCardRequest, listAllCardRequests, rejectCardRequest } from "../../api/cardRequestsApi";
import { useAsync } from "../../hooks/useAsync";

const statusLabels: Record<string, string> = {
  PENDING: "En attente",
  APPROVED: "Approuvée",
  REJECTED: "Refusée",
};

export function AdminCardRequestsPage() {
  const { data, loading, error, reload } = useAsync(listAllCardRequests, []);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [limits, setLimits] = useState<Record<number, string>>({});

  function limitFor(id: number, fallback: number) {
    return limits[id] ?? String(fallback);
  }

  async function handleApprove(id: number, fallback: number) {
    setBusyId(id);
    try {
      await approveCardRequest(id, Number(limitFor(id, fallback)));
      reload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(id: number) {
    setBusyId(id);
    try {
      await rejectCardRequest(id);
      reload();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Demandes de cartes</h2>
      </div>

      {loading && <p className="empty-state">Chargement...</p>}
      {error && <div className="error-banner">{error}</div>}
      {data && data.length === 0 && <p className="empty-state">Aucune demande.</p>}
      {data && data.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Demandeur</th>
              <th>Compte</th>
              <th>Plafond souhaité</th>
              <th>Statut</th>
              <th>Plafond à valider</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id}>
                <td>#{r.id}</td>
                <td>{r.ownerUsername}</td>
                <td>
                  <Link to={`/accounts/${r.accountId}`}>#{r.accountId}</Link>
                </td>
                <td>{Number(r.requestedDailyLimit).toFixed(2)} €</td>
                <td>
                  <span className={`status-pill ${r.status.toLowerCase()}`}>{statusLabels[r.status]}</span>
                </td>
                <td>
                  {r.status === "PENDING" && (
                    <input
                      type="number"
                      step="0.01"
                      value={limitFor(r.id, r.requestedDailyLimit)}
                      onChange={(e) => setLimits((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      style={{ width: "100px", padding: "0.3rem 0.5rem" }}
                    />
                  )}
                </td>
                <td>
                  {r.status === "PENDING" && (
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        className="btn"
                        style={{ padding: "0.3rem 0.7rem", fontSize: "0.8rem" }}
                        onClick={() => handleApprove(r.id, r.requestedDailyLimit)}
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
