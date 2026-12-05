import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import FormField from "../components/FormField.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import {
  createModerator,
  getModerators,
  setModeratorActive,
} from "../services/administration.js";

const emptyForm = { nom: "", email: "", telephone: "", password: "" };

function isModerator(user) {
  return (
    user &&
    Number.isInteger(user.id) &&
    typeof user.nom === "string" &&
    typeof user.email === "string" &&
    user.role === "MODERATEUR" &&
    typeof user.actif === "boolean"
  );
}

export default function AdminModerateursPage() {
  const [moderators, setModerators] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  useEffect(() => {
    let active = true;
    getModerators()
      .then((data) => {
        if (!Array.isArray(data) || !data.every(isModerator)) {
          throw new Error("La réponse de l'API des modérateurs est invalide.");
        }
        if (active) setModerators(data);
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

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setConfirmation("");
    setSaving(true);
    try {
      const moderator = await createModerator({
        nom: form.nom.trim(),
        email: form.email.trim(),
        telephone: form.telephone.trim(),
        password: form.password,
      });
      if (!isModerator(moderator)) {
        throw new Error("La réponse de création du modérateur est invalide.");
      }
      setModerators((current) => [moderator, ...current]);
      setForm(emptyForm);
      setConfirmation("Le compte modérateur a été créé.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(moderator) {
    setError("");
    setConfirmation("");
    setBusyId(moderator.id);
    try {
      const updatedModerator = await setModeratorActive(
        moderator.id,
        !moderator.actif,
      );
      if (
        !isModerator(updatedModerator) ||
        updatedModerator.id !== moderator.id
      ) {
        throw new Error("La réponse de mise à jour du modérateur est invalide.");
      }
      setModerators((current) =>
        current.map((item) =>
          item.id === moderator.id ? updatedModerator : item,
        ),
      );
      setConfirmId(null);
      setConfirmation(
        updatedModerator.actif
          ? "Le compte modérateur a été réactivé."
          : "Le compte modérateur a été désactivé.",
      );
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Administration"
          title="Modérateurs"
          description="Créez des comptes modérateur et gérez leur accès."
        />
        <Message type="success">{confirmation}</Message>
        <Message type="error">{error}</Message>
        <form className="form-card moderator-form" onSubmit={handleSubmit}>
          <h2>Créer un modérateur</h2>
          <FormField id="nom" label="Nom" value={form.nom} onChange={updateField} required />
          <div className="form-grid">
            <FormField id="email" label="E-mail" type="email" value={form.email} onChange={updateField} required />
            <FormField id="telephone" label="Téléphone" type="tel" value={form.telephone} onChange={updateField} required />
          </div>
          <FormField id="password" label="Mot de passe" type="password" value={form.password} onChange={updateField} required autoComplete="new-password" />
          <Button type="submit" disabled={saving || loading}>
            {saving ? "Création…" : "Créer le compte"}
          </Button>
        </form>

        <section className="panel-section">
          <h2>Comptes modérateur</h2>
          {loading && (
            <div className="loading-panel" role="status">
              Chargement des modérateurs…
            </div>
          )}
          {!loading && !error && moderators.length === 0 && (
            <div className="empty-panel">
              <h2>Aucun modérateur</h2>
            </div>
          )}
          {!loading && moderators.length > 0 && (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>E-mail</th>
                    <th>Téléphone</th>
                    <th>Compte</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {moderators.map((moderator) => (
                    <tr key={moderator.id}>
                      <td>{moderator.nom}</td>
                      <td>{moderator.email}</td>
                      <td>{moderator.telephone || "—"}</td>
                      <td>{moderator.actif ? "Actif" : "Désactivé"}</td>
                      <td>
                        {confirmId === moderator.id ? (
                          <div className="table-actions">
                            <span>{moderator.actif ? "Confirmer la désactivation ?" : "Confirmer la réactivation ?"}</span>
                            <Button variant={moderator.actif ? "danger" : "primary"} disabled={busyId === moderator.id} onClick={() => toggleActive(moderator)}>
                              {busyId === moderator.id ? "Mise à jour…" : "Confirmer"}
                            </Button>
                            <button type="button" className="text-button" onClick={() => setConfirmId(null)}>Annuler</button>
                          </div>
                        ) : (
                          <Button variant={moderator.actif ? "outline" : "primary"} disabled={busyId === moderator.id} onClick={() => setConfirmId(moderator.id)}>
                            {moderator.actif ? "Désactiver" : "Réactiver"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
    </AppShell>
  );
}
