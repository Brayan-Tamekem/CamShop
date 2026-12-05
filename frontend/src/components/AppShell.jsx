import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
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
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = user ? roleLinks[user.role] ?? [] : [];

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    function closeOnEscape(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to={user ? "/" : "/catalogue"}>
          <img className="brand-logo" src="/camshop-logo.svg" alt="CamShop" />
        </Link>
        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          <span />
          <span />
          <span />
        </button>
        <nav
          className={`main-nav${menuOpen ? " main-nav--open" : ""}`}
          id="primary-navigation"
          aria-label="Navigation principale"
        >
          {!user && (
            <>
              <Link to="/catalogue" onClick={() => setMenuOpen(false)}>
                Catalogue
              </Link>
              <Link to="/panier" onClick={() => setMenuOpen(false)}>
                Panier{itemCount > 0 ? ` (${itemCount})` : ""}
              </Link>
              <Link to="/vendeur/devenir" onClick={() => setMenuOpen(false)}>
                Devenir vendeur
              </Link>
            </>
          )}
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
              {link.to === "/panier" && itemCount > 0
                ? ` (${itemCount})`
                : ""}
            </Link>
          ))}
          {!user && (
            <>
              <Link to="/connexion" onClick={() => setMenuOpen(false)}>
                Connexion
              </Link>
              <Link
                className="nav-cta"
                to="/inscription"
                onClick={() => setMenuOpen(false)}
              >
                Créer un compte
              </Link>
            </>
          )}
          {user && (
            <div className="header-account">
              <button
                className="link-button"
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  signOut();
                }}
              >
                Déconnexion
              </button>
            </div>
          )}
        </nav>
      </header>
      {menuOpen && (
        <button
          className="menu-backdrop"
          type="button"
          aria-label="Fermer la navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <main className="site-main">{children}</main>
      <footer className="site-footer">
        <span>CamShop · La marketplace camerounaise</span>
        <span>Paiements mobiles simulés · Montants en FCFA</span>
      </footer>
    </div>
  );
}
