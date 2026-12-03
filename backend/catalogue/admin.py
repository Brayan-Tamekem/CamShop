# Register your models here.
from django.contrib import admin
from .models import Categorie, Produit

admin.site.register(Categorie)


@admin.register(Produit)
class ProduitAdmin(admin.ModelAdmin):
    list_display = ("nom", "vendeur", "categorie", "prix", "stock", "actif")
    list_filter = ("categorie", "actif")
    search_fields = ("nom",)