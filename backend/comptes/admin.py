# Register your models here.
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import Utilisateur, ProfilVendeur


@admin.register(Utilisateur)
class UtilisateurAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("Infos plateforme", {"fields": ("role", "telephone", "adresse")}),)
    list_display = ("username", "email", "role", "is_active")
    list_filter = ("role", "is_active")


@admin.register(ProfilVendeur)
class ProfilVendeurAdmin(admin.ModelAdmin):
    list_display = ("nom_boutique", "utilisateur", "statut")
    list_filter = ("statut",)