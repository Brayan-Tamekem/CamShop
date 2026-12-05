import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";

const roleLinks = {
  CLIENT: [
    { to: "/catalogue", label: "Catalogue" },
    { to: "/panier", label: "Panier" },
    { to: "/commandes", label: "Mes commandes" },
    { to: "/profil", label: "Profil" },
    { to: "/vendeur/ma-demande", label: "Ma demande vendeur" },
    { to: "/vendeur/devenir", label: "Devenir vendeur" },
  ],
  VENDEUR: [
    { to: "/vendeur/tableau-de-bord", label: "Tableau de bord" },
    { to: "/vendeur/produits", label: "Produits" },
    { to: "/vendeur/commandes", label: "Commandes reçues" },
    { to: "/vendeur/paiements", label: "Paiements" },
  ],
  MODERATEUR: [
    { to: "/moderateur/demandes-vendeurs", label: "Demandes vendeurs" },
  ],
  ADMIN: [
    { to: "/admin/utilisateurs", label: "Utilisateurs" },
    { to: "/admin/moderateurs", label: "Modérateurs" },
    { to: "/admin/produits", label: "Produits" },
    { to: "/admin/commandes", label: "Commandes" },
    { to: "/admin/categories", label: "Catégories" },
    { to: "/admin/statistiques", label: "Statistiques" },
  ],
};

export default function AppShell({ children }) {
  const { user, signOut } = useAuth();
  const { itemCount } = useCart();
  const links = user ? roleLinks[user.role] ?? [] : [];

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to={user ? "/" : "/catalogue"}>
          <img className="brand-logo" src="/camshop-logo.svg" alt="CamShop" />
        </Link>
        <nav className="main-nav" aria-label="Navigation principale">
          {!user && (
            <>
              <Link to="/catalogue">Catalogue</Link>
              <Link to="/panier">Panier{itemCount > 0 ? ` (${itemCount})` : ""}</Link>
              <Link to="/vendeur/devenir">Devenir vendeur</Link>
            </>
          )}
          {links.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label}
              {link.to === "/panier" && itemCount > 0
                ? ` (${itemCount})`
                : ""}
            </Link>
          ))}
          {!user && (
            <>
              <Link to="/connexion">Connexion</Link>
              <Link className="nav-cta" to="/inscription">
                Créer un compte
              </Link>
            </>
          )}
        </nav>
        {user && (
          <div className="header-account">
            <span className="user-greeting">Bonjour, {user.nom}</span>
            <button className="link-button" type="button" onClick={signOut}>
              Déconnexion
            </button>
          </div>
        )}
      </header>
      <main className="site-main">{children}</main>
      <footer className="site-footer">
        <span>CamShop · La marketplace camerounaise</span>
        <span>Paiements mobiles simulés · Montants en FCFA</span>
      </footer>
    </div>
  );
}
