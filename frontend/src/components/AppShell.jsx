import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";

const roleLabels = {
  CLIENT: "Client",
  VENDEUR: "Espace marchand",
  MODERATEUR: "Modération",
  ADMIN: "Administration",
};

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
  const hasWorkspace = Boolean(user && user.role !== "CLIENT");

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
    <div className={`app-shell${hasWorkspace ? " app-shell--workspace" : ""}`}>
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
          inert={hasWorkspace && !menuOpen ? "" : undefined}
        >
          {!user && (
            <>
              <NavLink to="/catalogue" onClick={() => setMenuOpen(false)}>
                Catalogue
              </NavLink>
              <NavLink to="/panier" onClick={() => setMenuOpen(false)}>
                Panier{itemCount > 0 ? ` (${itemCount})` : ""}
              </NavLink>
              <NavLink to="/vendeur/devenir" onClick={() => setMenuOpen(false)}>
                Devenir vendeur
              </NavLink>
            </>
          )}
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
              {link.to === "/panier" && itemCount > 0
                ? ` (${itemCount})`
                : ""}
            </NavLink>
          ))}
          {!user && (
            <>
              <NavLink to="/connexion" onClick={() => setMenuOpen(false)}>
                Connexion
              </NavLink>
              <NavLink
                className="nav-cta"
                to="/inscription"
                onClick={() => setMenuOpen(false)}
              >
                Créer un compte
              </NavLink>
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
      <div className="app-workspace">
        {hasWorkspace && (
          <aside className="workspace-sidebar" aria-label={roleLabels[user.role]}>
            <div className="workspace-identity">
              <span className="workspace-role">{roleLabels[user.role]}</span>
              <strong>{user.nom || user.email}</strong>
              {user.nom && <span>{user.email}</span>}
            </div>
            <nav className="workspace-nav" aria-label={`Navigation ${roleLabels[user.role]}`}>
              {links.map((link) => (
                <NavLink
                  className={({ isActive }) =>
                    `workspace-link${isActive ? " workspace-link--active" : ""}`
                  }
                  key={link.to}
                  to={link.to}
                  end={link.to === "/moderateur/demandes-vendeurs"}
                >
                  {link.label}
                  {link.to === "/panier" && itemCount > 0 && (
                    <span className="workspace-count">{itemCount}</span>
                  )}
                </NavLink>
              ))}
            </nav>
            <button className="workspace-signout" type="button" onClick={signOut}>
              Déconnexion
            </button>
          </aside>
        )}
        <main className="site-main">{children}</main>
      </div>
      <footer className="site-footer">
        <span>CamShop · La marketplace camerounaise</span>
      </footer>
    </div>
  );
}
