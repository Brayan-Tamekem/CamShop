from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import ProfilVendeur
from .permissions import EstVendeur
from .serializers import DemandeVendeurSerializer, ProfilVendeurSerializer


class DemandeVendeurView(generics.CreateAPIView):
    """VE-01 : crée le compte VENDEUR et son profil EN_ATTENTE."""
    serializer_class = DemandeVendeurSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(
            {"detail": "Demande envoyée. Connectez-vous pour suivre son statut.",
             "statut": "EN_ATTENTE"},
            status=status.HTTP_201_CREATED,
        )


class MaDemandeView(generics.RetrieveUpdateAPIView):
    """VE-02 : suivre sa demande. PUT : nouvelle demande après un refus."""
    serializer_class = ProfilVendeurSerializer
    permission_classes = [EstVendeur]
    http_method_names = ["get", "put", "head", "options"]

    def get_object(self):
        return get_object_or_404(
            ProfilVendeur.objects.select_related("utilisateur"),
            utilisateur=self.request.user,
        )

    def update(self, request, *args, **kwargs):
        profil = self.get_object()
        if profil.statut != ProfilVendeur.Statut.REFUSE:
            raise ValidationError(
                {"detail": "Une nouvelle demande n'est possible qu'après un refus."}
            )
        s = self.get_serializer(profil, data=request.data)
        s.is_valid(raise_exception=True)
        s.save(statut=ProfilVendeur.Statut.EN_ATTENTE, motif_refus="")
        return Response(s.data)