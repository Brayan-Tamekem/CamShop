# Create your models here.
from django.db import models
from commandes.models import Commande


class Paiement(models.Model):
    class Operateur(models.TextChoices):
        MOMO = "MOMO", "MTN MoMo"
        OM = "OM", "Orange Money"

    class Statut(models.TextChoices):
        BLOQUE = "BLOQUE", "Bloqué"
        LIBERE = "LIBERE", "Libéré"
        REMBOURSE = "REMBOURSE", "Remboursé"

    commande = models.OneToOneField(Commande, on_delete=models.CASCADE, related_name="paiement")
    operateur = models.CharField(max_length=6, choices=Operateur.choices)
    numero = models.CharField(max_length=20)
    montant = models.PositiveIntegerField()
    statut = models.CharField(max_length=10, choices=Statut.choices, default=Statut.BLOQUE)
    code_confirmation = models.CharField(max_length=6, unique=True)
    echeance = models.DateTimeField()

    def __str__(self):
        return f"Paiement commande #{self.commande_id} - {self.statut}"