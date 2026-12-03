from collections import defaultdict

from django.db import transaction
from rest_framework.exceptions import ValidationError

from catalogue.models import Produit
from paiements.services import creer_paiement
from .models import Commande, LigneCommande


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