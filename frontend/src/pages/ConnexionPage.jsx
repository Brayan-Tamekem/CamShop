import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import FormField from "../components/FormField.jsx";
import Message from "../components/Message.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function getLoginDestination(role, requestedPath, getHomePath) {
  if (
    typeof requestedPath === "string" &&
    requestedPath.startsWith("/") &&
    !requestedPath.startsWith("//") &&
    requestedPath !== "/connexion"
  ) {
    return requestedPath;
  }
  return getHomePath(role);
}

export default function ConnexionPage() {
  const { signIn, getHomePath, getErrorMessage, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(
        getLoginDestination(user.role, location.state?.from, getHomePath),
        { replace: true },
      );
    }
  }, [getHomePath, location.state?.from, navigate, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await signIn({ email, password });
      navigate(
        getLoginDestination(session.role, location.state?.from, getHomePath),
        { replace: true },
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <section className="auth-layout">
        <div className="auth-copy">
          <p className="eyebrow">Bienvenue sur CamShop</p>
          <h1>Les belles trouvailles sont tout près.</h1>
          <p>
            Connectez-vous pour retrouver vos commandes et découvrir les
            boutiques locales.
          </p>
          <div className="auth-decoration" aria-hidden="true">
            <span>Des talents</span>
            <strong>100% locaux</strong>
          </div>
        </div>
        <form className="form-card auth-card" onSubmit={handleSubmit}>
          <div className="form-card-heading">
            <span className="eyebrow">Votre espace</span>
            <h2>Connexion</h2>
            <p>Renseignez vos identifiants pour continuer.</p>
          </div>
          <Message type="success">{location.state?.message}</Message>
          <Message type="error">{error}</Message>
          <FormField
            id="email"
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            placeholder="vous@exemple.com"
          />
          <FormField
            id="password"
            label="Mot de passe"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
            placeholder="Au moins 8 caractères"
          />
          <Button type="submit" disabled={loading}>
            {loading ? "Connexion…" : "Se connecter"}
          </Button>
          <p className="form-footnote">
            Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
          </p>
          <p className="form-footnote">
            Vous souhaitez vendre ?{" "}
            <Link to="/vendeur/devenir">Devenir vendeur</Link>
          </p>
        </form>
      </section>
    </AppShell>
  );
}
