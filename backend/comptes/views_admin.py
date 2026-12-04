from django.db.models import ProtectedError, Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from catalogue.models import Categorie, Produit
from catalogue.serializers import CategorieSerializer, ProduitAdminSerializer
from commandes.models import Commande
from commandes.serializers import CommandeVendeurSerializer
from commandes.views import commandes_de
from paiements.models import Paiement
from paiements.serializers import PaiementListeSerializer
from paiements.services import verifier_echeances
from .models import Utilisateur
from .permissions import EstAdmin
from .serializers import CreerModerateurSerializer, UtilisateurAdminSerializer


def filtre_vrai_faux(valeur):
    return None if valeur not in ("true", "false") else valeur == "true"


# ---------- AD-01 / AD-02 : utilisateurs et modérateurs ----------
class UtilisateursAdminView(generics.ListAPIView):
    serializer_class = UtilisateurAdminSerializer
    permission_classes = [EstAdmin]
    pagination_class = None

    def get_queryset(self):
        qs = Utilisateur.objects.select_related("profil_vendeur").order_by("-id")
        p = self.request.query_params
        role = p.get("role")
        if role:
            if role not in Utilisateur.Role.values:
                raise ValidationError({"role": "Rôle inconnu."})
            qs = qs.filter(role=role)
        q = p.get("q", "").strip()
        if q:
            qs = qs.filter(Q(first_name__icontains=q) | Q(email__icontains=q))
        actif = filtre_vrai_faux(p.get("actif"))
        if actif is not None:
            qs = qs.filter(is_active=actif)
        return qs


class ChangerActifView(APIView):
    """Suspendre / réactiver un compte (client, vendeur ou modérateur)."""
    permission_classes = [EstAdmin]
    actif = None  # défini dans urls_admin.py

    def post(self, request, pk):
        user = get_object_or_404(Utilisateur, pk=pk)
        if not self.actif:
            if user.pk == request.user.pk:
                raise ValidationError({"detail": "Vous ne pouvez pas suspendre votre propre compte."})
            if user.role == Utilisateur.Role.ADMIN:
                raise ValidationError({"detail": "Un administrateur ne peut pas être suspendu."})
        user.is_active = self.actif
        user.save(update_fields=["is_active"])
        return Response(UtilisateurAdminSerializer(user).data)


class ModerateursAdminView(generics.ListCreateAPIView):
    permission_classes = [EstAdmin]
    pagination_class = None

    def get_queryset(self):
        return Utilisateur.objects.filter(role=Utilisateur.Role.MODERATEUR).order_by("-id")

    def get_serializer_class(self):
        if self.request.method == "POST":
            return CreerModerateurSerializer
        return UtilisateurAdminSerializer

    def create(self, request, *args, **kwargs):
        s = CreerModerateurSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        return Response(UtilisateurAdminSerializer(user).data, status=status.HTTP_201_CREATED)


# ---------- AD-03 : catégories ----------
class CategoriesAdminViewSet(viewsets.ModelViewSet):
    queryset = Categorie.objects.order_by("nom")
    serializer_class = CategorieSerializer
    permission_classes = [EstAdmin]
    pagination_class = None

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            raise ValidationError(
                {"detail": "Suppression impossible : des produits utilisent cette catégorie."}
            )


# ---------- AD-04 : produits ----------
class ProduitsAdminView(generics.ListAPIView):
    serializer_class = ProduitAdminSerializer
    permission_classes = [EstAdmin]
    pagination_class = None

    def get_queryset(self):
        qs = Produit.objects.select_related("categorie", "vendeur__profil_vendeur").order_by("-id")
        p = self.request.query_params
        q = p.get("q", "").strip()
        if q:
            qs = qs.filter(nom__icontains=q)
        if p.get("vendeur"):
            try:
                qs = qs.filter(vendeur_id=int(p["vendeur"]))
            except ValueError:
                raise ValidationError({"vendeur": "Doit être un nombre entier."})
        actif = filtre_vrai_faux(p.get("actif"))
        if actif is not None:
            qs = qs.filter(actif=actif)
        return qs


class RetirerProduitView(APIView):
    permission_classes = [EstAdmin]

    def post(self, request, pk):
        produit = get_object_or_404(Produit, pk=pk)
        produit.actif = False
        produit.save(update_fields=["actif"])
        return Response(ProduitAdminSerializer(produit).data)


# ---------- AD-05 : commandes et paiements ----------
class CommandesAdminView(generics.ListAPIView):
    serializer_class = CommandeVendeurSerializer
    permission_classes = [EstAdmin]
    pagination_class = None

    def get_queryset(self):
        verifier_echeances()
        qs = commandes_de()
        p = self.request.query_params
        if p.get("statut"):
            if p["statut"] not in Commande.Statut.values:
                raise ValidationError({"statut": "Statut inconnu."})
            qs = qs.filter(statut=p["statut"])
        if p.get("mode"):
            if p["mode"] not in Commande.Mode.values:
                raise ValidationError({"mode": "Mode inconnu."})
            qs = qs.filter(mode=p["mode"])
        return qs


class CommandeAdminDetailView(generics.RetrieveAPIView):
    serializer_class = CommandeVendeurSerializer
    permission_classes = [EstAdmin]

    def get_queryset(self):
        verifier_echeances()
        return commandes_de()


class PaiementsAdminView(generics.ListAPIView):
    serializer_class = PaiementListeSerializer
    permission_classes = [EstAdmin]
    pagination_class = None

    def get_queryset(self):
        verifier_echeances()
        qs = Paiement.objects.select_related(
            "commande__client", "commande__vendeur__profil_vendeur"
        ).order_by("-id")
        statut = self.request.query_params.get("statut")
        if statut:
            if statut not in Paiement.Statut.values:
                raise ValidationError({"statut": "Statut inconnu."})
            qs = qs.filter(statut=statut)
        return qs