from collections import defaultdict
from datetime import timedelta
import secrets

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from catalogue.models import Produit
from paiements.models import Paiement
from .models import Commande, LigneCommande


OPERATEUR_MODELE = {
    "MTN_MOMO": Paiement.Operateur.MOMO,
    "ORANGE_MONEY": Paiement.Operateur.OM,
}


def _code_confirmation():
    for _ in range(10):
        code = f"{secrets.randbelow(1_000_000):06d}"
        if not Paiement.objects.filter(code_confirmation=code).exists():
            return code
    raise RuntimeError("Impossible de générer un code de confirmation unique.")


@transaction.atomic
def creer_commandes(client, donnees):
    quantites = defaultdict(int)
    for ligne in donnees["lignes"]:
        quantites[ligne["produit_id"]] += ligne["quantite"]

    produits = {
        produit.pk: produit
        for produit in Produit.objects.select_for_update(of=("self",))
        .select_related("vendeur__profil_vendeur", "categorie")
        .filter(pk__in=quantites)
        .order_by("pk")
    }
    produits_manquants = set(quantites) - set(produits)
    if produits_manquants:
        raise NotFound("Un ou plusieurs produits demandés sont introuvables.")

    par_vendeur = defaultdict(list)
    for produit_id, quantite in quantites.items():
        produit = produits[produit_id]
        profil_vendeur = getattr(produit.vendeur, "profil_vendeur", None)
        if (
            not produit.actif
            or not produit.vendeur.is_active
            or profil_vendeur is None
            or profil_vendeur.statut != "VALIDE"
        ):
            raise ValidationError(
                {"lignes": f"Le produit « {produit.nom} » n'est pas disponible."}
            )
        if produit.stock < quantite:
            raise ValidationError(
                {"lignes": f"Le stock disponible pour « {produit.nom} » est insuffisant."}
            )
        par_vendeur[produit.vendeur_id].append((produit, quantite))

    commandes = []
    for vendeur_id, lignes in par_vendeur.items():
        total = sum(produit.prix * quantite for produit, quantite in lignes)
        commande = Commande.objects.create(
            client=client,
            vendeur_id=vendeur_id,
            mode=donnees["mode"],
            total=total,
            adresse_livraison=donnees["adresse_livraison"],
        )
        for produit, quantite in lignes:
            LigneCommande.objects.create(
                commande=commande,
                produit=produit,
                quantite=quantite,
                prix_unitaire=produit.prix,
            )

        if "paiement" in donnees:
            minutes = settings.DELAI_CONFIRMATION_MINUTES
            Paiement.objects.create(
                commande=commande,
                operateur=OPERATEUR_MODELE[donnees["paiement"]["operateur"]],
                numero=donnees["paiement"]["numero"],
                montant=total,
                code_confirmation=_code_confirmation(),
                echeance=timezone.now() + timedelta(minutes=minutes),
            )
        commandes.append(commande)
    return commandes


@transaction.atomic
def deduire_stock_commande(commande):
    lignes = list(
        commande.lignes.order_by("produit_id").values("produit_id", "quantite")
    )
    quantites = defaultdict(int)
    for ligne in lignes:
        quantites[ligne["produit_id"]] += ligne["quantite"]

    produits = {
        produit.pk: produit
        for produit in Produit.objects.select_for_update(of=("self",))
        .filter(pk__in=quantites)
        .order_by("pk")
    }
    if set(quantites) != set(produits):
        raise NotFound("Un ou plusieurs produits de la commande sont introuvables.")

    for produit_id, quantite in quantites.items():
        produit = produits[produit_id]
        if not produit.actif or produit.stock < quantite:
            raise ValidationError(
                {"detail": f"Le stock disponible pour « {produit.nom} » est insuffisant."}
            )

    for produit_id, quantite in quantites.items():
        produit = produits[produit_id]
        produit.stock -= quantite
        produit.save(update_fields=("stock",))
