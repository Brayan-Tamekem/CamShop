from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.permissions import EstClient
from .serializers import CreationCommandeSerializer, CommandeSerializer
from .services import creer_commandes


class CommandeCreateView(APIView):
    permission_classes = [EstClient]

    def post(self, request):
        s = CreationCommandeSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        commandes = creer_commandes(client=request.user, **s.validated_data)
        return Response(CommandeSerializer(commandes, many=True).data, status=status.HTTP_201_CREATED)