from django.db.models import ProtectedError, Q
from rest_framework import generics, permissions, status
from rest_framework.exceptions import APIException, NotFound
from rest_framework.response import Response

from comptes.models import ProfilVendeur, Utilisateur
from comptes.permissions import EstAdmin, EstVendeurValide
from .models import Categorie, Produit
from .serializers import (
    CategorieSerializer,
    ProduitAdminWriteSerializer,
    ProduitSerializer,
)


class CategorieUtilisee(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Cette catégorie est encore utilisée par un produit."
    default_code = "categorie_utilisee"


class ProduitAvecCommandes(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Ce produit figure déjà dans une commande."
    default_code = "produit_avec_commandes"


class CategorieListCreateView(generics.ListCreateAPIView):
    queryset = Categorie.objects.all().order_by("nom")
    serializer_class = CategorieSerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated(), EstAdmin()]


class CategorieDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Categorie.objects.all()
    serializer_class = CategorieSerializer
    http_method_names = ("get", "patch", "delete", "head", "options")

    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated(), EstAdmin()]

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError as exc:
            raise CategorieUtilisee() from exc


class ProduitPublicListView(generics.ListAPIView):
    serializer_class = ProduitSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    def get_queryset(self):
        if self.request.user.is_authenticated and self.request.user.role == Utilisateur.Role.ADMIN:
            return Produit.objects.select_related(
                "vendeur", "vendeur__profil_vendeur", "categorie"
            ).order_by("id")
        return (
            Produit.objects.select_related(
                "vendeur", "vendeur__profil_vendeur", "categorie"
            )
            .filter(
                vendeur__is_active=True,
                vendeur__profil_vendeur__statut="VALIDE",
                actif=True,
            )
            .order_by("id")
        )


class ProduitPublicDetailView(generics.RetrieveAPIView):
    serializer_class = ProduitSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        queryset = Produit.objects.select_related(
            "vendeur", "vendeur__profil_vendeur", "categorie"
        )
        user = self.request.user
        if user.is_authenticated and user.role == Utilisateur.Role.ADMIN:
            return queryset
        visible_vendeur = Q(
            vendeur__is_active=True,
            vendeur__profil_vendeur__statut=ProfilVendeur.Statut.VALIDE,
        )
        if user.is_authenticated and user.role == Utilisateur.Role.VENDEUR:
            visible_vendeur |= Q(vendeur=user)
        return queryset.filter(visible_vendeur)

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        can_view_inactive = request.user.is_authenticated and (
            request.user.role == Utilisateur.Role.ADMIN
            or instance.vendeur_id == request.user.id
        )
        if not instance.actif and not can_view_inactive:
            raise NotFound("Le produit demandé est introuvable ou non visible.")
        return Response(self.get_serializer(instance).data)


class VendeurProduitListCreateView(generics.ListCreateAPIView):
    serializer_class = ProduitSerializer
    permission_classes = [permissions.IsAuthenticated, EstVendeurValide]
    pagination_class = None

    def get_queryset(self):
        return (
            Produit.objects.filter(vendeur=self.request.user)
            .select_related("vendeur", "vendeur__profil_vendeur", "categorie")
            .order_by("id")
        )

    def perform_create(self, serializer):
        serializer.save(vendeur=self.request.user)


class VendeurProduitDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ProduitSerializer
    permission_classes = [permissions.IsAuthenticated, EstVendeurValide]
    http_method_names = ("get", "patch", "delete", "head", "options")

    def get_queryset(self):
        return (
            Produit.objects.filter(vendeur=self.request.user)
            .select_related("vendeur", "vendeur__profil_vendeur", "categorie")
        )

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError as exc:
            raise ProduitAvecCommandes() from exc


class AdminProduitDetailView(generics.UpdateAPIView):
    serializer_class = ProduitAdminWriteSerializer
    permission_classes = [permissions.IsAuthenticated, EstAdmin]
    queryset = Produit.objects.select_related("vendeur", "categorie")
    http_method_names = ("patch", "options", "head")
