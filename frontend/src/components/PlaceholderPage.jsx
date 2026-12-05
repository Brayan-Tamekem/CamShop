import React from "react";
import AppShell from "./AppShell.jsx";
import PageIntro from "./PageIntro.jsx";

export default function PlaceholderPage({ title, description }) {
  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="CamShop"
          title={title}
          description={description ?? "Cet écran sera complété dans la prochaine étape."}
        />
        <div className="empty-panel">
          <span className="empty-panel-mark" aria-hidden="true">C</span>
          <p>Votre espace {title.toLowerCase()} s’affichera ici.</p>
        </div>
      </section>
    </AppShell>
  );
}
