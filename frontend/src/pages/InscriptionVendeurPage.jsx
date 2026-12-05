import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import FormField from "../components/FormField.jsx";
import Message from "../components/Message.jsx";
import { getApiErrorMessage, registerClient } from "../services/auth.js";
import { useAuth } from "../context/AuthContext.jsx";
import { createSellerRequest } from "../services/seller.js";

const whatsappPattern = /^237\d{9}$/;

export default function InscriptionVendeurPage() {
  const navigate = useNavigate();
  const { signIn, user } = useAuth();
  const [form, setForm] = useState({
    nom: "",
    email: "",
    telephone: "",
    password: "",
    nom_boutique: "",
    numero_whatsapp: "",
    description: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (user && user.role !== "CLIENT") {
      setError("Seuls les comptes CLIENT peuvent déposer une demande vendeur.");
      return;
    }

    if (!whatsappPattern.test(form.numero_whatsapp)) {
      setError("Le numéro WhatsApp doit contenir 12 chiffres et commencer par 237.");
      return;
    }

    setLoading(true);
    let clientAccountCreated = false;
    try {
      if (!accountCreated && !user) {
        await registerClient({
          nom: form.nom,
          email: form.email,
          telephone: form.telephone,
          password: form.password,
        });
        clientAccountCreated = true;
        setAccountCreated(true);
      }
      if (user?.role === "CLIENT") {
        clientAccountCreated = true;
        setAccountCreated(true);
      }
      if (!user) {
        await signIn({ email: form.email, password: form.password });
      }
      const request = await createSellerRequest({
        nom_boutique: form.nom_boutique,
        numero_whatsapp: form.numero_whatsapp,
        description: form.description,
      });
      navigate("/vendeur/ma-demande", {
        replace: true,
        state: { request, message: "Votre demande vendeur a été envoyée." },
      });
    } catch (requestError) {
      const detail = getApiErrorMessage(requestError);
      setError(
        accountCreated || clientAccountCreated
          ? `Votre compte client a été créé, mais la demande vendeur n'a pas été confirmée par l'API : ${detail}`
          : detail,
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <section className="auth-layout auth-layout--single">
        <form className="form-card auth-card" onSubmit={handleSubmit}>
          <div className="form-card-heading">
            <span className="eyebrow">Espace marchand</span>
            <h1>Devenir vendeur</h1>
            <p>Présentez votre boutique et envoyez votre demande de validation.</p>
          </div>
          <Message type="error">{error}</Message>
          {accountCreated && error && (
            <Message type="info">
              Votre compte client existe déjà. Vous pouvez réessayer l'envoi de
              la demande sans recréer le compte.
            </Message>
          )}
          {!user && (
            <>
              <div className="form-section-title">Vos informations</div>
              <FormField id="nom" label="Nom complet" value={form.nom} onChange={updateField} required autoComplete="name" />
              <FormField id="email" label="Adresse e-mail" type="email" value={form.email} onChange={updateField} required autoComplete="email" />
              <FormField id="telephone" label="Téléphone" type="tel" value={form.telephone} onChange={updateField} required autoComplete="tel" />
              <FormField id="password" label="Mot de passe" type="password" value={form.password} onChange={updateField} required minLength={8} autoComplete="new-password" />
            </>
          )}
          <div className="form-section-title">Votre boutique</div>
          <FormField id="nom_boutique" label="Nom de la boutique" value={form.nom_boutique} onChange={updateField} required />
          <FormField
            id="numero_whatsapp"
            label="Numéro WhatsApp"
            type="tel"
            value={form.numero_whatsapp}
            onChange={(event) => {
              event.currentTarget.setCustomValidity("");
              setError("");
              updateField(event);
            }}
            required
            pattern="237[0-9]{9}"
            placeholder="237XXXXXXXXX"
            onInvalid={(event) => {
              const message =
                "Le numéro WhatsApp doit contenir 12 chiffres et commencer par 237.";
              setError(message);
              event.currentTarget.setCustomValidity(
                message,
              );
            }}
          />
          <p className="field-hint">12 chiffres, préfixe 237 inclus.</p>
          <label className="form-field" htmlFor="description">
            <span>Description de la boutique</span>
            <textarea
              id="description"
              name="description"
              rows="4"
              value={form.description}
              onChange={updateField}
              placeholder="Présentez vos produits et votre activité"
            />
          </label>
          <Button type="submit" disabled={loading}>
            {loading ? "Envoi de la demande…" : "Envoyer ma demande"}
          </Button>
          <p className="form-footnote">
            Vous avez déjà un compte ? <Link to="/connexion">Se connecter</Link>
          </p>
        </form>
      </section>
    </AppShell>
  );
}
