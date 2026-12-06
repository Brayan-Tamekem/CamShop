import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getAdminStatistics } from "../services/administration.js";

const metrics = [
  { key: "utilisateurs", label: "Utilisateurs", hint: "Comptes inscrits" },
  {
    key: "nouveaux_utilisateurs_30j",
    label: "Nouveaux utilisateurs",
    hint: "30 derniers jours",
  },
  { key: "produits", label: "Produits", hint: "Toutes les fiches" },
  { key: "produits_actifs", label: "Produits actifs", hint: "Visibles au catalogue" },
  { key: "commandes", label: "Commandes", hint: "Toutes les commandes" },
  {
    key: "commandes_30j",
    label: "Commandes récentes",
    hint: "30 derniers jours",
  },
  {
    key: "commandes_en_attente",
    label: "À traiter",
    hint: "Commandes en attente",
  },
];

function isStatistics(data) {
  return (
    data &&
    metrics.every(
      ({ key }) => Number.isInteger(data[key]) && data[key] >= 0,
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
          description="Suivez les volumes et l’activité récente calculés par l’API."
        />
        <Message type="error">{error}</Message>
        {loading && (
          <div
            className="summary-grid summary-grid--skeleton"
            role="status"
            aria-label="Chargement des statistiques"
          >
            {metrics.map(({ key }) => (
              <article className="summary-card" key={key} aria-hidden="true">
                <span className="skeleton-line skeleton-line--short skeleton-shimmer" />
                <span className="skeleton-line skeleton-line--metric skeleton-shimmer" />
                <span className="skeleton-line skeleton-shimmer" />
              </article>
            ))}
          </div>
        )}
        {!loading && statistics && (
          <section className="summary-grid" aria-label="Statistiques de la plateforme">
            {metrics.map(({ key, label, hint }) => (
              <article className="summary-card" key={key}>
                <h2>{label}</h2>
                <p className="admin-statistic-value">
                  {statistics[key].toLocaleString("fr-FR")}
                </p>
                <p className="statistic-hint">{hint}</p>
              </article>
            ))}
          </section>
        )}
      </section>
    </AppShell>
  );
}
