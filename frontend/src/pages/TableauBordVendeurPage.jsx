import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getSellerOrders, getSellerProducts } from "../services/seller.js";

const orderStatuses = new Set([
  "EN_ATTENTE",
  "ACCEPTEE",
  "REFUSEE",
  "EN_LIVRAISON",
  "LIVREE",
  "REMBOURSEE",
]);

function isProduct(product) {
  return (
    product &&
    Number.isInteger(product.id) &&
    Number.isInteger(product.stock) &&
    product.stock >= 0
  );
}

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
    orderStatuses.has(order.statut) &&
    Array.isArray(order.lignes)
  );
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("fr-FR");
}

export default function TableauBordVendeurPage() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getSellerProducts(), getSellerOrders()])
      .then(([productData, orderData]) => {
        if (
          !Array.isArray(productData) ||
          !productData.every(isProduct) ||
          !Array.isArray(orderData) ||
          !orderData.every(isOrder)
        ) {
          throw new Error("La réponse de l'API du tableau de bord est invalide.");
        }
        if (active) {
          setProducts(productData);
          setOrders(orderData);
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

  const pendingOrders = orders.filter(
    (order) => order.statut === "EN_ATTENTE",
  ).length;
  const unavailableProducts = products.filter(
    (product) => product.stock === 0,
  ).length;
  const recentOrders = [...orders]
    .sort(
      (left, right) =>
        new Date(right.date_creation).getTime() -
        new Date(left.date_creation).getTime(),
    )
    .slice(0, 5);

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Espace marchand"
          title="Tableau de bord"
          description="Un aperçu de l'activité récente de votre boutique."
          action={
            <Link
              className="button button--outline"
              to="/vendeur/produits"
            >
              Gérer mes produits
            </Link>
          }
        />
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement du tableau de bord…
          </div>
        )}
        {!loading && !error && (
          <>
            <div className="stats-grid">
              <article className="stat-card">
                <span>Mes produits</span>
                <strong>{products.length}</strong>
                <small>Produits enregistrés</small>
              </article>
              <article className="stat-card">
                <span>Commandes en attente</span>
                <strong>{pendingOrders}</strong>
                <small>À traiter</small>
              </article>
              <article className="stat-card">
                <span>Produits indisponibles</span>
                <strong>{unavailableProducts}</strong>
                <small>Stock à zéro</small>
              </article>
            </div>
            <section className="panel-section">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Suivi des commandes</p>
                  <h2>Commandes récentes</h2>
                </div>
                <Link to="/vendeur/commandes">Toutes les commandes</Link>
              </div>
              {recentOrders.length === 0 ? (
                <div className="empty-panel">
                  <h2>Aucune commande</h2>
                  <p>Les commandes de votre boutique apparaîtront ici.</p>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Référence</th>
                        <th>Client</th>
                        <th>Date</th>
                        <th>Total</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td>#{order.id}</td>
                          <td>{order.client_nom}</td>
                          <td>{formatDate(order.date_creation)}</td>
                          <td>
                            {order.total.toLocaleString("fr-FR")} FCFA
                          </td>
                          <td>
                            <StatusBadge status={order.statut} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </AppShell>
  );
}
