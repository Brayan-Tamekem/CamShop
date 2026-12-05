from django.urls import path

from .views import PaiementListView

urlpatterns = [
    path("", PaiementListView.as_view()),
]
