import React, { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getApiErrorMessage, login as loginRequest } from "../services/auth.js";
import { setAccessToken } from "../services/api.js";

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
      return "/connexion";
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
      setAccessToken(session.access);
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
      setAccessToken(null);
      setUser(null);
      navigate("/connexion", { replace: true });
    }

    window.addEventListener("camshop:session-expired", handleExpiredSession);
    return () =>
      window.removeEventListener(
        "camshop:session-expired",
        handleExpiredSession,
      );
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
    setAccessToken(session.access);
    setUser(session);
    return session;
  }

  function signOut() {
    sessionStorage.removeItem(sessionStorageKey);
    setAccessToken(null);
    setUser(null);
    navigate("/connexion", { replace: true });
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        signIn,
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
