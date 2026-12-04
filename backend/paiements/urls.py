from django.urls import path

from .views import ConfirmerCodeView, ConfirmerReceptionView, VendeurPaiementsView

urlpatterns = [
    path("mes-commandes/<int:pk>/confirmer/", ConfirmerCodeView.as_view()),
    path("mes-commandes/<int:pk>/recu/", ConfirmerReceptionView.as_view()),
    path("vendeur/paiements/", VendeurPaiementsView.as_view()),
]