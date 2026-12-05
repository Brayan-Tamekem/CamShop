import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { getMediaUrl } from "../services/api.js";

export default function ProductCard({ product, onAdded }) {
  const { addItem } = useCart();
  const [imageFailed, setImageFailed] = useState(false);

  function handleAdd() {
    const added = addItem(product);
    onAdded?.(
      added
        ? `${product.nom} ajouté au panier.`
        : "La quantité maximale de ce produit est déjà dans votre panier.",
    );
  }

  return (
    <article className="product-card">
      <Link
        className="product-art product-art--image"
        to={`/catalogue/${product.id}`}
        aria-label={`Voir ${product.nom}`}
      >
        {product.photo && !imageFailed ? (
          <img
            src={getMediaUrl(product.photo)}
            alt=""
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span aria-hidden="true">Photo indisponible</span>
        )}
      </Link>
      <div className="product-card-body">
        <p className="product-category">{product.categorie}</p>
        <h2>
          <Link to={`/catalogue/${product.id}`}>{product.nom}</Link>
        </h2>
        <p className="product-vendor">{product.vendeur}</p>
        <div className="product-card-bottom">
          <strong>{product.prix.toLocaleString("fr-FR")} FCFA</strong>
          <button
            className="icon-button"
            type="button"
            onClick={handleAdd}
            disabled={product.stock < 1}
            aria-label={`Ajouter ${product.nom} au panier`}
          >
            +
          </button>
        </div>
        {product.stock < 1 && <span className="stock-empty">Indisponible</span>}
      </div>
    </article>
  );
}
