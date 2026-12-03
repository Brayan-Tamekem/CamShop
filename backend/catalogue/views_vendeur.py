from django.db.models import ProtectedError
from rest_framework import status, viewsets
from rest_framework.response import Response

from comptes.permissions import EstVendeurValide
from .models import Produit
from .serializers import ProduitVendeurSerializer


class MesProduitsViewSet(viewsets.ModelViewSet):
    serializer_class = ProduitVendeurSerializer
    permission_classes = [EstVendeurValide]

    def get_queryset(self):
        # Le vendeur ne voit et ne modifie que ses propres produits
        return Produit.objects.filter(vendeur=self.request.user).order_by("-id")

    def perform_create(self, serializer):
        serializer.save(vendeur=self.request.user)

    def destroy(self, request, *args, **kwargs):
        produit = self.get_object()
        try:
            produit.delete()
        except ProtectedError:
            # Produit déjà commandé : on le désactive au lieu de le supprimer
            produit.actif = False
            produit.save(update_fields=["actif"])
            return Response(
                {"detail": "Produit déjà commandé : il a été désactivé."},
                status=status.HTTP_200_OK,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)