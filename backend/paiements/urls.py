from django.urls import path

from .views import ConfirmerCodeView, ConfirmerReceptionView

urlpatterns = [
    path("mes-commandes/<int:pk>/confirmer/", ConfirmerCodeView.as_view()),
    path("mes-commandes/<int:pk>/recu/", ConfirmerReceptionView.as_view()),
]