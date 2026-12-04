from django.urls import path
from rest_framework.routers import DefaultRouter

from .stats import StatistiquesView, VerifierDelaisView
from .views_admin import (
    CategoriesAdminViewSet,
    ChangerActifView,
    CommandeAdminDetailView,
    CommandesAdminView,
    ModerateursAdminView,
    PaiementsAdminView,
    ProduitsAdminView,
    RetirerProduitView,
    UtilisateursAdminView,
)

router = DefaultRouter()
router.register("categories", CategoriesAdminViewSet, basename="admin-categories")

urlpatterns = [
    path("statistiques/", StatistiquesView.as_view()),
    path("verifier-delais/", VerifierDelaisView.as_view()),
    path("utilisateurs/", UtilisateursAdminView.as_view()),
    path("utilisateurs/<int:pk>/suspendre/", ChangerActifView.as_view(actif=False)),
    path("utilisateurs/<int:pk>/reactiver/", ChangerActifView.as_view(actif=True)),
    path("moderateurs/", ModerateursAdminView.as_view()),
    path("produits/", ProduitsAdminView.as_view()),
    path("produits/<int:pk>/retirer/", RetirerProduitView.as_view()),
    path("commandes/", CommandesAdminView.as_view()),
    path("commandes/<int:pk>/", CommandeAdminDetailView.as_view()),
    path("paiements/", PaiementsAdminView.as_view()),
] + router.urls