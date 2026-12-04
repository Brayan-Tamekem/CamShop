from django.urls import path

from .views_moderation import DecisionView, DemandeDetailView, DemandesView

urlpatterns = [
    path("demandes/", DemandesView.as_view()),
    path("demandes/<int:pk>/", DemandeDetailView.as_view()),
    path("demandes/<int:pk>/valider/", DecisionView.as_view(decision="valider")),
    path("demandes/<int:pk>/refuser/", DecisionView.as_view(decision="refuser")),
]