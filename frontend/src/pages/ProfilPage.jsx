import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import FormField from "../components/FormField.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getMyProfile, updateMyProfile } from "../services/client.js";

const emptyProfile = { nom: "", email: "", telephone: "", adresse: "" };

export default function ProfilPage() {
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    getMyProfile()
      .then((data) => {
        if (!data || typeof data.nom !== "string" || typeof data.email !== "string") {
          throw new Error("La réponse de l'API du profil est invalide.");
        }
        if (active) {
          setProfile({
            nom: data.nom,
            email: data.email,
            telephone: data.telephone ?? "",
            adresse: data.adresse ?? "",
          });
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

  function updateField(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const updated = await updateMyProfile({
        nom: profile.nom.trim(),
        telephone: profile.telephone.trim(),
        adresse: profile.adresse.trim(),
      });
      setProfile({
        nom: updated.nom,
        email: updated.email,
        telephone: updated.telephone ?? "",
        adresse: updated.adresse ?? "",
      });
      setSuccess("Votre profil a été mis à jour.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <section className="content-page narrow-page">
        <PageIntro
          eyebrow="Votre compte"
          title="Mon profil"
          description="Consultez et mettez à jour les informations de votre compte."
        />
        <Message type="error">{error}</Message>
        <Message type="success">{success}</Message>
        {loading && <div className="loading-panel" role="status">Chargement de votre profil…</div>}
        {!loading && !error && (
          <form className="form-card auth-card" onSubmit={handleSubmit}>
            <FormField
              id="profil-nom"
              label="Nom"
              value={profile.nom}
              onChange={(event) => updateField("nom", event.target.value)}
              required
              autoComplete="name"
            />
            <label className="form-field" htmlFor="profil-email">
              <span>Adresse e-mail</span>
              <input id="profil-email" type="email" value={profile.email} readOnly />
            </label>
            <FormField
              id="profil-telephone"
              label="Téléphone"
              type="tel"
              value={profile.telephone}
              onChange={(event) => updateField("telephone", event.target.value)}
              autoComplete="tel"
            />
            <FormField
              id="profil-adresse"
              label="Adresse"
              value={profile.adresse}
              onChange={(event) => updateField("adresse", event.target.value)}
              autoComplete="street-address"
            />
            <Button type="submit" disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer les modifications"}
            </Button>
          </form>
        )}
      </section>
    </AppShell>
  );
}


