from django.urls import path
from .views import CategorieListView, ProduitListView, ProduitDetailView

urlpatterns = [
    path("categories/", CategorieListView.as_view()),
    path("produits/", ProduitListView.as_view()),
    path("produits/<int:pk>/", ProduitDetailView.as_view()),
]