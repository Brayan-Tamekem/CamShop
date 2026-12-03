from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import InscriptionView, ConnexionView, MonCompteView

urlpatterns = [
    path("inscription/", InscriptionView.as_view()),
    path("connexion/", ConnexionView.as_view()),
    path("refresh/", TokenRefreshView.as_view()),
    path("moi/", MonCompteView.as_view()),
]