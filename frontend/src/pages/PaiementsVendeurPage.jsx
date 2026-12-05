import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getPayments } from "../services/seller.js";

const paymentStatuses = new Set(["BLOQUE", "LIBERE", "REMBOURSE"]);

function isPayment(payment) {
  return (
    payment &&
    Number.isInteger(payment.id) &&
    Number.isInteger(payment.commande_id) &&
    Number.isInteger(payment.montant) &&
    paymentStatuses.has(payment.statut) &&
    typeof payment.operateur === "string" &&
    typeof payment.numero === "string"
  );
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR");
}

export default function PaiementsVendeurPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPayments()
      .then((data) => {
        if (!Array.isArray(data) || !data.every(isPayment)) {
          throw new Error("La réponse de l'API des paiements est invalide.");
        }
        if (active) setPayments(data);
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
  }, []);

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Espace marchand"
          title="Paiements"
          description="Consultez les montants et l'état des paiements associés aux commandes de votre boutique."
        />
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement de vos paiements…
          </div>
        )}
        {!loading && !error && payments.length === 0 && (
          <div className="empty-panel">
            <h2>Aucun paiement</h2>
            <p>Les paiements de vos commandes apparaîtront ici.</p>
          </div>
        )}
        {!loading && payments.length > 0 && (
          <section className="panel-section">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Paiement</th>
                    <th>Commande</th>
                    <th>Opérateur</th>
                    <th>Numéro</th>
                    <th>Montant</th>
                    <th>Statut</th>
                    <th>Échéance</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>#{payment.id}</td>
                      <td>
                        <Link to={`/vendeur/commandes/${payment.commande_id}`}>
                          #{payment.commande_id}
                        </Link>
                      </td>
                      <td>{payment.operateur}</td>
                      <td>{payment.numero}</td>
                      <td>{payment.montant.toLocaleString("fr-FR")} FCFA</td>
                      <td><StatusBadge status={payment.statut} /></td>
                      <td>{formatDate(payment.echeance)}</td>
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
