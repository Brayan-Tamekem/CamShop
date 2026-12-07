import React, { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import ProductCard from "../components/ProductCard.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getCategories, getPublicProducts } from "../services/catalogue.js";

const pageSize = 6;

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

export default function CataloguePage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [sortOrder, setSortOrder] = useState("default");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getPublicProducts(), getCategories()])
      .then(([productData, categoryData]) => {
        if (
          !Array.isArray(productData) ||
          !productData.every(isProduct) ||
          !Array.isArray(categoryData) ||
          !categoryData.every(
            (item) =>
              item &&
              Number.isInteger(item.id) &&
              typeof item.nom === "string",
          )
        ) {
          throw new Error("La réponse de l'API du catalogue est invalide.");
        }
        if (active) {
          setProducts(productData);
          setCategories(categoryData);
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

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fr");
    const min = minimumPrice === "" ? 0 : Number(minimumPrice);
    const max =
      maximumPrice === "" ? Number.POSITIVE_INFINITY : Number(maximumPrice);

    const filtered = products.filter((product) => {
      const matchesQuery =
        !normalizedQuery ||
        `${product.nom} ${product.description} ${product.vendeur_nom_boutique}`
          .toLocaleLowerCase("fr")
          .includes(normalizedQuery);
      return (
        product.actif &&
        matchesQuery &&
        (!category || product.categorie_id === Number(category)) &&
        product.prix >= min &&
        product.prix <= max &&
        (!inStockOnly || product.stock > 0)
      );
    });
    return filtered.sort((left, right) => {
      if (sortOrder === "price-asc") return left.prix - right.prix;
      if (sortOrder === "price-desc") return right.prix - left.prix;
      if (sortOrder === "name") return left.nom.localeCompare(right.nom, "fr");
      return 0;
    });
  }, [category, inStockOnly, maximumPrice, minimumPrice, products, query, sortOrder]);

  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const visibleProducts = filteredProducts
    .slice((page - 1) * pageSize, page * pageSize)
    .map((product) => ({
      ...product,
      vendeur: product.vendeur_nom_boutique,
      categorie: product.categorie_nom,
    }));

  function updateFilter(setter) {
    return (event) => {
      setter(event.target.value);
      setPage(1);
      setConfirmation("");
    };
  }

  function resetFilters() {
    setQuery("");
    setCategory("");
    setMinimumPrice("");
    setMaximumPrice("");
    setSortOrder("default");
    setInStockOnly(false);
    setPage(1);
    setConfirmation("");
  }

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Le meilleur du savoir-faire local"
          title="Le catalogue CamShop"
          description="Découvrez une sélection de produits proposés par des vendeurs camerounais."
        />
        <div className="catalogue-banner">
          <div>
            <p className="eyebrow">Achetez local</p>
            <h2>Des produits uniques, près de chez vous.</h2>
            <p>
              Des boutiques indépendantes et des paiements adaptés à vos
              habitudes.
            </p>
          </div>
          <span className="banner-stamp" aria-hidden="true">
            237
          </span>
        </div>
        <div className="catalogue-toolbar">
          <label className="search-field">
            <span className="visually-hidden">Rechercher un produit</span>
            <input
              type="search"
              value={query}
              onChange={updateFilter(setQuery)}
              placeholder="Rechercher un produit ou une description…"
            />
            <span aria-hidden="true">⌕</span>
          </label>
          <button className="text-button" type="button" onClick={resetFilters}>
            Réinitialiser
          </button>
        </div>
        <div className="catalogue-layout">
          <aside className="filter-panel" aria-label="Filtres du catalogue">
            <div className="filter-heading">
              <h2>Filtres</h2>
              <span>{filteredProducts.length} produits</span>
            </div>
            <label className="form-field">
              <span>Catégorie</span>
              <select value={category} onChange={updateFilter(setCategory)}>
                <option value="">Toutes les catégories</option>
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nom}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Trier par</span>
              <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                <option value="default">Ordre par défaut</option>
                <option value="price-asc">Prix croissant</option>
                <option value="price-desc">Prix décroissant</option>
                <option value="name">Nom du produit</option>
              </select>
            </label>
            <label className="filter-checkbox">
              <input type="checkbox" checked={inStockOnly} onChange={(event) => { setInStockOnly(event.target.checked); setPage(1); }} />
              <span>Disponibles uniquement</span>
            </label>
            <div className="filter-price">
              <span>Prix (FCFA)</span>
              <div>
                <label>
                  <span className="visually-hidden">Prix minimum</span>
                  <input
                    type="number"
                    min="0"
                    value={minimumPrice}
                    onChange={updateFilter(setMinimumPrice)}
                    placeholder="Min."
                  />
                </label>
                <label>
                  <span className="visually-hidden">Prix maximum</span>
                  <input
                    type="number"
                    min="0"
                    value={maximumPrice}
                    onChange={updateFilter(setMaximumPrice)}
                    placeholder="Max."
                  />
                </label>
              </div>
            </div>
            <button
              className="button button--outline button--full"
              type="button"
              onClick={resetFilters}
            >
              Effacer les filtres
            </button>
          </aside>
          <div className="catalogue-results">
            <Message type="success">{confirmation}</Message>
            <Message type="error">{error}</Message>
            {loading && (
              <div
                className="product-grid product-grid--skeleton"
                role="status"
                aria-label="Chargement des produits"
              >
                {Array.from({ length: 6 }, (_, index) => (
                  <div className="product-skeleton" key={index} aria-hidden="true">
                    <div className="product-skeleton-art skeleton-shimmer" />
                    <div className="product-skeleton-copy">
                      <span className="skeleton-line skeleton-line--short skeleton-shimmer" />
                      <span className="skeleton-line skeleton-shimmer" />
                      <span className="skeleton-line skeleton-line--price skeleton-shimmer" />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!loading && !error && visibleProducts.length > 0 && (
              <div className="product-grid">
                {visibleProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAdded={setConfirmation}
                  />
                ))}
              </div>
            )}
            {!loading && !error && visibleProducts.length === 0 && (
              <div className="empty-panel">
                <h2>Aucun produit trouvé</h2>
                <p>Modifiez votre recherche ou réinitialisez les filtres.</p>
              </div>
            )}
            {!loading && !error && filteredProducts.length > pageSize && (
              <nav className="pagination" aria-label="Pagination du catalogue">
                <button
                  type="button"
                  className="button button--outline"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page === 1}
                >
                  Précédent
                </button>
                <span>
                  Page {page} sur {pageCount}
                </span>
                <button
                  type="button"
                  className="button button--outline"
                  onClick={() =>
                    setPage((current) => Math.min(pageCount, current + 1))
                  }
                  disabled={page === pageCount}
                >
                  Suivant
                </button>
              </nav>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
