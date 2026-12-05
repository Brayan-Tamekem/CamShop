from django.urls import path

from .views import (
    CommandeDetailView,
    CommandeListCreateView,
    CommandeStatutView,
    ConfirmationCodePaiementView,
    ConfirmationReceptionWhatsAppView,
    LienWhatsAppCommandeView,
)
from paiements.views import PaiementCommandeView

urlpatterns = [
    path("", CommandeListCreateView.as_view()),
    path("<int:pk>/", CommandeDetailView.as_view()),
    path("<int:pk>/statut/", CommandeStatutView.as_view()),
    path("<int:pk>/confirmer-reception/", ConfirmationReceptionWhatsAppView.as_view()),
    path("<int:pk>/confirmer-code/", ConfirmationCodePaiementView.as_view()),
    path("<int:pk>/lien-whatsapp/", LienWhatsAppCommandeView.as_view()),
    path("<int:pk>/paiement/", PaiementCommandeView.as_view()),
]
