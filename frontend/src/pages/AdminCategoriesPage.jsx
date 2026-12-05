import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getCategories } from "../services/catalogue.js";
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "../services/administration.js";

function isCategory(category) {
  return (
    category &&
    Number.isInteger(category.id) &&
    typeof category.nom === "string"
  );
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  useEffect(() => {
    let active = true;
    getCategories()
      .then((data) => {
        if (!Array.isArray(data) || !data.every(isCategory)) {
          throw new Error("La réponse de l'API des catégories est invalide.");
        }
        if (active) setCategories(data);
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

  async function handleCreate(event) {
    event.preventDefault();
    setError("");
    setConfirmation("");
    const nom = newName.trim();
    if (!nom) {
      setError("Le nom de la catégorie est obligatoire.");
      return;
    }

    setBusyId("create");
    try {
      const category = await createCategory({ nom });
      if (!isCategory(category)) {
        throw new Error("La réponse de création de catégorie est invalide.");
      }
      setCategories((current) => [...current, category]);
      setNewName("");
      setConfirmation("La catégorie a été créée.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  async function saveCategory(id) {
    setError("");
    setConfirmation("");
    const nom = editingName.trim();
    if (!nom) {
      setError("Le nom de la catégorie est obligatoire.");
      return;
    }

    setBusyId(id);
    try {
      const category = await updateCategory(id, { nom });
      if (!isCategory(category) || category.id !== id) {
        throw new Error("La réponse de mise à jour de catégorie est invalide.");
      }
      setCategories((current) =>
        current.map((item) => (item.id === id ? category : item)),
      );
      setEditingId(null);
      setEditingName("");
      setConfirmation("La catégorie a été modifiée.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete(id) {
    setError("");
    setConfirmation("");
    setBusyId(id);
    try {
      await deleteCategory(id);
      setCategories((current) => current.filter((item) => item.id !== id));
      setDeletingId(null);
      setConfirmation("La catégorie a été supprimée.");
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
          title="Catégories"
          description="Gérez les catégories disponibles pour les produits."
        />
        <Message type="success">{confirmation}</Message>
        <Message type="error">{error}</Message>
        <form className="category-create-form" onSubmit={handleCreate}>
          <label className="form-field">
            <span>Nom de la catégorie</span>
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              required
            />
          </label>
          <Button
            type="submit"
            disabled={busyId === "create" || loading}
          >
            {busyId === "create" ? "Création…" : "Ajouter"}
          </Button>
        </form>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement des catégories…
          </div>
        )}
        {!loading && !error && categories.length === 0 && (
          <div className="empty-panel">
            <h2>Aucune catégorie</h2>
          </div>
        )}
        {!loading && categories.length > 0 && (
          <section className="panel-section">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Identifiant</th>
                    <th>Nom</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.id}>
                      <td>#{category.id}</td>
                      <td>
                        {editingId === category.id ? (
                          <input
                            aria-label={`Nom de la catégorie ${category.id}`}
                            value={editingName}
                            onChange={(event) =>
                              setEditingName(event.target.value)
                            }
                          />
                        ) : deletingId === category.id ? (
                          <span>
                            Confirmer la suppression de « {category.nom} » ?
                          </span>
                        ) : (
                          category.nom
                        )}
                      </td>
                      <td>
                        <div className="table-actions">
                          {editingId === category.id ? (
                            <>
                              <Button
                                disabled={busyId === category.id}
                                onClick={() => saveCategory(category.id)}
                              >
                                Enregistrer
                              </Button>
                              <button
                                className="text-button"
                                type="button"
                                onClick={() => setEditingId(null)}
                              >
                                Annuler
                              </button>
                            </>
                          ) : deletingId === category.id ? (
                            <>
                              <Button
                                variant="danger"
                                disabled={busyId === category.id}
                                onClick={() => confirmDelete(category.id)}
                              >
                                Confirmer
                              </Button>
                              <button
                                className="text-button"
                                type="button"
                                onClick={() => setDeletingId(null)}
                              >
                                Annuler
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                className="text-button"
                                type="button"
                                onClick={() => {
                                  setEditingId(category.id);
                                  setEditingName(category.nom);
                                  setDeletingId(null);
                                }}
                              >
                                Modifier
                              </button>
                              <button
                                className="text-button text-button--danger"
                                type="button"
                                onClick={() => {
                                  setDeletingId(category.id);
                                  setEditingId(null);
                                }}
                              >
                                Supprimer
                              </button>
                            </>
                          )}
                        </div>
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
