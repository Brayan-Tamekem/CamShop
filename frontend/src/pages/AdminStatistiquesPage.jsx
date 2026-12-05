import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getAdminStatistics } from "../services/administration.js";

const metricLabels = {
  utilisateurs: "Utilisateurs",
  produits: "Produits",
  commandes: "Commandes",
};

function isStatistics(data) {
  return (
    data &&
    Object.keys(metricLabels).every(
      (key) => Number.isInteger(data[key]) && data[key] >= 0,
    )
  );
}

export default function AdminStatistiquesPage() {
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAdminStatistics()
      .then((data) => {
        if (!isStatistics(data)) {
          throw new Error("La réponse de l'API des statistiques est invalide.");
        }
        if (active) setStatistics(data);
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
          eyebrow="Administration"
          title="Tableau de bord"
          description="Suivez les décomptes de la plateforme fournis par l'API."
        />
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement des statistiques…
          </div>
        )}
        {!loading && statistics && (
          <section className="summary-grid" aria-label="Statistiques de la plateforme">
            {Object.entries(metricLabels).map(([key, label]) => (
              <article className="summary-card" key={key}>
                <h2>{label}</h2>
                <p className="admin-statistic-value">
                  {statistics[key].toLocaleString("fr-FR")}
                </p>
              </article>
            ))}
          </section>
        )}
      </section>
    </AppShell>
  );
}
