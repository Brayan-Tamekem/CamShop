from django.urls import path, re_path
from .views import (
    AdminModerateurDetailView,
    AdminModerateursView,
    AdminStatistiquesView,
    AdminUtilisateurDetailView,
    AdminUtilisateursView,
    DecisionDemandeVendeurView,
    DocumentIdentiteVendeurView,
    DemandesVendeurModerationView,
    DetailDemandeVendeurModerationView,
    MaDemandeVendeurView,
)

urlpatterns = [
    path("vendeurs/demande/", MaDemandeVendeurView.as_view()),
    path(
        "moderation/demandes-vendeurs/",
        DemandesVendeurModerationView.as_view(),
    ),
    path(
        "moderation/demandes-vendeurs/<int:pk>/",
        DetailDemandeVendeurModerationView.as_view(),
    ),
    path(
        "moderation/demandes-vendeurs/<int:pk>/documents/<str:document>/",
        DocumentIdentiteVendeurView.as_view(),
    ),
    re_path(
        r"^moderation/demandes-vendeurs/(?P<pk>[0-9]+)/(?P<decision>valider|refuser)/$",
        DecisionDemandeVendeurView.as_view(),
        name="decision-demande-vendeur",
    ),
    path("admin/utilisateurs/", AdminUtilisateursView.as_view()),
    path("admin/utilisateurs/<int:pk>/", AdminUtilisateurDetailView.as_view()),
    path("admin/moderateurs/", AdminModerateursView.as_view()),
    path("admin/moderateurs/<int:pk>/", AdminModerateurDetailView.as_view()),
    path("admin/statistiques/", AdminStatistiquesView.as_view()),
]
