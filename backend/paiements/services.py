import secrets
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from commandes.models import Commande
from commandes.stock import retablir_stock
from .models import Paiement


def generer_code_unique():
    while True:
        code = f"{secrets.randbelow(10**6):06d}"
        if not Paiement.objects.filter(code_confirmation=code).exists():
            return code


def creer_paiement(commande, operateur, numero):
    return Paiement.objects.create(
        commande=commande,
        operateur=operateur,
        numero=numero,
        montant=commande.total,
        code_confirmation=generer_code_unique(),
        echeance=timezone.now() + timedelta(minutes=settings.DELAI_CONFIRMATION_MINUTES),
    )


def rembourser_paiement(commande):
    """Passe le paiement à REMBOURSE s'il existe et est encore bloqué.
    À appeler dans une transaction."""
    paiement = (
        Paiement.objects.select_for_update()
        .filter(commande=commande, statut=Paiement.Statut.BLOQUE)
        .first()
    )
    if paiement:
        paiement.statut = Paiement.Statut.REMBOURSE
        paiement.save(update_fields=["statut"])
    return paiement


def _commande_du_client(commande_id, client):
    try:
        return Commande.objects.select_for_update().get(pk=commande_id, client=client)
    except Commande.DoesNotExist:
        raise NotFound("Commande introuvable.")


@transaction.atomic
def confirmer_par_code(commande_id, client, code):
    """Mobile Money : bon code -> commande LIVREE et paiement LIBERE."""
    commande = _commande_du_client(commande_id, client)
    paiement = Paiement.objects.select_for_update().filter(commande=commande).first()
    if paiement is None:
        raise ValidationError({"detail": "Cette commande n'a pas de code (paiement WhatsApp)."})
    if commande.statut != Commande.Statut.EN_LIVRAISON or paiement.statut != Paiement.Statut.BLOQUE:
        raise ValidationError({"detail": "Cette commande ne peut pas être confirmée dans son état actuel."})
    if not secrets.compare_digest(str(code).strip().encode(), paiement.code_confirmation.encode()):
        raise ValidationError({"code": "Code incorrect."})  # rien n'est modifié

    paiement.statut = Paiement.Statut.LIBERE
    paiement.save(update_fields=["statut"])
    commande.statut = Commande.Statut.LIVREE
    commande.save(update_fields=["statut"])
    return commande


@transaction.atomic
def confirmer_reception(commande_id, client):
    """WhatsApp : le client signale la réception, sans code."""
    commande = _commande_du_client(commande_id, client)
    if commande.mode != Commande.Mode.WHATSAPP:
        raise ValidationError({"detail": "Cette commande se confirme avec le code de confirmation."})
    if commande.statut != Commande.Statut.EN_LIVRAISON:
        raise ValidationError({"detail": "La commande n'est pas encore en livraison."})
    commande.statut = Commande.Statut.LIVREE
    commande.save(update_fields=["statut"])
    return commande


def verifier_echeances():
    """Paiements BLOQUE dont l'échéance est passée -> REMBOURSE, commande
    REMBOURSEE, stock rétabli. Renvoie le nombre de remboursements."""
    ids = list(
        Paiement.objects.filter(
            statut=Paiement.Statut.BLOQUE, echeance__lt=timezone.now()
        ).values_list("commande_id", flat=True)
    )
    rembourses = 0
    for commande_id in ids:
        with transaction.atomic():
            commande = Commande.objects.select_for_update().get(pk=commande_id)
            paiement = Paiement.objects.select_for_update().get(commande=commande)
            if paiement.statut != Paiement.Statut.BLOQUE:  # déjà traité entre-temps
                continue
            paiement.statut = Paiement.Statut.REMBOURSE
            paiement.save(update_fields=["statut"])
            commande.statut = Commande.Statut.REMBOURSEE
            commande.save(update_fields=["statut"])
            retablir_stock(commande)
            rembourses += 1
    return rembourses