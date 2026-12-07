import React, { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getApiErrorMessage,
  login as loginRequest,
} from "../services/auth.js";
import { setAuthTokens } from "../services/api.js";
import { getMyProfile } from "../services/client.js";

const AuthContext = createContext(null);
const sessionStorageKey = "camshop.auth";
const allowedRoles = new Set(["CLIENT", "VENDEUR", "MODERATEUR", "ADMIN"]);

export function getHomePath(role) {
  switch (role) {
    case "CLIENT":
      return "/catalogue";
    case "VENDEUR":
      return "/vendeur/tableau-de-bord";
    case "MODERATEUR":
      return "/moderateur/demandes-vendeurs";
    case "ADMIN":
      return "/admin/statistiques";
    default:
      return "/catalogue";
  }
}

function readSession() {
  const storedSession = sessionStorage.getItem(sessionStorageKey);
  if (!storedSession) return null;

  try {
    const session = JSON.parse(storedSession);
    if (
      typeof session.access === "string" &&
      typeof session.refresh === "string" &&
      typeof session.nom === "string" &&
      allowedRoles.has(session.role)
    ) {
      setAuthTokens(session.access, session.refresh);
      return session;
    }
  } catch (error) {
    console.error("La session CamShop enregistrée est illisible.", error);
  }

  sessionStorage.removeItem(sessionStorageKey);
  return null;
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(readSession);

  useEffect(() => {
    function handleExpiredSession() {
      sessionStorage.removeItem(sessionStorageKey);
      setAuthTokens(null, null);
      setUser(null);
      navigate("/connexion", {
        replace: true,
        state: { message: "Votre session a expiré. Veuillez vous reconnecter." },
      });
    }

    function handleRefreshedTokens(event) {
      const { access, refresh, role, nom } = event.detail;
      setUser((current) => {
        if (!current) return current;
        const updated = {
          ...current,
          access,
          refresh,
          role: allowedRoles.has(role) ? role : current.role,
          nom: typeof nom === "string" ? nom : current.nom,
        };
        sessionStorage.setItem(sessionStorageKey, JSON.stringify(updated));
        return updated;
      });
    }

    window.addEventListener("camshop:session-expired", handleExpiredSession);
    window.addEventListener("camshop:tokens-refreshed", handleRefreshedTokens);
    return () => {
      window.removeEventListener(
        "camshop:session-expired",
        handleExpiredSession,
      );
      window.removeEventListener(
        "camshop:tokens-refreshed",
        handleRefreshedTokens,
      );
    };
  }, [navigate]);

  async function signIn(credentials) {
    const session = await loginRequest(credentials);
    if (
      typeof session.access !== "string" ||
      typeof session.refresh !== "string" ||
      typeof session.nom !== "string" ||
      !allowedRoles.has(session.role)
    ) {
      throw new Error("La réponse de connexion de l'API est invalide.");
    }

    sessionStorage.setItem(sessionStorageKey, JSON.stringify(session));
    setAuthTokens(session.access, session.refresh);
    setUser(session);
    return session;
  }

  async function refreshSession() {
    if (!user) return null;
    const profile = await getMyProfile();
    if (!allowedRoles.has(profile.role)) return null;
    const updated = { ...user, role: profile.role, nom: profile.nom };
    sessionStorage.setItem(sessionStorageKey, JSON.stringify(updated));
    setUser(updated);
    return profile;
  }

  function signOut() {
    sessionStorage.removeItem(sessionStorageKey);
    setAuthTokens(null, null);
    setUser(null);
    navigate("/connexion", { replace: true });
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        signIn,
        refreshSession,
        signOut,
        getHomePath,
        getErrorMessage: getApiErrorMessage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit être utilisé dans un AuthProvider.");
  }
  return context;
}
