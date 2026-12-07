from django.urls import path
from .views import InscriptionView, ConnexionView, MonCompteView, RefreshView

urlpatterns = [
    path("inscription/", InscriptionView.as_view()),
    path("connexion/", ConnexionView.as_view()),
    path("refresh/", RefreshView.as_view()),
    path("moi/", MonCompteView.as_view()),
]