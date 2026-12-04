from rest_framework.response import Response
from rest_framework.views import APIView

from commandes.serializers import CommandeClientSerializer
from comptes.permissions import EstClient
from .services import confirmer_par_code, confirmer_reception, verifier_echeances


class ConfirmerCodeView(APIView):
    permission_classes = [EstClient]

    def post(self, request, pk):
        verifier_echeances()  # une commande expirée ne peut plus être confirmée
        commande = confirmer_par_code(pk, request.user, request.data.get("code", ""))
        return Response(CommandeClientSerializer(commande).data)


class ConfirmerReceptionView(APIView):
    permission_classes = [EstClient]

    def post(self, request, pk):
        commande = confirmer_reception(pk, request.user)
        return Response(CommandeClientSerializer(commande).data)