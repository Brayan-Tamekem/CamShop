from django.db import transaction
from rest_framework import generics
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ProfilVendeur
from .permissions import EstModerateur
from .serializers import MotifRefusSerializer, ProfilVendeurSerializer


class DemandesView(generics.ListAPIView):
    """MO-01 et MO-04 : toutes les demandes, filtrables par ?statut="""
    serializer_class = ProfilVendeurSerializer
    permission_classes = [EstModerateur]
    pagination_class = None

    def get_queryset(self):
        qs = ProfilVendeur.objects.select_related("utilisateur").order_by("-id")
        statut = self.request.query_params.get("statut")
        if statut:
            if statut not in ProfilVendeur.Statut.values:
                raise ValidationError({"statut": "Statut inconnu."})
            qs = qs.filter(statut=statut)
        return qs


class DemandeDetailView(generics.RetrieveAPIView):
    """MO-02 : toutes les informations d'une demande."""
    serializer_class = ProfilVendeurSerializer
    permission_classes = [EstModerateur]
    queryset = ProfilVendeur.objects.select_related("utilisateur")


class DecisionView(APIView):
    """MO-03 : valider ou refuser (motif obligatoire pour refuser)."""
    permission_classes = [EstModerateur]
    decision = None  # "valider" ou "refuser", défini dans urls_moderation.py

    def post(self, request, pk):
        motif = ""
        if self.decision == "refuser":
            s = MotifRefusSerializer(data=request.data)
            s.is_valid(raise_exception=True)
            motif = s.validated_data["motif"]

        with transaction.atomic():
            profil = ProfilVendeur.objects.select_for_update(of=("self",)).filter(pk=pk).first()
            if profil is None:
                raise NotFound("Demande introuvable.")
            if profil.statut != ProfilVendeur.Statut.EN_ATTENTE:
                raise ValidationError({"detail": "Cette demande a déjà été traitée."})
            profil.statut = (
                ProfilVendeur.Statut.VALIDE if self.decision == "valider"
                else ProfilVendeur.Statut.REFUSE
            )
            profil.motif_refus = motif
            profil.save(update_fields=["statut", "motif_refus"])

        profil = ProfilVendeur.objects.select_related("utilisateur").get(pk=pk)
        return Response(ProfilVendeurSerializer(profil).data)