import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getOrder, updateOrderStatus } from "../services/seller.js";

const orderStatuses = new Set([
  "EN_ATTENTE",
  "ACCEPTEE",
  "REFUSEE",
  "EN_LIVRAISON",
  "LIVREE",
  "REMBOURSEE",
]);
const orderModes = new Set(["WHATSAPP", "MOMO", "OM"]);
const transitions = {
  EN_ATTENTE: ["ACCEPTEE", "REFUSEE"],
  ACCEPTEE: ["EN_LIVRAISON"],
};
const transitionLabels = {
  ACCEPTEE: "Accepter",
  REFUSEE: "Refuser",
  EN_LIVRAISON: "En livraison",
};
const successLabels = {
  ACCEPTEE: "acceptée",
  REFUSEE: "refusée",
  EN_LIVRAISON: "en livraison",
};

function isOrder(order) {
  return (
    order &&
    Number.isInteger(order.id) &&
    Number.isInteger(order.client_id) &&
    Number.isInteger(order.vendeur_id) &&
    Number.isInteger(order.total) &&
    typeof order.date_creation === "string" &&
    orderModes.has(order.mode) &&
    orderStatuses.has(order.statut) &&
    Array.isArray(order.lignes) &&
    order.lignes.every(
      (line) =>
        line &&
        Number.isInteger(line.produit_id) &&
        Number.isInteger(line.quantite) &&
        Number.isInteger(line.prix_unitaire),
    )
  );
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR");
}

export default function DetailCommandeVendeurPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getOrder(id)
      .then((data) => {
        if (!isOrder(data) || String(data.id) !== id) {
          throw new Error("La réponse de l'API de la commande est invalide.");
        }
        if (active) setOrder(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  async function changeStatus(statut) {
    const prompts = {
      ACCEPTEE: `Accepter la commande #${id} ?`,
      REFUSEE: `Refuser la commande #${id} ? Cette action est définitive.`,
      EN_LIVRAISON: `Confirmer que la commande #${id} est en livraison ?`,
    };
    if (!window.confirm(prompts[statut])) return;
    setError("");
    setConfirmation("");
    setBusy(true);
    try {
      const updatedOrder = await updateOrderStatus(id, statut);
      if (
        !isOrder(updatedOrder) ||
        String(updatedOrder.id) !== id ||
        updatedOrder.statut !== statut
      ) {
        throw new Error("La réponse de mise à jour de la commande est invalide.");
      }
      setOrder(updatedOrder);
      setConfirmation(`La commande #${id} est maintenant ${successLabels[statut]}.`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  const codeConfirmation = order?.code_confirmation ?? order?.paiement?.code_confirmation;

  return (
    <AppShell>
      <section className="content-page narrow-page">
        <PageIntro
          eyebrow="Espace marchand · Commande"
          title={order ? `Commande #${order.id}` : "Détail de commande"}
          description="Consultez les articles et faites progresser la commande selon les transitions autorisées."
          action={
            <Link className="button button--outline" to="/vendeur/commandes">
              Retour aux commandes
            </Link>
          }
        />
        <Message type="success">{confirmation}</Message>
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement de la commande…
          </div>
        )}
        {!loading && !error && order && (
          <>
            <section className="panel-section">
              <div className="section-heading">
                <h2>Informations de la commande</h2>
                <StatusBadge status={order.statut} />
              </div>
              <dl className="detail-list">
                <div><dt>Client</dt><dd>#{order.client_id}</dd></div>
                <div><dt>Date</dt><dd>{formatDate(order.date_creation)}</dd></div>
                <div><dt>Mode</dt><dd>{order.mode}</dd></div>
                <div><dt>Adresse de livraison</dt><dd>{order.adresse_livraison || "—"}</dd></div>
                <div><dt>Total</dt><dd>{order.total.toLocaleString("fr-FR")} FCFA</dd></div>
              </dl>
              {order.mode !== "WHATSAPP" && codeConfirmation && (
                <div className="empty-panel">
                  <h3>Code de confirmation à communiquer au client</h3>
                  <p className="confirmation-code">{codeConfirmation}</p>
                </div>
              )}
            </section>
            <section className="panel-section">
              <div className="section-heading"><h2>Articles commandés</h2></div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr><th>Produit</th><th>Quantité</th><th>Prix unitaire</th><th>Sous-total</th></tr>
                  </thead>
                  <tbody>
                    {order.lignes.map((line) => (
                      <tr key={line.produit_id}>
                        <td>Produit #{line.produit_id}</td>
                        <td>{line.quantite}</td>
                        <td>{line.prix_unitaire.toLocaleString("fr-FR")} FCFA</td>
                        <td>{(line.quantite * line.prix_unitaire).toLocaleString("fr-FR")} FCFA</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            {(transitions[order.statut] ?? []).length > 0 && (
              <section className="panel-section">
                <div className="section-heading"><h2>Actions</h2></div>
                <div className="table-actions">
                  {(transitions[order.statut] ?? []).map((statut) => (
                    <Button
                      key={statut}
                      variant={statut === "REFUSEE" ? "danger" : "primary"}
                      disabled={busy}
                      onClick={() => changeStatus(statut)}
                    >
                      {busy ? "Mise à jour…" : transitionLabels[statut]}
                    </Button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </section>
    </AppShell>
  );
}
