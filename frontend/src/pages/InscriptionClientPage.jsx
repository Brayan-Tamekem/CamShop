import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import FormField from "../components/FormField.jsx";
import Message from "../components/Message.jsx";
import { getApiErrorMessage, registerClient } from "../services/auth.js";

export default function InscriptionClientPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    nom: "",
    email: "",
    telephone: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await registerClient(form);
      navigate("/connexion", {
        replace: true,
        state: { message: "Votre compte client a été créé. Vous pouvez vous connecter." },
      });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <section className="auth-layout auth-layout--single">
        <form className="form-card auth-card" onSubmit={handleSubmit}>
          <div className="form-card-heading">
            <span className="eyebrow">Rejoignez CamShop</span>
            <h1>Créer un compte client</h1>
            <p>Vos informations servent à votre compte et à vos commandes.</p>
          </div>
          <Message type="error">{error}</Message>
          <FormField
            id="nom"
            label="Nom complet"
            value={form.nom}
            onChange={updateField}
            required
            autoComplete="name"
          />
          <FormField
            id="email"
            label="Adresse e-mail"
            type="email"
            value={form.email}
            onChange={updateField}
            required
            autoComplete="email"
          />
          <FormField
            id="telephone"
            label="Téléphone"
            type="tel"
            value={form.telephone}
            onChange={updateField}
            required
            autoComplete="tel"
            placeholder="237XXXXXXXXX"
            pattern="237[0-9]{9}"
            onInvalid={(event) => {
              const message = event.currentTarget.validity.valueMissing
                ? "Le téléphone est obligatoire."
                : "Le téléphone doit être au format 237XXXXXXXXX (12 chiffres).";
              event.currentTarget.setCustomValidity(message);
            }}
            onInput={(event) => event.currentTarget.setCustomValidity("")}
          />
          <FormField
            id="password"
            label="Mot de passe"
            type="password"
            value={form.password}
            onChange={updateField}
            required
            minLength={8}
            autoComplete="new-password"
          />
          <p className="field-hint">8 caractères minimum.</p>
          <Button type="submit" disabled={loading}>
            {loading ? "Création du compte…" : "Créer mon compte"}
          </Button>
          <p className="form-footnote">
            Déjà inscrit ? <Link to="/connexion">Se connecter</Link>
          </p>
        </form>
      </section>
    </AppShell>
  );
}
