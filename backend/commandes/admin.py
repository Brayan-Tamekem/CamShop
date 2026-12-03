# Register your models here.
from django.contrib import admin
from .models import Commande, LigneCommande


class LigneInline(admin.TabularInline):
    model = LigneCommande
    extra = 0


@admin.register(Commande)
class CommandeAdmin(admin.ModelAdmin):
    list_display = ("id", "client", "vendeur", "mode", "statut", "total", "date_creation")
    list_filter = ("statut", "mode")
    inlines = [LigneInline]