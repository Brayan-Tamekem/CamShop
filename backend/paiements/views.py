import hmac
import os

from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.models import Utilisateur
from comptes.permissions import EstClientVendeurOuAdmin, EstVendeurOuAdmin
from commandes.models import Commande
from .models import Paiement
from .serializers import PaiementSerializer
from .services import expirer_paiements_echus


class PaiementListView(generics.ListAPIView):
    serializer_class = PaiementSerializer
    permission_classes = [permissions.IsAuthenticated, EstVendeurOuAdmin]
    pagination_class = None

    def get_queryset(self):
        queryset = Paiement.objects.select_related("commande").order_by("-id")
        if self.request.user.role == Utilisateur.Role.VENDEUR:
            return queryset.filter(commande__vendeur=self.request.user)
        return queryset


class PaiementCommandeView(APIView):
    permission_classes = [permissions.IsAuthenticated, EstClientVendeurOuAdmin]

    def get(self, request, pk):
        if request.user.role == Utilisateur.Role.CLIENT:
            commande = get_object_or_404(
                Commande.objects.all(),
                pk=pk,
                client=request.user,
            )
        elif request.user.role == Utilisateur.Role.VENDEUR:
            commande = get_object_or_404(
                Commande.objects.all(),
                pk=pk,
                vendeur=request.user,
            )
        else:
            commande = get_object_or_404(Commande.objects.all(), pk=pk)
        paiement = get_object_or_404(
            Paiement.objects.select_related("commande"),
            commande=commande,
        )
        return Response(PaiementSerializer(paiement, context={"request": request}).data)


class ExpirerPaiementsCronView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        secret = os.getenv("VERCEL_CRON_SECRET")
        if not secret:
            return Response(
                {"detail": "Le traitement automatique des paiements n'est pas configuré."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        authorization = request.headers.get("Authorization", "")
        if not hmac.compare_digest(authorization, f"Bearer {secret}"):
            return Response(
                {"detail": "Vous n'êtes pas autorisé à effectuer cette action."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return Response({"paiements_expires": expirer_paiements_echus()})
