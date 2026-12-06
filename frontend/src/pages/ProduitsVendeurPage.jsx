import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getSellerProducts } from "../services/seller.js";
import { getMediaUrl } from "../services/api.js";

function isProduct(product) {
  return (
    product &&
    Number.isInteger(product.id) &&
    Number.isInteger(product.vendeur_id) &&
    Number.isInteger(product.categorie_id) &&
    typeof product.vendeur_nom_boutique === "string" &&
    typeof product.categorie_nom === "string" &&
    typeof product.nom === "string" &&
    typeof product.description === "string" &&
    Number.isInteger(product.prix) &&
    product.prix >= 0 &&
    Number.isInteger(product.stock) &&
    product.stock >= 0 &&
    typeof product.actif === "boolean" &&
    (product.photo === null || typeof product.photo === "string")
  );
}

export default function ProduitsVendeurPage() {
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSellerProducts()
      .then((productData) => {
        if (
          !Array.isArray(productData) ||
          !productData.every(isProduct)
        ) {
          throw new Error("La réponse de l'API des produits est invalide.");
        }
        if (active) {
          setProducts(productData);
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
  }, []);

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Espace marchand"
          title="Mes produits"
          description="Consultez et gérez les produits enregistrés dans votre boutique."
          action={
            <Link
              className="button button--primary"
              to="/vendeur/produits/nouveau"
            >
              Ajouter un produit
            </Link>
          }
        />
        <Message type="success">{location.state?.success}</Message>
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement de vos produits…
          </div>
        )}
        {!loading && !error && products.length === 0 && (
          <div className="empty-panel">
            <h2>Vous n'avez pas encore de produit</h2>
            <p>Ajoutez un produit pour le présenter dans le catalogue.</p>
            <Link
              className="button button--primary"
              to="/vendeur/produits/nouveau"
            >
              Ajouter un produit
            </Link>
          </div>
        )}
        {!loading && !error && products.length > 0 && (
          <section className="panel-section">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Photo</th>
                    <th>Nom du produit &amp; réf.</th>
                    <th>Catégorie</th>
                    <th>Prix public</th>
                    <th>Stock</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        {product.photo ? (
                          <img
                            className="product-thumbnail product-thumbnail--image"
                            src={getMediaUrl(product.photo)}
                            alt={product.nom}
                          />
                        ) : (
                          <span className="product-thumbnail">
                            Sans photo
                          </span>
                        )}
                      </td>
                      <td>
                        <strong>{product.nom}</strong>
                        <small className="table-subtext">
                          Réf. #{product.id}
                        </small>
                      </td>
                      <td>
                        {product.categorie_nom}
                      </td>
                      <td>{product.prix.toLocaleString("fr-FR")} FCFA</td>
                      <td>{product.stock}</td>
                      <td>
                        <span
                          className={`stock-label ${
                            product.actif
                              ? "stock-label--available"
                              : "stock-label--empty"
                          }`}
                        >
                          {product.actif ? "Actif" : "Inactif"}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <Link
                            to={`/vendeur/produits/${product.id}/modifier`}
                          >
                            Modifier
                          </Link>
                          <Link
                            to={`/vendeur/produits/${product.id}/supprimer`}
                          >
                            Supprimer
                          </Link>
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
