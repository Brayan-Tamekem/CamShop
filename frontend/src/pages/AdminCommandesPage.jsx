import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getAdminOrdersAndPayments } from "../services/administration.js";

const orderStatuses = new Set([
  "EN_ATTENTE",
  "ACCEPTEE",
  "REFUSEE",
  "EN_LIVRAISON",
  "LIVREE",
  "REMBOURSEE",
]);
const paymentStatuses = new Set(["BLOQUE", "LIBERE", "REMBOURSE"]);
const orderModes = new Set(["WHATSAPP", "MOMO", "OM"]);

function isOrder(order) {
  return (
    order &&
    Number.isInteger(order.id) &&
    Number.isInteger(order.client_id) &&
    Number.isInteger(order.vendeur_id) &&
    typeof order.client_nom === "string" &&
    typeof order.vendeur_nom_boutique === "string" &&
    Number.isInteger(order.total) &&
    typeof order.date_creation === "string" &&
    orderModes.has(order.mode) &&
    orderStatuses.has(order.statut) &&
    Array.isArray(order.lignes) &&
    order.lignes.every(
      (line) =>
        line &&
        Number.isInteger(line.produit_id) &&
        typeof line.produit_nom === "string" &&
        Number.isInteger(line.quantite) &&
        Number.isInteger(line.prix_unitaire),
    )
  );
}

function isPayment(payment) {
  return (
    payment &&
    Number.isInteger(payment.id) &&
    Number.isInteger(payment.commande_id) &&
    Number.isInteger(payment.montant) &&
    paymentStatuses.has(payment.statut)
  );
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR");
}

export default function AdminCommandesPage() {
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("TOUS");

  useEffect(() => {
    let active = true;
    getAdminOrdersAndPayments()
      .then(({ orders: orderData, payments: paymentData }) => {
        if (
          !Array.isArray(orderData) ||
          !orderData.every(isOrder) ||
          !Array.isArray(paymentData) ||
          !paymentData.every(isPayment)
        ) {
          throw new Error("La réponse de l'API des commandes est invalide.");
        }
        if (active) {
          setOrders(orderData);
          setPayments(paymentData);
        }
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

  const paymentsByOrder = new Map(
    payments.map((payment) => [payment.commande_id, payment]),
  );
  const visibleOrders = orders.filter((order) =>
    (statusFilter === "TOUS" || order.statut === statusFilter) &&
    (!query || `${order.id} ${order.client_nom} ${order.vendeur_nom_boutique}`.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr"))),
  );

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Administration"
          title="Commandes et paiements"
          description="Vue d'ensemble en lecture seule des commandes et des statuts de paiement."
        />
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement des commandes…
          </div>
        )}
        {!loading && !error && orders.length === 0 && (
          <div className="empty-panel">
            <h2>Aucune commande</h2>
          </div>
        )}
        {!loading && !error && orders.length > 0 && (
          <section className="panel-section">
            <div className="list-filters">
              <label className="form-field"><span>Rechercher une commande</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Référence, client ou boutique" /></label>
              <label className="form-field"><span>Statut</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="TOUS">Tous les statuts</option><option value="EN_ATTENTE">En attente</option><option value="ACCEPTEE">Acceptée</option><option value="REFUSEE">Refusée</option><option value="EN_LIVRAISON">En livraison</option><option value="LIVREE">Livrée</option><option value="REMBOURSEE">Remboursée</option></select></label>
              <span className="data-note">{visibleOrders.length} commande{visibleOrders.length === 1 ? "" : "s"}</span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Commande</th>
                    <th>Date</th>
                    <th>Client</th>
                    <th>Vendeur</th>
                    <th>Mode</th>
                    <th>Total</th>
                    <th>Statut commande</th>
                    <th>Statut paiement</th>
                    <th>Lignes</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((order) => {
                    const payment = paymentsByOrder.get(order.id);
                    return (
                      <tr key={order.id}>
                        <td>#{order.id}</td>
                        <td>{formatDate(order.date_creation)}</td>
                        <td>{order.client_nom}</td>
                        <td>{order.vendeur_nom_boutique}</td>
                        <td>{order.mode}</td>
                        <td>{order.total.toLocaleString("fr-FR")} FCFA</td>
                        <td>
                          <StatusBadge status={order.statut} />
                        </td>
                        <td>
                          {payment ? (
                            <StatusBadge status={payment.statut} />
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <details className="order-lines">
                            <summary>{order.lignes.length} article(s)</summary>
                            <ul>
                              {order.lignes.map((line) => (
                                <li key={line.produit_id}>
                                  {line.produit_nom} × {line.quantite}{" "}
                                  ·{" "}
                                  {line.prix_unitaire.toLocaleString("fr-FR")}{" "}
                                  FCFA
                                </li>
                              ))}
                            </ul>
                          </details>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            {visibleOrders.length === 0 && <p className="filter-empty">Aucune commande ne correspond à ces critères.</p>}
            </div>
          </section>
        )}
      </section>
    </AppShell>
  );
}
