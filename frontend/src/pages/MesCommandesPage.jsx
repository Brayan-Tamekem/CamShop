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
  const [statusFilter, setStatusFilter] = useState("TOUS");
  const [query, setQuery] = useState("");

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

  const visibleOrders = orders.filter((order) =>
    (statusFilter === "TOUS" || order.statut === statusFilter) &&
    (!query || String(order.id).includes(query.trim().replace(/^#/, ""))),
  );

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
            <div className="list-filters">
              <label className="form-field"><span>Rechercher par numéro</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ex. 42" /></label>
              <label className="form-field"><span>Statut</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="TOUS">Tous les statuts</option>
                <option value="EN_ATTENTE">En attente</option><option value="ACCEPTEE">Acceptée</option><option value="REFUSEE">Refusée</option><option value="EN_LIVRAISON">En livraison</option><option value="LIVREE">Livrée</option><option value="REMBOURSEE">Remboursée</option>
              </select></label>
              <span className="data-note">{visibleOrders.length} commande{visibleOrders.length === 1 ? "" : "s"}</span>
            </div>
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
                {visibleOrders.map((order) => (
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
            {visibleOrders.length === 0 && <p className="filter-empty">Aucune commande ne correspond à ces critères.</p>}
          </div>
        )}
      </section>
    </AppShell>
  );
}
