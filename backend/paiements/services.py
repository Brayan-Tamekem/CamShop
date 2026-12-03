import secrets
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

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