from datetime import timedelta
import mimetypes
from django.http import FileResponse

from django.db import transaction
from django.db.models import ProtectedError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from catalogue.models import Categorie, Produit
from commandes.models import Commande
from .serializers import (
    AdminUtilisateurSerializer,
    ConnexionSerializer,
    CreationModerateurSerializer,
    InscriptionClientSerializer,
    ModerateurSerializer,
    ProfilVendeurRefusSerializer,
    ProfilVendeurSerializer,
    RefreshSerializer,
    UtilisateurSerializer,
)
from .models import ProfilVendeur, Utilisateur
from .permissions import EstAdmin, EstModerateur


class InscriptionView(generics.CreateAPIView):
    serializer_class = InscriptionClientSerializer
    permission_classes = [permissions.AllowAny]


class ConnexionView(TokenObtainPairView):
    serializer_class = ConnexionSerializer


class RefreshView(TokenRefreshView):
    serializer_class = RefreshSerializer


class MonCompteView(generics.RetrieveUpdateAPIView):
    serializer_class = UtilisateurSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ("get", "patch", "head", "options")

    def get_object(self):
        return self.request.user


class MaDemandeVendeurView(generics.ListCreateAPIView):
    serializer_class = ProfilVendeurSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if self.request.user.role not in (
            Utilisateur.Role.CLIENT,
            Utilisateur.Role.VENDEUR,
        ):
            return ProfilVendeur.objects.none()
        return ProfilVendeur.objects.filter(utilisateur=self.request.user)

    def get(self, request, *args, **kwargs):
        if request.user.role not in (
            Utilisateur.Role.CLIENT,
            Utilisateur.Role.VENDEUR,
        ):
            return Response(
                {"detail": "Vous n'êtes pas autorisé à effectuer cette action."},
                status=status.HTTP_403_FORBIDDEN,
            )
        profil = self.get_queryset().first()
        if profil is None:
            return Response(
                {"detail": "Aucune demande vendeur n'a été trouvée."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(self.get_serializer(profil).data)

    def post(self, request, *args, **kwargs):
        if request.user.role != Utilisateur.Role.CLIENT:
            return Response(
                {"detail": "Seul un client peut déposer une demande vendeur."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().post(request, *args, **kwargs)


class DemandesVendeurModerationView(generics.ListAPIView):
    serializer_class = ProfilVendeurSerializer
    permission_classes = [permissions.IsAuthenticated, EstModerateur]
    queryset = ProfilVendeur.objects.select_related("utilisateur").all()
    pagination_class = None


class DetailDemandeVendeurModerationView(generics.RetrieveAPIView):
    serializer_class = ProfilVendeurSerializer
    permission_classes = [permissions.IsAuthenticated, EstModerateur]
    queryset = ProfilVendeur.objects.select_related("utilisateur").all()


class DocumentIdentiteVendeurView(APIView):
    permission_classes = [permissions.IsAuthenticated, EstModerateur]

    def get(self, request, pk, document):
        if document not in ("cni", "selfie"):
            return Response({"detail": "Document absent."}, status=status.HTTP_404_NOT_FOUND)
        profil = get_object_or_404(ProfilVendeur, pk=pk)
        field = profil.cni_image if document == "cni" else profil.selfie_image
        if not field:
            return Response({"detail": "Document absent."}, status=status.HTTP_404_NOT_FOUND)
        response = FileResponse(
            field.open("rb"),
            content_type=mimetypes.guess_type(field.name)[0] or "application/octet-stream",
        )
        response["Content-Disposition"] = "inline"
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


class DecisionDemandeVendeurView(APIView):
    permission_classes = [permissions.IsAuthenticated, EstModerateur]

    @transaction.atomic
    def post(self, request, pk, decision):
        profil = get_object_or_404(
            ProfilVendeur.objects.select_for_update().select_related("utilisateur"),
            pk=pk,
        )
        if profil.statut != ProfilVendeur.Statut.EN_ATTENTE:
            return Response(
                {"detail": "Cette demande a déjà été traitée."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if decision == "valider":
            profil.statut = ProfilVendeur.Statut.VALIDE
            profil.motif_refus = ""
            profil.save(update_fields=("statut", "motif_refus"))
            profil.utilisateur.role = Utilisateur.Role.VENDEUR
            profil.utilisateur.save(update_fields=("role",))
        else:
            serializer = ProfilVendeurRefusSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            profil.statut = ProfilVendeur.Statut.REFUSE
            profil.motif_refus = serializer.validated_data["motif_refus"]
            profil.save(update_fields=("statut", "motif_refus"))

        return Response(
            {
                "id": profil.id,
                "statut": profil.statut,
                "motif_refus": profil.motif_refus,
            }
        )


class AdminUtilisateursView(generics.ListAPIView):
    serializer_class = AdminUtilisateurSerializer
    permission_classes = [permissions.IsAuthenticated, EstAdmin]
    queryset = Utilisateur.objects.all().order_by("id")
    pagination_class = None


class AdminUtilisateurDetailView(generics.UpdateAPIView):
    serializer_class = AdminUtilisateurSerializer
    permission_classes = [permissions.IsAuthenticated, EstAdmin]
    queryset = Utilisateur.objects.all()
    http_method_names = ("patch", "options", "head")


class AdminModerateursView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated, EstAdmin]
    queryset = Utilisateur.objects.filter(role=Utilisateur.Role.MODERATEUR).order_by("id")
    pagination_class = None

    def get_serializer_class(self):
        if self.request.method == "POST":
            return CreationModerateurSerializer
        return ModerateurSerializer


class AdminModerateurDetailView(generics.UpdateAPIView):
    serializer_class = ModerateurSerializer
    permission_classes = [permissions.IsAuthenticated, EstAdmin]
    queryset = Utilisateur.objects.filter(role=Utilisateur.Role.MODERATEUR)
    http_method_names = ("patch", "options", "head")


class AdminStatistiquesView(APIView):
    permission_classes = [permissions.IsAuthenticated, EstAdmin]

    def get(self, request):
        depuis = timezone.now() - timedelta(days=30)
        return Response(
            {
                "utilisateurs": Utilisateur.objects.count(),
                "nouveaux_utilisateurs_30j": Utilisateur.objects.filter(
                    date_joined__gte=depuis
                ).count(),
                "produits": Produit.objects.count(),
                "produits_actifs": Produit.objects.filter(actif=True).count(),
                "commandes": Commande.objects.count(),
                "commandes_30j": Commande.objects.filter(
                    date_creation__gte=depuis
                ).count(),
                "commandes_en_attente": Commande.objects.filter(
                    statut=Commande.Statut.EN_ATTENTE
                ).count(),
            }
        )
