from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.permissions import EstClient, EstVendeurValide
from paiements.services import verifier_echeances
from .models import Commande
from .serializers import (
    CommandeClientSerializer,
    CommandeVendeurSerializer,
    CreationCommandeSerializer,
)
from .services import changer_statut, creer_commandes


def commandes_de(**filtre):
    return (
        Commande.objects.filter(**filtre)
        .select_related("client", "vendeur__profil_vendeur", "paiement")
        .prefetch_related("lignes__produit")
        .order_by("-id")
    )


class CommandeCreateView(APIView):
    permission_classes = [EstClient]

    def post(self, request):
        s = CreationCommandeSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        commandes = creer_commandes(client=request.user, **s.validated_data)
        ids = [c.pk for c in commandes]
        data = CommandeClientSerializer(commandes_de(pk__in=ids), many=True).data
        return Response(data, status=status.HTTP_201_CREATED)


# ---------- Côté client ----------
class MesCommandesView(generics.ListAPIView):
    serializer_class = CommandeClientSerializer
    permission_classes = [EstClient]
    pagination_class = None

    def get_queryset(self):
        verifier_echeances()  # remboursements automatiques à chaque affichage
        return commandes_de(client=self.request.user)


class MaCommandeDetailView(generics.RetrieveAPIView):
    serializer_class = CommandeClientSerializer
    permission_classes = [EstClient]

    def get_queryset(self):
        verifier_echeances()
        return commandes_de(client=self.request.user)


# ---------- Côté vendeur ----------
class VendeurCommandesView(generics.ListAPIView):
    serializer_class = CommandeVendeurSerializer
    permission_classes = [EstVendeurValide]
    pagination_class = None

    def get_queryset(self):
        verifier_echeances()
        qs = commandes_de(vendeur=self.request.user)
        statut = self.request.query_params.get("statut")
        return qs.filter(statut=statut) if statut else qs


class VendeurCommandeDetailView(generics.RetrieveAPIView):
    serializer_class = CommandeVendeurSerializer
    permission_classes = [EstVendeurValide]

    def get_queryset(self):
        verifier_echeances()
        return commandes_de(vendeur=self.request.user)


class ActionVendeurView(APIView):
    permission_classes = [EstVendeurValide]
    action = None  # défini dans urls.py

    def post(self, request, pk):
        verifier_echeances()
        commande = changer_statut(pk, request.user, self.action)
        commande = commandes_de(pk=commande.pk).get()
        return Response(CommandeVendeurSerializer(commande).data)