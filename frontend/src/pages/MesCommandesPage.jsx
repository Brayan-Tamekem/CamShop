import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getClientOrders } from "../services/client.js";

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("fr-FR");
}

export default function MesCommandesPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getClientOrders()
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error("La réponse de l'API des commandes est invalide.");
        }
        if (active) setOrders(data);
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
          eyebrow="Votre espace"
          title="Mes commandes"
          description="Retrouvez vos achats, leur statut et les informations de chaque vendeur."
        />
        <Message type="error">{error}</Message>
        {loading && <div className="loading-panel" role="status">Chargement de vos commandes…</div>}
        {!loading && !error && orders.length === 0 && (
          <div className="empty-panel">
            <h2>Aucune commande pour le moment</h2>
            <p>Vos commandes apparaîtront ici après votre premier achat.</p>
            <Link className="button button--primary" to="/catalogue">Découvrir le catalogue</Link>
          </div>
        )}
        {!loading && !error && orders.length > 0 && (
          <div className="panel-section table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Commande</th>
                  <th>Date</th>
                  <th>Mode</th>
                  <th>Total</th>
                  <th>Statut</th>
                  <th>Détails</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>#{order.id}</td>
                    <td>{formatDate(order.date_creation)}</td>
                    <td>{order.mode}</td>
                    <td>{Number(order.total).toLocaleString("fr-FR")} FCFA</td>
                    <td><StatusBadge status={order.statut} /></td>
                    <td><Link to={`/commandes/${order.id}`}>Voir la commande</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}
