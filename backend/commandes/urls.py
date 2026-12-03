from django.urls import path
from .views import CommandeCreateView

urlpatterns = [
    path("commandes/", CommandeCreateView.as_view()),
]