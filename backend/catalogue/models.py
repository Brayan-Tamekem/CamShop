# Create your models here.
from django.conf import settings
from django.db import models


class Categorie(models.Model):
    nom = models.CharField(max_length=80, unique=True)

    def __str__(self):
        return self.nom


class Produit(models.Model):
    vendeur = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name="produits", limit_choices_to={"role": "VENDEUR"},
    )
    categorie = models.ForeignKey(Categorie, on_delete=models.PROTECT, related_name="produits")
    nom = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    prix = models.PositiveIntegerField(help_text="Prix en FCFA")
    stock = models.PositiveIntegerField(default=0)
    photo = models.ImageField(upload_to="produits/", blank=True, null=True)
    actif = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(stock__gte=0), name="stock_positif"),
        ]

    def __str__(self):
        return self.nom