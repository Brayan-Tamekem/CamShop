from django.db.models import Sum
from rest_framework.response import Response
from rest_framework.views import APIView

from commandes.serializers import CommandeClientSerializer
from comptes.permissions import EstClient, EstVendeurValide
from .models import Paiement
from .serializers import PaiementListeSerializer
from .services import confirmer_par_code, confirmer_reception, verifier_echeances


class ConfirmerCodeView(APIView):
    permission_classes = [EstClient]

    def post(self, request, pk):
        verifier_echeances()
        commande = confirmer_par_code(pk, request.user, request.data.get("code", ""))
        return Response(CommandeClientSerializer(commande).data)


class ConfirmerReceptionView(APIView):
    permission_classes = [EstClient]

    def post(self, request, pk):
        commande = confirmer_reception(pk, request.user)
        return Response(CommandeClientSerializer(commande).data)


class VendeurPaiementsView(APIView):
    """VE-09 : montants bloqués, libérés et remboursés du vendeur."""
    permission_classes = [EstVendeurValide]

    def get(self, request):
        verifier_echeances()
        paiements = Paiement.objects.filter(commande__vendeur=request.user).select_related(
            "commande__client", "commande__vendeur__profil_vendeur"
        )
        totaux = {s.lower(): 0 for s, _ in Paiement.Statut.choices}
        for ligne in paiements.order_by().values("statut").annotate(total=Sum("montant")):
            totaux[ligne["statut"].lower()] = ligne["total"] or 0
        return Response({
            "totaux": totaux,
            "paiements": PaiementListeSerializer(paiements.order_by("-id"), many=True).data,
        })