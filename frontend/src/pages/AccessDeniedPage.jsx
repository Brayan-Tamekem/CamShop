import React from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getHomePath, useAuth } from "../context/AuthContext.jsx";

export default function AccessDeniedPage() {
  const { user } = useAuth();

  return (
    <AppShell>
      <section className="content-page narrow-page">
        <PageIntro
          eyebrow="Accès restreint"
          title="Cette page n’est pas accessible avec votre rôle."
          description="Votre compte reste connecté. Utilisez votre espace pour continuer."
          action={
            <Link className="button button--primary" to={getHomePath(user?.role)}>
              Retour à mon espace
            </Link>
          }
        />
      </section>
    </AppShell>
  );
}
