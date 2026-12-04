from collections import defaultdict
from django.db import transaction
from rest_framework.exceptions import NotFound, ValidationError
from catalogue.models import Produit
from paiements.services import creer_paiement, rembourser_paiement
from .models import Commande, LigneCommande
from .stock import retablir_stock


@transaction.atomic
def creer_commandes(client, lignes, mode, adresse_livraison, numero_paiement=""):
    # Regrouper les quantités si un produit apparaît deux fois
    quantites = defaultdict(int)
    for ligne in lignes:
        quantites[ligne["produit_id"]] += ligne["quantite"]

    # Verrouiller les produits pour éviter deux achats simultanés du dernier article
    produits = {
        p.id: p
        for p in Produit.objects.select_for_update(of=("self",)).filter(
            id__in=quantites.keys(),
            actif=True,
            vendeur__is_active=True,
            vendeur__profil_vendeur__statut="VALIDE",
        )
    }

    # Vérifier tout AVANT d'écrire quoi que ce soit
    erreurs = []
    for pid, qte in quantites.items():
        p = produits.get(pid)
        if p is None:
            erreurs.append(f"Produit {pid} introuvable ou indisponible.")
        elif p.stock == 0:
            erreurs.append(f"{p.nom} : indisponible (stock épuisé).")
        elif qte > p.stock:
            erreurs.append(f"{p.nom} : stock insuffisant ({p.stock} disponible).")
    if erreurs:
        raise ValidationError({"lignes": erreurs})

    # Une commande par vendeur
    par_vendeur = defaultdict(list)
    for pid, qte in quantites.items():
        p = produits[pid]
        par_vendeur[p.vendeur_id].append((p, qte))

    commandes = []
    for vendeur_id, items in par_vendeur.items():
        total = sum(p.prix * q for p, q in items)
        commande = Commande.objects.create(
            client=client,
            vendeur_id=vendeur_id,
            mode=mode,
            total=total,
            adresse_livraison=adresse_livraison,
        )
        for p, q in items:
            LigneCommande.objects.create(
                commande=commande, produit=p, quantite=q, prix_unitaire=p.prix
            )
            p.stock -= q
            p.save(update_fields=["stock"])

        if mode in (Commande.Mode.MOMO, Commande.Mode.OM):
            creer_paiement(commande, mode, numero_paiement)
        commandes.append(commande)
    return commandes


ACTIONS = {
    "accepter": (["EN_ATTENTE"], "ACCEPTEE"),
    "refuser": (["EN_ATTENTE"], "REFUSEE"),
    "livrer": (["ACCEPTEE"], "EN_LIVRAISON"),
}


@transaction.atomic
def changer_statut(commande_id, vendeur, action):
    try:
        commande = Commande.objects.select_for_update().get(pk=commande_id, vendeur=vendeur)
    except Commande.DoesNotExist:
        raise NotFound("Commande introuvable.")

    statuts_autorises, nouveau_statut = ACTIONS[action]
    if commande.statut not in statuts_autorises:
        raise ValidationError(
            {"detail": f"Action impossible : la commande est « {commande.get_statut_display()} »."}
        )

    commande.statut = nouveau_statut
    commande.save(update_fields=["statut"])

    if nouveau_statut == "REFUSEE":
        retablir_stock(commande)      # le stock revient
        rembourser_paiement(commande)  # remboursement simulé immédiat s'il existe
    return commande