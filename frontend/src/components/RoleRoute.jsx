import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function RoleRoute({ allowedRoles, children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to={user ? "/acces-refuse" : "/connexion"}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return children;
}
