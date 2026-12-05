import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getCategories, getPublicProduct } from "../services/catalogue.js";
import {
  createSellerProduct,
  updateSellerProduct,
} from "../services/seller.js";
import { getMediaUrl } from "../services/api.js";

const emptyForm = {
  categorie_id: "",
  nom: "",
  description: "",
  prix: "",
  stock: "",
  actif: true,
};

function isCategoryList(data) {
  return (
    Array.isArray(data) &&
    data.every(
      (item) =>
        item && Number.isInteger(item.id) && typeof item.nom === "string",
    )
  );
}

export default function FormulaireProduitVendeurPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [categories, setCategories] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [currentPhoto, setCurrentPhoto] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const requests = [getCategories()];
    if (isEditing) requests.push(getPublicProduct(id));

    Promise.all(requests)
      .then(([categoryData, productData]) => {
        if (!isCategoryList(categoryData)) {
          throw new Error("La réponse de l'API des catégories est invalide.");
        }
        if (active) setCategories(categoryData);
        if (isEditing) {
          if (
            !productData ||
            productData.id !== Number(id) ||
            !Number.isInteger(productData.categorie_id) ||
            typeof productData.nom !== "string" ||
            typeof productData.description !== "string" ||
            !Number.isInteger(productData.prix) ||
            !Number.isInteger(productData.stock) ||
            typeof productData.actif !== "boolean" ||
            (productData.photo !== null &&
              typeof productData.photo !== "string")
          ) {
            throw new Error("La réponse de l'API du produit est invalide.");
          }
          if (active) {
            setForm({
              categorie_id: String(productData.categorie_id),
              nom: productData.nom,
              description: productData.description,
              prix: String(productData.prix),
              stock: String(productData.stock),
              actif: productData.actif,
            });
            setCurrentPhoto(productData.photo ?? "");
          }
        }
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
  }, [id, isEditing]);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const prix = Number(form.prix);
    const stock = Number(form.stock);
    const categorieId = Number(form.categorie_id);
    if (
      !Number.isInteger(categorieId) ||
      !categories.some((item) => item.id === categorieId) ||
      !Number.isSafeInteger(prix) ||
      prix < 0 ||
      !Number.isSafeInteger(stock) ||
      stock < 0 ||
      !form.nom.trim() ||
      !form.description.trim()
    ) {
      setError("Vérifiez la catégorie, le prix et le stock saisis.");
      return;
    }

    const productData = new FormData();
    productData.append("categorie_id", String(categorieId));
    productData.append("nom", form.nom.trim());
    productData.append("description", form.description.trim());
    productData.append("prix", String(prix));
    productData.append("stock", String(stock));
    productData.append("actif", String(form.actif));
    if (photo) productData.append("photo", photo);

    setSaving(true);
    try {
      if (isEditing) {
        await updateSellerProduct(id, productData);
      } else {
        await createSellerProduct(productData);
      }
      navigate("/vendeur/produits", {
        replace: true,
        state: {
          success: isEditing
            ? "Le produit a été modifié."
            : "Le produit a été créé.",
        },
      });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Espace marchand"
          title={isEditing ? "Modifier un produit" : "Ajouter un produit"}
          description="Renseignez les informations prévues pour votre fiche produit."
        />
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement du formulaire…
          </div>
        )}
        {!loading && !error && (
          <form className="form-card product-form" onSubmit={handleSubmit}>
            <label className="form-field">
              <span>Catégorie</span>
              <select
                name="categorie_id"
                value={form.categorie_id}
                onChange={updateField}
                required
              >
                <option value="">Choisir une catégorie</option>
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nom}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Nom du produit</span>
              <input
                name="nom"
                value={form.nom}
                onChange={updateField}
                required
              />
            </label>
            <label className="form-field">
              <span>Description</span>
              <textarea
                name="description"
                value={form.description}
                onChange={updateField}
                required
                rows="5"
              />
            </label>
            <div className="form-grid">
              <label className="form-field">
                <span>Prix (FCFA)</span>
                <input
                  type="number"
                  name="prix"
                  value={form.prix}
                  onChange={updateField}
                  required
                  min="0"
                  step="1"
                />
              </label>
              <label className="form-field">
                <span>Stock</span>
                <input
                  type="number"
                  name="stock"
                  value={form.stock}
                  onChange={updateField}
                  required
                  min="0"
                  step="1"
                />
              </label>
            </div>
            {currentPhoto && (
              <div className="current-product-photo">
                <span>Photo actuelle</span>
                <img src={getMediaUrl(currentPhoto)} alt={form.nom} />
              </div>
            )}
            <label className="form-field">
              <span>Photo (facultative)</span>
              <input
                type="file"
                accept="image/*"
                onChange={(event) =>
                  setPhoto(event.target.files?.[0] ?? null)
                }
              />
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={form.actif}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    actif: event.target.checked,
                  }))
                }
              />
              <span>Produit actif</span>
            </label>
            <div className="form-actions">
              <Link className="button button--outline" to="/vendeur/produits">
                Annuler
              </Link>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Enregistrement…"
                  : isEditing
                    ? "Enregistrer les modifications"
                    : "Créer le produit"}
              </Button>
            </div>
          </form>
        )}
      </section>
    </AppShell>
  );
}
