import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getSellerRequests } from "../services/moderation.js";

const statusOptions = [
  { value: "TOUS", label: "Tous les statuts" },
  { value: "EN_ATTENTE", label: "En attente" },
  { value: "VALIDE", label: "Validées" },
  { value: "REFUSE", label: "Refusées" },
];
const validStatuses = new Set(statusOptions.slice(1).map((option) => option.value));

export default function DemandesModerationPage() {
  const { getErrorMessage } = useAuth();
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState("EN_ATTENTE");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSellerRequests()
      .then((data) => {
        if (
          !Array.isArray(data) ||
          !data.every(
            (request) =>
              request &&
              Number.isInteger(request.id) &&
              Number.isInteger(request.utilisateur_id) &&
              typeof request.nom_boutique === "string" &&
              typeof request.numero_whatsapp === "string" &&
              typeof request.description === "string" &&
              typeof request.motif_refus === "string" &&
              validStatuses.has(request.statut),
          )
        ) {
          throw new Error("La réponse de l'API pour les demandes est invalide.");
        }
        if (active) setRequests(data);
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [getErrorMessage]);

  const visibleRequests = requests.filter(
    (request) => statusFilter === "TOUS" || request.statut === statusFilter,
  );

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Espace modérateur"
          title="Demandes vendeurs"
          description="Consultez les demandes et traitez uniquement celles qui sont en attente."
        />
        <div className="moderation-toolbar">
          <label className="form-field moderation-status-filter">
            <span>Filtrer par statut</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <span className="moderation-count">
            {visibleRequests.length} demande
            {visibleRequests.length === 1 ? "" : "s"}
          </span>
        </div>

        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement des demandes vendeurs…
          </div>
        )}
        {!loading && !error && visibleRequests.length === 0 && (
          <div className="empty-panel">
            <h2>Aucune demande pour ce statut</h2>
            <p>Choisissez un autre statut pour consulter les demandes.</p>
          </div>
        )}
        {!loading && !error && visibleRequests.length > 0 && (
          <section className="panel-section">
            <div className="table-scroll">
              <table className="data-table moderation-table">
                <thead>
                  <tr>
                    <th>Demande</th>
                    <th>Boutique</th>
                    <th>Numéro WhatsApp</th>
                    <th>Statut</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRequests.map((request) => (
                    <tr key={request.id}>
                      <td>#{request.id}</td>
                      <td>
                        <strong>{request.nom_boutique}</strong>
                        <small className="table-subtext">
                          Utilisateur #{request.utilisateur_id}
                        </small>
                      </td>
                      <td>{request.numero_whatsapp}</td>
                      <td>
                        <StatusBadge status={request.statut} />
                      </td>
                      <td>
                        <Link
                          className="moderation-detail-link"
                          to={`/moderateur/demandes-vendeurs/${request.id}`}
                        >
                          Voir le dossier
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </section>
    </AppShell>
  );
}
