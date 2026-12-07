import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getPublicProducts } from "../services/catalogue.js";
import { retireProduct } from "../services/administration.js";

function isProduct(product) {
  return (
    product &&
    Number.isInteger(product.id) &&
    Number.isInteger(product.vendeur_id) &&
    Number.isInteger(product.categorie_id) &&
    typeof product.vendeur_nom_boutique === "string" &&
    typeof product.categorie_nom === "string" &&
    typeof product.nom === "string" &&
    Number.isInteger(product.prix) &&
    product.prix >= 0 &&
    Number.isInteger(product.stock) &&
    product.stock >= 0 &&
    typeof product.actif === "boolean"
  );
}

export default function AdminProduitsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("TOUS");

  useEffect(() => {
    let active = true;
    getPublicProducts()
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

  const visibleProducts = products.filter((product) =>
    (statusFilter === "TOUS" || product.actif === (statusFilter === "ACTIF")) &&
    (!query || `${product.nom} ${product.vendeur_nom_boutique} ${product.categorie_nom} ${product.id}`.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr"))),
  );

  async function confirmRetire(product) {
    setError("");
    setConfirmation("");
    setBusyId(product.id);
    try {
      const updatedProduct = await retireProduct(product.id);
      if (
        !isProduct(updatedProduct) ||
        updatedProduct.id !== product.id ||
        updatedProduct.actif
      ) {
        throw new Error("La réponse de retrait du produit est invalide.");
      }
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? updatedProduct : item,
        ),
      );
      setConfirmId(null);
      setConfirmation(`Le produit « ${product.nom} » a été retiré.`);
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
          title="Produits"
          description="Consultez les produits de la plateforme et retirez ceux qui ne doivent plus être visibles."
        />
        <Message type="success">{confirmation}</Message>
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement des produits…
          </div>
        )}
        {!loading && !error && products.length === 0 && (
          <div className="empty-panel">
            <h2>Aucun produit</h2>
          </div>
        )}
        {!loading && products.length > 0 && (
          <section className="panel-section">
            <div className="list-filters">
              <label className="form-field"><span>Rechercher produit ou boutique</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom, boutique, catégorie ou référence" /></label>
              <label className="form-field"><span>Visibilité</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="TOUS">Tous les produits</option><option value="ACTIF">Visibles</option><option value="RETIRE">Retirés</option></select></label>
              <span className="data-note">{visibleProducts.length} produit{visibleProducts.length === 1 ? "" : "s"}</span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Vendeur</th>
                    <th>Catégorie</th>
                    <th>Prix</th>
                    <th>Stock</th>
                    <th>Statut</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleProducts.map((product) => (
                    <tr key={product.id}>
                      <td>
                        {product.nom}
                        <small className="table-subtext">
                          Réf. #{product.id}
                        </small>
                      </td>
                      <td>{product.vendeur_nom_boutique}</td>
                      <td>{product.categorie_nom}</td>
                      <td>{product.prix.toLocaleString("fr-FR")} FCFA</td>
                      <td>{product.stock}</td>
                      <td>{product.actif ? "Actif" : "Retiré"}</td>
                      <td>
                        {product.actif ? (
                          confirmId === product.id ? (
                            <div className="table-actions">
                              <span>Confirmer le retrait ?</span>
                              <Button
                                variant="danger"
                                disabled={busyId === product.id}
                                onClick={() => confirmRetire(product)}
                              >
                                {busyId === product.id
                                  ? "Retrait…"
                                  : "Confirmer"}
                              </Button>
                              <button
                                type="button"
                                className="text-button"
                                onClick={() => setConfirmId(null)}
                              >
                                Annuler
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="text-button text-button--danger"
                              onClick={() => setConfirmId(product.id)}
                            >
                              Retirer
                            </button>
                          )
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            {visibleProducts.length === 0 && <p className="filter-empty">Aucun produit ne correspond à ces critères.</p>}
            </div>
          </section>
        )}
      </section>
    </AppShell>
  );
}
