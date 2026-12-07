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
  const [confirmId, setConfirmId] = useState(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("TOUS");
  const [accountFilter, setAccountFilter] = useState("TOUS");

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

  const visibleUsers = users.filter((user) =>
    (roleFilter === "TOUS" || user.role === roleFilter) &&
    (accountFilter === "TOUS" || user.actif === (accountFilter === "ACTIF")) &&
    (!query || `${user.nom} ${user.email} ${user.telephone}`.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr"))),
  );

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
      setConfirmId(null);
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
            <div className="list-filters">
              <label className="form-field"><span>Rechercher un utilisateur</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom, e-mail ou téléphone" /></label>
              <label className="form-field"><span>Rôle</span><select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}><option value="TOUS">Tous les rôles</option>{["CLIENT", "VENDEUR", "MODERATEUR", "ADMIN"].map((role) => <option key={role} value={role}>{role}</option>)}</select></label>
              <label className="form-field"><span>Compte</span><select value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)}><option value="TOUS">Tous</option><option value="ACTIF">Actifs</option><option value="SUSPENDU">Suspendus</option></select></label>
              <span className="data-note">{visibleUsers.length} utilisateur{visibleUsers.length === 1 ? "" : "s"}</span>
            </div>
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
                  {visibleUsers.map((user) => (
                    <tr key={user.id}>
                      <td>{user.nom}</td>
                      <td>{user.email}</td>
                      <td>{user.telephone || "—"}</td>
                      <td>{user.adresse || "—"}</td>
                      <td>{user.role}</td>
                      <td>{user.actif ? "Actif" : "Suspendu"}</td>
                      <td>
                        {confirmId === user.id ? (
                          <div className="table-actions">
                            <span>{user.actif ? "Confirmer la suspension ?" : "Confirmer la réactivation ?"}</span>
                            <Button variant={user.actif ? "danger" : "primary"} disabled={busyId === user.id} onClick={() => toggleActive(user)}>
                              {busyId === user.id ? "Mise à jour…" : "Confirmer"}
                            </Button>
                            <button type="button" className="text-button" onClick={() => setConfirmId(null)}>Annuler</button>
                          </div>
                        ) : (
                          <Button variant={user.actif ? "outline" : "primary"} disabled={busyId === user.id} onClick={() => setConfirmId(user.id)}>
                            {user.actif ? "Suspendre" : "Réactiver"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            {visibleUsers.length === 0 && <p className="filter-empty">Aucun utilisateur ne correspond à ces critères.</p>}
            </div>
          </section>
        )}
      </section>
    </AppShell>
  );
}
