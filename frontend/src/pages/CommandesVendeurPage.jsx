import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getSellerOrders, updateOrderStatus } from "../services/seller.js";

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

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR");
}

export default function CommandesVendeurPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [statusFilter, setStatusFilter] = useState("TOUS");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    getSellerOrders()
      .then((data) => {
        if (!Array.isArray(data) || !data.every(isOrder)) {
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

  async function changeStatus(order, statut) {
    setError("");
    setConfirmation("");
    setBusyId(order.id);
    try {
      const updatedOrder = await updateOrderStatus(order.id, statut);
      if (
        !isOrder(updatedOrder) ||
        updatedOrder.id !== order.id ||
        updatedOrder.statut !== statut
      ) {
        throw new Error("La réponse de mise à jour de la commande est invalide.");
      }
      setOrders((current) =>
        current.map((item) => (item.id === order.id ? updatedOrder : item)),
      );
      setConfirmation(`La commande #${order.id} est maintenant ${successLabels[statut]}.`);
      setPendingAction(null);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  const sortedOrders = [...orders].filter((order) =>
    (statusFilter === "TOUS" || order.statut === statusFilter) &&
    (!query || `${order.id} ${order.client_nom}`.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr"))),
  ).sort(
    (left, right) =>
      new Date(right.date_creation).getTime() -
      new Date(left.date_creation).getTime(),
  );

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Espace marchand"
          title="Commandes reçues"
          description="Consultez et traitez les commandes passées dans votre boutique."
        />
        <Message type="success">{confirmation}</Message>
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement de vos commandes…
          </div>
        )}
        {!loading && !error && orders.length === 0 && (
          <div className="empty-panel">
            <h2>Aucune commande reçue</h2>
            <p>Les commandes de votre boutique apparaîtront ici.</p>
          </div>
        )}
        {!loading && orders.length > 0 && (
          <section className="panel-section">
            <div className="list-filters">
              <label className="form-field"><span>Rechercher commande ou client</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Numéro ou nom du client" /></label>
              <label className="form-field"><span>Statut</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="TOUS">Tous les statuts</option><option value="EN_ATTENTE">À traiter</option><option value="ACCEPTEE">Acceptée</option><option value="REFUSEE">Refusée</option><option value="EN_LIVRAISON">En livraison</option><option value="LIVREE">Livrée</option><option value="REMBOURSEE">Remboursée</option></select></label>
              <span className="data-note">{sortedOrders.length} commande{sortedOrders.length === 1 ? "" : "s"}</span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Commande</th>
                    <th>Date</th>
                    <th>Client</th>
                    <th>Mode</th>
                    <th>Total</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <Link to={`/vendeur/commandes/${order.id}`}>
                          #{order.id}
                        </Link>
                      </td>
                      <td>{formatDate(order.date_creation)}</td>
                      <td>{order.client_nom}</td>
                      <td>{order.mode}</td>
                      <td>{order.total.toLocaleString("fr-FR")} FCFA</td>
                      <td><StatusBadge status={order.statut} /></td>
                      <td>
                        <div className="table-actions">
                          <Link to={`/vendeur/commandes/${order.id}`}>Détail</Link>
                          {(transitions[order.statut] ?? []).map((statut) => (
                            <Button
                              key={statut}
                              variant={statut === "REFUSEE" ? "danger" : "outline"}
                              disabled={busyId === order.id}
                              onClick={() => setPendingAction({ order, statut })}
                            >
                              {transitionLabels[statut]}
                            </Button>
                          ))}
                          {pendingAction?.order.id === order.id && (
                            <div
                              className="inline-confirmation"
                              role="group"
                              aria-label={`Confirmer ${transitionLabels[pendingAction.statut].toLowerCase()}`}
                            >
                              <span>
                                Confirmer {transitionLabels[pendingAction.statut].toLowerCase()} la commande ?
                              </span>
                              <Button
                                variant={pendingAction.statut === "REFUSEE" ? "danger" : "primary"}
                                disabled={busyId === order.id}
                                onClick={() => changeStatus(order, pendingAction.statut)}
                              >
                                {busyId === order.id ? "Mise à jour…" : "Confirmer"}
                              </Button>
                              <button
                                type="button"
                                className="text-button"
                                disabled={busyId === order.id}
                                onClick={() => setPendingAction(null)}
                              >
                                Annuler
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            {sortedOrders.length === 0 && <p className="filter-empty">Aucune commande ne correspond à ces critères.</p>}
            </div>
          </section>
        )}
      </section>
    </AppShell>
  );
}
