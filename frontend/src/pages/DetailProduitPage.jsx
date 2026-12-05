import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import { useCart } from "../context/CartContext.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getCategories, getPublicProduct } from "../services/catalogue.js";
import { getMediaUrl } from "../services/api.js";

export default function DetailProduitPage() {
  const { id } = useParams();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [categoryName, setCategoryName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setProduct(null);
    setError("");
    setConfirmation("");
    setImageFailed(false);
    Promise.all([getPublicProduct(id), getCategories()])
      .then(([productData, categoryData]) => {
        if (
          !productData ||
          !Number.isInteger(productData.id) ||
          !Number.isInteger(productData.vendeur_id) ||
          !Number.isInteger(productData.categorie_id) ||
          typeof productData.nom !== "string" ||
          typeof productData.description !== "string" ||
          !Number.isInteger(productData.prix) ||
          !Number.isInteger(productData.stock) ||
          typeof productData.actif !== "boolean" ||
          (productData.photo !== null &&
            typeof productData.photo !== "string") ||
          !Array.isArray(categoryData) ||
          !categoryData.every(
            (item) =>
              item &&
              Number.isInteger(item.id) &&
              typeof item.nom === "string",
          )
        ) {
          throw new Error("La réponse de l'API du produit est invalide.");
        }
        if (active) {
          setProduct(productData);
          setCategoryName(
            categoryData.find((item) => item.id === productData.categorie_id)
              ?.nom ?? `Catégorie #${productData.categorie_id}`,
          );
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
  }, [id]);

  function handleAdd() {
    const added = addItem(product);
    setConfirmation(
      added
        ? "Produit ajouté à votre panier."
        : "La quantité maximale de ce produit est déjà dans votre panier.",
    );
  }

  return (
    <AppShell>
      <section className="content-page">
        {loading && (
          <div className="loading-panel" role="status">
            Chargement du produit…
          </div>
        )}
        <Message type="error">{error}</Message>
        {!loading && !error && !product && (
          <div className="empty-panel">
            <h1>Produit introuvable</h1>
            <Link to="/catalogue">Retourner au catalogue</Link>
          </div>
        )}
        {!loading && !error && product && (
          <>
            <p className="breadcrumb">
              <Link to="/catalogue">Catalogue</Link> / {categoryName} /{" "}
              {product.nom}
            </p>
            <div className="product-detail">
              {product.photo && !imageFailed ? (
                <img
                  className="product-detail-art product-detail-image"
                  src={getMediaUrl(product.photo)}
                  alt={product.nom}
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <div className="product-detail-art product-detail-art--empty">
                  Photo indisponible
                </div>
              )}
              <div className="product-detail-copy">
                <span className="product-category">{categoryName}</span>
                <h1>{product.nom}</h1>
                <p className="product-vendor">
                  Vendu par <strong>Vendeur #{product.vendeur_id}</strong>
                </p>
                <p className="product-detail-description">
                  {product.description}
                </p>
                <p className="product-stock">
                  {product.stock > 0
                    ? `${product.stock} en stock`
                    : "Indisponible"}
                </p>
                <p className="product-detail-price">
                  {product.prix.toLocaleString("fr-FR")} FCFA
                </p>
                <Message type="success">{confirmation}</Message>
                <Button disabled={product.stock < 1} onClick={handleAdd}>
                  Ajouter au panier
                </Button>
              </div>
            </div>
          </>
        )}
      </section>
    </AppShell>
  );
}
