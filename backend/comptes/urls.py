from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import ConnexionView, InscriptionView, MonCompteView
from .views_demande import DemandeVendeurView, MaDemandeView

urlpatterns = [
    path("inscription/", InscriptionView.as_view()),
    path("connexion/", ConnexionView.as_view()),
    path("refresh/", TokenRefreshView.as_view()),
    path("moi/", MonCompteView.as_view()),
    path("demande-vendeur/", DemandeVendeurView.as_view()),
    path("ma-demande/", MaDemandeView.as_view()),
]