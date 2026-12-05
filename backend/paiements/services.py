from django.db import transaction
from django.db.models import F
from django.utils import timezone

from catalogue.models import Produit
from commandes.models import Commande
from .models import Paiement


def restaurer_stock_commande(commande):
    for ligne in commande.lignes.all():
        Produit.objects.filter(pk=ligne.produit_id).update(
            stock=F("stock") + ligne.quantite
        )


def rembourser_apres_refus(commande):
    paiement = getattr(commande, "paiement", None)
    if paiement and paiement.statut == Paiement.Statut.BLOQUE:
        paiement.statut = Paiement.Statut.REMBOURSE
        paiement.save(update_fields=("statut",))


@transaction.atomic
def expirer_paiement(paiement_id, now=None):
    now = now or timezone.now()
    commande_id = Paiement.objects.values_list("commande_id", flat=True).get(
        pk=paiement_id
    )
    commande = Commande.objects.select_for_update().get(pk=commande_id)
    paiement = Paiement.objects.select_for_update().get(pk=paiement_id)
    if (
        paiement.statut != Paiement.Statut.BLOQUE
        or paiement.echeance > now
        or commande.statut == Commande.Statut.LIVREE
    ):
        return False

    if commande.statut in (
        Commande.Statut.ACCEPTEE,
        Commande.Statut.EN_LIVRAISON,
    ):
        restaurer_stock_commande(commande)
        commande.statut = Commande.Statut.REMBOURSEE
        commande.save(update_fields=("statut",))

    paiement.statut = Paiement.Statut.REMBOURSE
    paiement.save(update_fields=("statut",))
    return True


def expirer_paiements_echus(now=None):
    now = now or timezone.now()
    paiement_ids = list(
        Paiement.objects.filter(
            statut=Paiement.Statut.BLOQUE,
            echeance__lte=now,
        ).values_list("pk", flat=True)
    )
    return sum(expirer_paiement(pk, now=now) for pk in paiement_ids)
