# Register your models here.
from django.contrib import admin
from .models import Paiement


@admin.register(Paiement)
class PaiementAdmin(admin.ModelAdmin):
    list_display = ("commande", "operateur", "montant", "statut", "echeance")
    list_filter = ("statut", "operateur")