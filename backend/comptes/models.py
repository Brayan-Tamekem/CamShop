# Create your models here.
from django.db import models

# Create your models here.
from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.validators import RegexValidator
from django.db import models
from .storage import IdentityDocumentStorage

class Utilisateur(AbstractUser):
    class Role(models.TextChoices):
        CLIENT = "CLIENT", "Client"
        VENDEUR = "VENDEUR", "Vendeur"
        MODERATEUR = "MODERATEUR", "Modérateur"
        ADMIN = "ADMIN", "Administrateur"

    email = models.EmailField(unique=True)
    telephone = models.CharField(max_length=20, blank=True)
    adresse = models.TextField(blank=True)
    role = models.CharField(max_length=12, choices=Role.choices, default=Role.CLIENT)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    def save(self, *args, **kwargs):
        if self.is_superuser:
            self.role = self.Role.ADMIN
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.username} ({self.role})"


class ProfilVendeur(models.Model):
    class Statut(models.TextChoices):
        EN_ATTENTE = "EN_ATTENTE", "En attente"
        VALIDE = "VALIDE", "Validé"
        REFUSE = "REFUSE", "Refusé"
        
    utilisateur = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profil_vendeur"
    )
    nom_boutique = models.CharField(max_length=120)
    numero_whatsapp = models.CharField(
        max_length=12,
        validators=[RegexValidator(r"^237\d{9}$", "Format attendu : 237XXXXXXXXX (12 chiffres).")],
    )
    description = models.TextField(blank=True)
    numero_cni = models.CharField(max_length=30, blank=True)
    cni_image = models.ImageField(
        storage=IdentityDocumentStorage(), upload_to="cni/", blank=True
    )
    selfie_image = models.ImageField(
        storage=IdentityDocumentStorage(), upload_to="selfies/", blank=True
    )
    statut = models.CharField(max_length=12, choices=Statut.choices, default=Statut.EN_ATTENTE)
    motif_refus = models.TextField(blank=True)

    def __str__(self):
        return f"{self.nom_boutique} - {self.statut}"
