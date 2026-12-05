from django.urls import path

from .views import (
    AdminProduitDetailView,
    CategorieDetailView,
    CategorieListCreateView,
    ProduitPublicDetailView,
    ProduitPublicListView,
    VendeurProduitDetailView,
    VendeurProduitListCreateView,
)

urlpatterns = [
    path("categories/", CategorieListCreateView.as_view()),
    path("categories/<int:pk>/", CategorieDetailView.as_view()),
    path("produits/", ProduitPublicListView.as_view()),
    path("produits/<int:pk>/", ProduitPublicDetailView.as_view()),
    path("vendeurs/produits/", VendeurProduitListCreateView.as_view()),
    path("vendeurs/produits/<int:pk>/", VendeurProduitDetailView.as_view()),
    path("admin/produits/<int:pk>/", AdminProduitDetailView.as_view()),
]
