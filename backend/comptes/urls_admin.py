from django.urls import path

from .stats import StatistiquesView, VerifierDelaisView

urlpatterns = [
    path("statistiques/", StatistiquesView.as_view()),
    path("verifier-delais/", VerifierDelaisView.as_view()),
]