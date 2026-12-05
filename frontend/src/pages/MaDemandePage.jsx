import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getMySellerRequest } from "../services/seller.js";

const validStatuses = new Set(["EN_ATTENTE", "VALIDE", "REFUSE"]);

function isSellerRequest(data) {
  return (
    data &&
    Number.isInteger(data.id) &&
    Number.isInteger(data.utilisateur_id) &&
    typeof data.nom_boutique === "string" &&
    typeof data.numero_whatsapp === "string" &&
    typeof data.description === "string" &&
    typeof data.motif_refus === "string" &&
    validStatuses.has(data.statut)
  );
}

export default function MaDemandePage() {
  const location = useLocation();
  const { user, getErrorMessage } = useAuth();
  const [request, setRequest] = useState(location.state?.request ?? null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getMySellerRequest()
      .then((data) => {
        if (!isSellerRequest(data)) {
          throw new Error("La réponse de l'API pour votre demande est invalide.");
        }
        if (active) setRequest(data);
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

  return (
    <AppShell>
      <section className="content-page narrow-page">
        <PageIntro eyebrow="Espace marchand" title="Ma demande" description="Suivez l'état de validation de votre boutique." />
        <Message type="success">{location.state?.message}</Message>
        {request?.statut === "VALIDE" && user?.role !== "VENDEUR" && (
          <Message type="info">
            Votre demande est validée. Déconnectez-vous puis reconnectez-vous
            pour accéder à votre espace vendeur.
          </Message>
        )}
        {loading && <div className="loading-panel" role="status">Chargement de votre demande…</div>}
        <Message type="error">{error}</Message>
        {request && (
          <article className="request-card">
            <div className="request-card-heading">
              <div><span className="eyebrow">Boutique</span><h2>{request.nom_boutique}</h2></div>
              <StatusBadge status={request.statut} />
            </div>
            <dl className="detail-list">
              <div><dt>Numéro WhatsApp</dt><dd>{request.numero_whatsapp}</dd></div>
              <div><dt>Description</dt><dd>{request.description || "—"}</dd></div>
              {request.statut === "REFUSE" && (
                <div><dt>Motif du refus</dt><dd>{request.motif_refus}</dd></div>
              )}
            </dl>
          </article>
        )}
      </section>
    </AppShell>
  );
}
