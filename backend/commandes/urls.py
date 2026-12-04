from django.urls import path

from .views import (
    ActionVendeurView,
    CommandeCreateView,
    MaCommandeDetailView,
    MesCommandesView,
    VendeurCommandeDetailView,
    VendeurCommandesView,
)
from .whatsapp import LienWhatsAppView

urlpatterns = [
    path("commandes/", CommandeCreateView.as_view()),
    path("commandes/<int:pk>/whatsapp/", LienWhatsAppView.as_view()),
    path("mes-commandes/", MesCommandesView.as_view()),
    path("mes-commandes/<int:pk>/", MaCommandeDetailView.as_view()),
    path("vendeur/commandes/", VendeurCommandesView.as_view()),
    path("vendeur/commandes/<int:pk>/", VendeurCommandeDetailView.as_view()),
    path("vendeur/commandes/<int:pk>/accepter/", ActionVendeurView.as_view(action="accepter")),
    path("vendeur/commandes/<int:pk>/refuser/", ActionVendeurView.as_view(action="refuser")),
    path("vendeur/commandes/<int:pk>/en-livraison/", ActionVendeurView.as_view(action="livrer")),
]