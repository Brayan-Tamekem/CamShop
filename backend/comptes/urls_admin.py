from django.urls import path

from .stats import StatistiquesView

urlpatterns = [
    path("statistiques/", StatistiquesView.as_view()),
]