import React from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { useCart } from "../context/CartContext.jsx";
import { getMediaUrl } from "../services/api.js";

export default function PanierPage() {
  const { items, updateQuantity, removeItem, itemCount } = useCart();
  const total = items.reduce((sum, item) => sum + item.prix * item.quantity, 0);
  const groups = items.reduce((byVendor, item) => {
    const key = Number.isInteger(item.vendeur_id)
      ? `vendeur-${item.vendeur_id}`
      : `vendeur-${item.vendeur}`;
    if (!byVendor.has(key)) {
      byVendor.set(key, {
        key,
        label: item.vendeur || `Vendeur #${item.vendeur_id}`,
        items: [],
      });
    }
    byVendor.get(key).items.push(item);
    return byVendor;
  }, new Map());

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro eyebrow="Votre sélection" title="Mon panier" description={`${itemCount} article${itemCount === 1 ? "" : "s"} dans votre panier.`} />
        {items.length === 0 ? (
          <div className="empty-panel">
            <h2>Votre panier est vide</h2>
            <p>Parcourez le catalogue pour trouver votre prochain coup de cœur.</p>
            <Link className="button button--primary" to="/catalogue">Découvrir le catalogue</Link>
          </div>
        ) : (
          <div className="cart-layout">
            <div className="cart-items">
              {[...groups.values()].map((group) => (
                <section className="cart-vendor-group" key={group.key}>
                  <h2>{group.label}</h2>
                  {group.items.map((item) => (
                    <article className="cart-item" key={item.id}>
                      {item.photo ? (
                        <img
                          className="cart-item-art"
                          src={getMediaUrl(item.photo)}
                          alt={item.nom}
                        />
                      ) : (
                        <div className="cart-item-art cart-item-art--empty">
                          Photo
                        </div>
                      )}
                      <div className="cart-item-copy">
                        <h3>
                          <Link to={`/catalogue/${item.id}`}>{item.nom}</Link>
                        </h3>
                        <p>
                          {item.prix.toLocaleString("fr-FR")} FCFA l'unité
                        </p>
                      </div>
                      <div className="quantity-control">
                        <button
                          type="button"
                          aria-label={`Diminuer la quantité de ${item.nom}`}
                          onClick={() =>
                            updateQuantity(item.id, item.quantity - 1)
                          }
                          disabled={item.quantity <= 1}
                        >
                          −
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Augmenter la quantité de ${item.nom}`}
                          onClick={() =>
                            updateQuantity(item.id, item.quantity + 1)
                          }
                          disabled={item.quantity >= item.stock}
                        >
                          +
                        </button>
                      </div>
                      <strong>
                        {(item.prix * item.quantity).toLocaleString("fr-FR")}{" "}
                        FCFA
                      </strong>
                      <button
                        className="text-button cart-remove"
                        type="button"
                        onClick={() => removeItem(item.id)}
                      >
                        Retirer
                      </button>
                    </article>
                  ))}
                </section>
              ))}
            </div>
            <aside className="summary-card">
              <h2>Résumé</h2>
              <p><span>Sous-total</span><strong>{total.toLocaleString("fr-FR")} FCFA</strong></p>
              <p><span>Livraison</span><span>Calculée à la commande</span></p>
              <div className="summary-total"><span>Total</span><strong>{total.toLocaleString("fr-FR")} FCFA</strong></div>
              <Link className="button button--primary button--full" to="/commande/passer">Passer la commande</Link>
            </aside>
          </div>
        )}
      </section>
    </AppShell>
  );
}
