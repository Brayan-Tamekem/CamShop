import React from "react";

const labels = {
  EN_ATTENTE: "En attente",
  ACCEPTEE: "Acceptée",
  REFUSEE: "Refusée",
  EN_LIVRAISON: "En livraison",
  LIVREE: "Livrée",
  REMBOURSEE: "Remboursée",
  VALIDE: "Validée",
  REFUSE: "Refusée",
  BLOQUE: "Bloqué",
  LIBERE: "Libéré",
  REMBOURSE: "Remboursé",
};

export default function StatusBadge({ status }) {
  return (
    <span className={`status-badge status-badge--${status.toLowerCase()}`}>
      {labels[status] ?? status}
    </span>
  );
}
