import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import FormField from "../components/FormField.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import {
  confirmMobilePaymentCode,
  confirmWhatsAppOrderReceipt,
  getClientOrder,
} from "../services/client.js";

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("fr-FR");
}

export default function DetailCommandePage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    getClientOrder(id)
      .then((data) => {
        if (!data || !Number.isInteger(data.id) || !Array.isArray(data.lignes)) {
          throw new Error("La réponse de l'API pour cette commande est invalide.");
        }
        if (String(data.id) !== id) {
          throw new Error("La réponse de l'API ne correspond pas à cette commande.");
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

  async function handleConfirmation(event, confirmationType) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setActionLoading(true);
    try {
      const updatedOrder = confirmationType === "WHATSAPP"
        ? await confirmWhatsAppOrderReceipt(id)
        : await confirmMobilePaymentCode(id, code);
      if (!updatedOrder || updatedOrder.id !== order.id) {
        throw new Error("La réponse de mise à jour de la commande est invalide.");
      }
      setOrder(updatedOrder);
      setCode("");
      setSuccess(
        confirmationType === "WHATSAPP"
          ? "Réception confirmée. Votre commande est marquée comme livrée."
          : "Code confirmé. Votre commande est livrée et le paiement est libéré.",
      );
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setActionLoading(false);
    }
  }

  const canConfirm = order?.statut === "EN_LIVRAISON";
  const isMobilePayment = order?.mode === "MOMO" || order?.mode === "OM";

  return (
    <AppShell>
      <section className="content-page narrow-page">
        <PageIntro
          eyebrow="Suivi de commande"
          title={order ? `Commande #${order.id}` : "Détail de commande"}
          description="Consultez le détail et confirmez la réception lorsque la commande est en livraison."
          action={<Link to="/commandes">Toutes mes commandes</Link>}
        />
        <Message type="error">{error}</Message>
        <Message type="success">{success}</Message>
        {loading && <div className="loading-panel" role="status">Chargement de la commande…</div>}
        {!loading && order && (
          <>
            <article className="request-card">
              <div className="request-card-heading">
                <div><span className="eyebrow">Commande #{order.id}</span><h2>{order.mode}</h2></div>
                <StatusBadge status={order.statut} />
              </div>
              <dl className="detail-list">
                <div><dt>Date</dt><dd>{formatDate(order.date_creation)}</dd></div>
                <div><dt>Vendeur</dt><dd>{order.vendeur_nom_boutique ?? "Boutique"}</dd></div>
                <div><dt>Adresse de livraison</dt><dd>{order.adresse_livraison}</dd></div>
                <div><dt>Total</dt><dd>{Number(order.total).toLocaleString("fr-FR")} FCFA</dd></div>
              </dl>
              <h3>Articles</h3>
              <ul>
                {order.lignes.map((line, index) => (
                  <li key={`${line.produit_id}-${index}`}>
                    {line.produit_nom ?? "Article"} × {line.quantite} · {Number(line.prix_unitaire).toLocaleString("fr-FR")} FCFA l'unité
                  </li>
                ))}
              </ul>
            </article>
            {canConfirm && order.mode === "WHATSAPP" && (
              <section className="panel-section">
                <h2>Confirmer la réception</h2>
                <p>Aucun code n'est requis pour une commande WhatsApp.</p>
                <Button disabled={actionLoading} onClick={(event) => handleConfirmation(event, "WHATSAPP")}>
                  {actionLoading ? "Confirmation…" : "J'ai reçu ma commande"}
                </Button>
              </section>
            )}
            {canConfirm && isMobilePayment && (
              <form className="panel-section moderator-form" onSubmit={(event) => handleConfirmation(event, "MOBILE")}>
                <h2>Confirmer avec le code reçu du vendeur</h2>
                <p>Le paiement reste simulé. Le code à six chiffres confirme la réception et libère le paiement.</p>
                <FormField
                  id="code-confirmation"
                  label="Code de confirmation"
                  type="text"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  required
                  pattern="[0-9]{6}"
                  placeholder="123456"
                  autoComplete="one-time-code"
                />
                <Button type="submit" disabled={actionLoading || code.length !== 6}>
                  {actionLoading ? "Vérification…" : "Confirmer le code"}
                </Button>
              </form>
            )}
          </>
        )}
      </section>
    </AppShell>
  );
}
