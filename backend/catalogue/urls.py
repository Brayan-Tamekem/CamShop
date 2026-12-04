from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import CategorieListView, ProduitListView, ProduitDetailView
from .views_vendeur import MesProduitsViewSet

router = DefaultRouter()
router.register("vendeur/produits", MesProduitsViewSet, basename="vendeur-produits")

urlpatterns = [
    path("categories/", CategorieListView.as_view()),
    path("produits/", ProduitListView.as_view()),
    path("produits/<int:pk>/", ProduitDetailView.as_view()),
] + router.urls