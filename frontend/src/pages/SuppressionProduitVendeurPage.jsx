import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import { getApiErrorMessage } from "../services/auth.js";
import { getPublicProduct } from "../services/catalogue.js";
import { deleteSellerProduct } from "../services/seller.js";

export default function SuppressionProduitVendeurPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setProduct(null);
    setError("");
    getPublicProduct(id)
      .then((data) => {
        if (
          !data ||
          data.id !== Number(id) ||
          typeof data.nom !== "string" ||
          !Number.isInteger(data.prix)
        ) {
          throw new Error("La réponse de l'API du produit est invalide.");
        }
        if (active) setProduct(data);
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

  async function confirmDelete() {
    setError("");
    setDeleting(true);
    try {
      await deleteSellerProduct(id);
      navigate("/vendeur/produits", {
        replace: true,
        state: { success: "Le produit a été supprimé." },
      });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppShell>
      <section className="content-page">
        <PageIntro
          eyebrow="Espace marchand"
          title="Supprimer un produit"
          description="Cette action retirera le produit de votre liste."
        />
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement du produit…
          </div>
        )}
        {!loading && !error && product && (
          <section className="panel-section delete-confirmation">
            <h2>{product.nom}</h2>
            <p>
              Réf. #{product.id} · {product.prix.toLocaleString("fr-FR")} FCFA
            </p>
            <p>Confirmez-vous la suppression de ce produit ?</p>
            <div className="form-actions">
              <Link className="button button--outline" to="/vendeur/produits">
                Annuler
              </Link>
              <Button
                variant="danger"
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? "Suppression…" : "Confirmer la suppression"}
              </Button>
            </div>
          </section>
        )}
      </section>
    </AppShell>
  );
}
