import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell from "../components/AppShell.jsx";
import Button from "../components/Button.jsx";
import Message from "../components/Message.jsx";
import PageIntro from "../components/PageIntro.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import {
  approveSellerRequest,
  getSellerIdentityDocument,
  getSellerRequest,
  rejectSellerRequest,
} from "../services/moderation.js";

const validStatuses = new Set(["EN_ATTENTE", "VALIDE", "REFUSE"]);

export default function DetailDemandeModerationPage() {
  const { id } = useParams();
  const { getErrorMessage } = useAuth();
  const [request, setRequest] = useState(null);
  const [motifRefus, setMotifRefus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmApproval, setConfirmApproval] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [identityImages, setIdentityImages] = useState({ cni: "", selfie: "" });

  useEffect(() => {
    let active = true;
    getSellerRequest(id)
      .then((data) => {
        if (
          !data ||
          !Number.isInteger(data.id) ||
          !Number.isInteger(data.utilisateur_id) ||
          !validStatuses.has(data.statut) ||
          typeof data.nom_boutique !== "string" ||
          typeof data.numero_whatsapp !== "string" ||
          typeof data.description !== "string" ||
          typeof data.motif_refus !== "string"
        ) {
          throw new Error("La réponse de l'API pour cette demande est invalide.");
        }
        if (active) setRequest(data);
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [getErrorMessage, id]);

  useEffect(() => {
    let active = true;
    let urls = [];
    Promise.all(["cni", "selfie"].map((type) => getSellerIdentityDocument(id, type)))
      .then((result) => {
        urls = result;
        if (active) setIdentityImages({ cni: result[0], selfie: result[1] });
        else result.forEach((url) => URL.revokeObjectURL(url));
      })
      .catch(() => {});
    return () => {
      active = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [id]);

  async function handleApprove() {
    if (busy || request?.statut !== "EN_ATTENTE") return;
    setBusy(true);
    setError("");
    setConfirmation("");
    try {
      const result = await approveSellerRequest(id);
      if (result?.id !== request.id || result.statut !== "VALIDE") {
        throw new Error("La réponse de validation de l'API est invalide.");
      }
      setRequest((current) => ({ ...current, ...result }));
      setConfirmApproval(false);
      setConfirmation(
        "La demande est validée. L’espace vendeur du demandeur sera activé automatiquement.",
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleReject(event) {
    event.preventDefault();
    const reason = motifRefus.trim();
    if (!reason) {
      setError("Le motif du refus est obligatoire.");
      return;
    }
    if (busy || request?.statut !== "EN_ATTENTE") return;

    setBusy(true);
    setError("");
    setConfirmation("");
    try {
      const result = await rejectSellerRequest(id, reason);
      if (
        result?.id !== request.id ||
        result.statut !== "REFUSE" ||
        typeof result.motif_refus !== "string"
      ) {
        throw new Error("La réponse de refus de l'API est invalide.");
      }
      setRequest((current) => ({ ...current, ...result }));
      setMotifRefus("");
      setConfirmation("La demande vendeur a été refusée.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <section className="content-page narrow-page">
        <p className="breadcrumb">
          <Link to="/moderateur/demandes-vendeurs">Demandes vendeurs</Link>
          {" / "}
          Dossier #{id}
        </p>
        <PageIntro
          eyebrow="Espace modérateur"
          title={request ? `Demande de ${request.nom_boutique}` : `Demande #${id}`}
          description="Examinez les informations avant de valider ou de refuser ce dossier."
        />
        <Message type="success">{confirmation}</Message>
        <Message type="error">{error}</Message>
        {loading && (
          <div className="loading-panel" role="status">
            Chargement du dossier…
          </div>
        )}
        {!loading && request && (
          <>
            <article className="request-card">
              <div className="request-card-heading">
                <div>
                  <span className="eyebrow">Dossier vendeur #{request.id}</span>
                  <h2>{request.nom_boutique}</h2>
                </div>
                <StatusBadge status={request.statut} />
              </div>
              <dl className="detail-list">
                <div><dt>Numéro de CNI</dt><dd>{request.numero_cni}</dd></div>
                <div>
                  <dt>Utilisateur</dt>
                  <dd>#{request.utilisateur_id}</dd>
                </div>
                <div>
                  <dt>Numéro WhatsApp</dt>
                  <dd>{request.numero_whatsapp}</dd>
                </div>
                <div>
                  <dt>Description</dt>
                  <dd>{request.description || "—"}</dd>
                </div>
                {request.statut === "REFUSE" && (
                  <div>
                    <dt>Motif du refus</dt>
                    <dd>{request.motif_refus}</dd>
                  </div>
                )}
              </dl>
              <div className="moderation-identity-images">
                <figure><figcaption>Document CNI</figcaption>{identityImages.cni && <img src={identityImages.cni} alt="Document CNI du demandeur" />}</figure>
                <figure><figcaption>Selfie de vérification</figcaption>{identityImages.selfie && <img src={identityImages.selfie} alt="Selfie du demandeur" />}</figure>
              </div>
            </article>
            {request.statut === "EN_ATTENTE" ? (
              <section className="moderation-decision-panel">
                <div className="moderation-approve">
                  <h2>Valider la demande</h2>
                  <p>La boutique pourra accéder à son espace vendeur.</p>
                  <>{confirmApproval ? (
                    <div className="table-actions">
                      <span>Confirmer la validation de cette demande ?</span>
                      <Button disabled={busy} onClick={handleApprove}>
                        {busy ? "Traitement…" : "Confirmer"}
                      </Button>
                      <button type="button" className="text-button" onClick={() => setConfirmApproval(false)} disabled={busy}>
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <Button disabled={busy} onClick={() => setConfirmApproval(true)}>
                      Valider
                    </Button>
                  )}</>
                </div>
                <form className="moderation-reject" onSubmit={handleReject}>
                  <h2>Refuser la demande</h2>
                  <label className="form-field" htmlFor="motif_refus">
                    <span>Motif du refus <strong aria-hidden="true">*</strong></span>
                    <textarea
                      id="motif_refus"
                      name="motif_refus"
                      rows="4"
                      value={motifRefus}
                      onChange={(event) => {
                        setMotifRefus(event.target.value);
                        setError("");
                      }}
                      required
                      aria-required="true"
                      onInvalid={() =>
                        setError("Le motif du refus est obligatoire.")
                      }
                      placeholder="Expliquez pourquoi cette demande est refusée."
                    />
                  </label>
                  <Button type="submit" variant="outline" disabled={busy}>
                    {busy ? "Traitement…" : "Refuser"}
                  </Button>
                </form>
              </section>
            ) : (
              <p className="moderation-processed-note">
                Cette demande a déjà été traitée; aucune autre action n'est possible.
              </p>
            )}
          </>
        )}
      </section>
    </AppShell>
  );
}

