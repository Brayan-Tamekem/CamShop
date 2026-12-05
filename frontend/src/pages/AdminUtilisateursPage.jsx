import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getAdminUsers, setUserActive } from "../services/administration.js";

const userRoles = new Set(["CLIENT", "VENDEUR", "MODERATEUR", "ADMIN"]);

function isUser(user) {
  return (
    user &&
    Number.isInteger(user.id) &&
    typeof user.nom === "string" &&
    typeof user.email === "string" &&
    userRoles.has(user.role) &&
    typeof user.actif === "boolean"
  );
}

export default function AdminUtilisateursPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  useEffect(() => {
    let active = true;
    getAdminUsers()
      .then((data) => {
        if (!Array.isArray(data) || !data.every(isUser)) {
          throw new Error("La réponse de l'API des utilisateurs est invalide.");
        }
        if (active) setUsers(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function toggleActive(user) {
    setError("");
    setConfirmation("");
    setBusyId(user.id);
    try {
      const updatedUser = await setUserActive(user.id, !user.actif);
      if (!isUser(updatedUser) || updatedUser.id !== user.id) {
        throw new Error("La réponse de l'API utilisateur est invalide.");
      }
      setUsers((current) =>
        current.map((item) => (item.id === user.id ? updatedUser : item)),
      );
      setConfirmation(
        updatedUser.actif
          ? `Le compte de ${updatedUser.nom} a été réactivé.`
          : `Le compte de ${updatedUser.nom} a été suspendu.`,
      );
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Administration"
          title="Utilisateurs"
          description="Consultez les comptes et gérez leur accès à la plateforme."
        />
        <Message type="success">{confirmation}</Message>
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement des utilisateurs…
          </div>
        )}
        {!loading && !error && users.length === 0 && (
          <div className="empty-panel">
            <h2>Aucun utilisateur</h2>
          </div>
        )}
        {!loading && users.length > 0 && (
          <section className="panel-section">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>E-mail</th>
                    <th>Téléphone</th>
                    <th>Adresse</th>
                    <th>Rôle</th>
                    <th>Compte</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>{user.nom}</td>
                      <td>{user.email}</td>
                      <td>{user.telephone || "—"}</td>
                      <td>{user.adresse || "—"}</td>
                      <td>{user.role}</td>
                      <td>{user.actif ? "Actif" : "Suspendu"}</td>
                      <td>
                        <Button
                          variant={user.actif ? "outline" : "primary"}
                          disabled={busyId === user.id}
                          onClick={() => toggleActive(user)}
                        >
                          {busyId === user.id
                            ? "Mise à jour…"
                            : user.actif
                              ? "Suspendre"
                              : "Réactiver"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </section>
    </AppShell>
  );
}
