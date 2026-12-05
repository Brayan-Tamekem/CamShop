import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import FormField from "../components/FormField.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { useCart } from "../context/CartContext.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import {
  createClientOrders,
  getMyProfile,
  getWhatsAppOrderLink,
} from "../services/client.js";

function groupCartBySeller(items) {
  const groups = new Map();
  items.forEach((item) => {
    const key = Number.isInteger(item.vendeur_id)
      ? `vendeur-${item.vendeur_id}`
      : `vendeur-${item.vendeur}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        vendeur_id: item.vendeur_id,
        label: item.vendeur || `Vendeur #${item.vendeur_id}`,
        items: [],
        total: 0,
      });
    }
    const group = groups.get(key);
    group.items.push(item);
    group.total += item.prix * item.quantity;
  });
  return [...groups.values()];
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

export default function PasserCommandePage() {
  const { items, clearCart } = useCart();
  const groups = useMemo(() => groupCartBySeller(items), [items]);
  const total = items.reduce((sum, item) => sum + item.prix * item.quantity, 0);
  const [mode, setMode] = useState("WHATSAPP");
  const [numero, setNumero] = useState("");
  const [adresse, setAdresse] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    getMyProfile()
      .then((profile) => {
        if (active && typeof profile?.adresse === "string") {
          setAdresse(profile.adresse);
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (items.length === 0) {
      setError("Votre panier est vide. Ajoutez des articles avant de commander.");
      return;
    }

    const openedTabs = mode === "WHATSAPP"
      ? groups.map(() => {
          const tab = window.open("about:blank", "_blank");
          if (tab) tab.opener = null;
          return tab;
        })
      : [];

    setLoading(true);
    try {
      if (mode === "MOMO" || mode === "OM") {
        setLoadingMessage("Simulation locale du paiement en cours (2 secondes)…");
        await wait(2000);
      } else {
        setLoadingMessage("Création de vos commandes…");
      }

      const payload = {
        mode,
        adresse_livraison: adresse.trim(),
        lignes: items.map((item) => ({
          produit_id: item.id,
          quantite: item.quantity,
        })),
      };
      if (mode === "MOMO" || mode === "OM") {
        payload.paiement = {
          operateur: mode === "MOMO" ? "MTN_MOMO" : "ORANGE_MONEY",
          numero: numero.trim(),
        };
      }

      const createdOrders = await createClientOrders(payload);
      if (!Array.isArray(createdOrders) || createdOrders.length === 0) {
        throw new Error("La réponse de l'API de commande est invalide.");
      }
      clearCart();

      if (mode === "WHATSAPP") {
        const ordersBySeller = new Map(
          createdOrders.map((order) => [order.vendeur_id, order]),
        );
        const linkResults = await Promise.all(
          groups.map(async (group, index) => {
            const order = ordersBySeller.get(group.vendeur_id) ?? createdOrders[index];
            if (!order?.id) throw new Error("Une commande créée est invalide.");
            const result = await getWhatsAppOrderLink(order.id);
            if (typeof result?.url !== "string") {
              throw new Error("Le lien WhatsApp retourné par l'API est invalide.");
            }
            return { url: result.url, tab: openedTabs[index] };
          }),
        );
        linkResults.forEach(({ url, tab }) => {
          if (tab && !tab.closed) tab.location.href = url;
          else window.open(url, "_blank", "noopener,noreferrer");
        });
        setSuccess(
          `Vos ${createdOrders.length} commande${createdOrders.length > 1 ? "s ont été créées" : " a été créée"}. Le récapitulatif WhatsApp s'ouvre dans un nouvel onglet pour chaque vendeur.`,
        );
      } else {
        setSuccess(
          `Vos ${createdOrders.length} commande${createdOrders.length > 1 ? "s ont été créées" : " a été créée"}. Le paiement ${mode} a été simulé localement; aucune transaction opérateur n'a été effectuée.`,
        );
      }
    } catch (requestError) {
      openedTabs.forEach((tab) => {
        if (tab && !tab.closed && tab.location.href === "about:blank") tab.close();
      });
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Finaliser votre achat"
          title="Passer la commande"
          description="Vérifiez votre panier, renseignez l'adresse de livraison et choisissez le mode de commande."
        />
        <Message type="error">{error}</Message>
        <Message type="success">{success}</Message>
        {loading && <div className="loading-panel" role="status">{loadingMessage}</div>}
        {items.length === 0 ? (
          <div className="empty-panel">
            <h2>Votre panier est vide</h2>
            <p>Ajoutez des articles au panier avant de passer commande.</p>
            <Link className="button button--primary" to="/catalogue">Découvrir le catalogue</Link>
            {success && <Link to="/commandes">Consulter mes commandes</Link>}
          </div>
        ) : (
          <form className="cart-layout" onSubmit={handleSubmit}>
            <div className="cart-items">
              <section className="panel-section">
                <h2>Récapitulatif par vendeur</h2>
                {groups.map((group) => (
                  <section className="cart-vendor-group" key={group.key}>
                    <h3>{group.label}</h3>
                    {group.items.map((item) => (
                      <p key={item.id}>
                        {item.nom} × {item.quantity}
                        <strong> · {(item.prix * item.quantity).toLocaleString("fr-FR")} FCFA</strong>
                      </p>
                    ))}
                    <p><strong>Sous-total vendeur : {group.total.toLocaleString("fr-FR")} FCFA</strong></p>
                  </section>
                ))}
              </section>
              <section className="panel-section">
                <h2>Livraison</h2>
                {profileLoading && <p role="status">Chargement de votre adresse…</p>}
                <FormField
                  id="adresse-livraison"
                  label="Adresse de livraison"
                  value={adresse}
                  onChange={(event) => setAdresse(event.target.value)}
                  required
                  autoComplete="street-address"
                  placeholder="Ville, quartier et repère"
                />
              </section>
              <section className="panel-section">
                <h2>Mode de commande et paiement</h2>
                <label className="form-field" htmlFor="mode-commande">
                  <span>Mode</span>
                  <select id="mode-commande" value={mode} onChange={(event) => setMode(event.target.value)}>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="MOMO">MTN MoMo (simulation)</option>
                    <option value="OM">Orange Money (simulation)</option>
                  </select>
                </label>
                {(mode === "MOMO" || mode === "OM") && (
                  <>
                    <p className="field-hint">Paiement simulé localement : aucun débit ni appel à un opérateur.</p>
                    <p className="field-hint">Opérateur sélectionné : {mode === "MOMO" ? "MTN MoMo" : "Orange Money"}.</p>

                    <FormField
                      id="numero-paiement"
                      label="Numéro de paiement"
                      type="tel"
                      autoComplete="tel"
                      value={numero}
                      onChange={(event) => setNumero(event.target.value)}
                      required
                      pattern="[0-9+ ]{8,16}"
                      placeholder="237600000000"
                    />
                  </>
                )}
              </section>
            </div>
            <aside className="summary-card">
              <h2>Résumé</h2>
              <p><span>Articles</span><strong>{items.reduce((count, item) => count + item.quantity, 0)}</strong></p>
              <p><span>Vendeurs</span><strong>{groups.length}</strong></p>
              <div className="summary-total"><span>Total</span><strong>{total.toLocaleString("fr-FR")} FCFA</strong></div>
              <Button type="submit" disabled={loading || profileLoading}>
                {loading ? "Commande en cours…" : "Confirmer la commande"}
              </Button>
              <Link to="/panier">Modifier mon panier</Link>
            </aside>
          </form>
        )}
      </section>
    </AppShell>
  );
}




