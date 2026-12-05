# Create your models here.
from django.db import models

# Create your models here.
from django.conf import settings
from django.db import models
from catalogue.models import Produit


class Commande(models.Model):
    class Mode(models.TextChoices):
        WHATSAPP = "WHATSAPP", "WhatsApp"
        MOMO = "MOMO", "MTN MoMo"
        OM = "OM", "Orange Money"

    class Statut(models.TextChoices):
        EN_ATTENTE = "EN_ATTENTE", "En attente"
        ACCEPTEE = "ACCEPTEE", "Acceptée"
        REFUSEE = "REFUSEE", "Refusée"
        EN_LIVRAISON = "EN_LIVRAISON", "En livraison"
        LIVREE = "LIVREE", "Livrée"
        REMBOURSEE = "REMBOURSEE", "Remboursée"

    client = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="commandes_passees"
    )
    vendeur = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="commandes_recues"
    )
    mode = models.CharField(max_length=10, choices=Mode.choices)
    statut = models.CharField(max_length=15, choices=Statut.choices, default=Statut.EN_ATTENTE)
    total = models.PositiveIntegerField(default=0)
    adresse_livraison = models.TextField()
    date_creation = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Commande #{self.pk} - {self.statut}"


class LigneCommande(models.Model):
    commande = models.ForeignKey(Commande, on_delete=models.CASCADE, related_name="lignes")
    produit = models.ForeignKey(Produit, on_delete=models.PROTECT)
    quantite = models.PositiveIntegerField()
    prix_unitaire = models.PositiveIntegerField(help_text="Prix au moment de la commande")

    def __str__(self):
        return f"{self.quantite} x {self.produit}"