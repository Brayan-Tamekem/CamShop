from django.db.models import Q
from rest_framework import generics, permissions
from rest_framework.exceptions import ValidationError

from .models import Categorie, Produit
from .serializers import CategorieSerializer, ProduitSerializer


def produits_visibles():
    """Produits actifs de vendeurs validés et non suspendus."""
    return (
        Produit.objects.filter(
            actif=True,
            vendeur__is_active=True,
            vendeur__profil_vendeur__statut="VALIDE",
        )
        .select_related("categorie", "vendeur__profil_vendeur")
        .order_by("-id")
    )


def entier(params, nom):
    valeur = params.get(nom)
    if valeur in (None, ""):
        return None
    try:
        return int(valeur)
    except ValueError:
        raise ValidationError({nom: "Doit être un nombre entier."})


class CategorieListView(generics.ListAPIView):
    queryset = Categorie.objects.all().order_by("nom")
    serializer_class = CategorieSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None


class ProduitListView(generics.ListAPIView):
    serializer_class = ProduitSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        qs = produits_visibles()
        p = self.request.query_params

        q = p.get("q", "").strip()
        if q:
            qs = qs.filter(Q(nom__icontains=q) | Q(description__icontains=q))

        categorie = entier(p, "categorie")
        if categorie is not None:
            qs = qs.filter(categorie_id=categorie)

        prix_min = entier(p, "prix_min")
        if prix_min is not None:
            qs = qs.filter(prix__gte=prix_min)

        prix_max = entier(p, "prix_max")
        if prix_max is not None:
            qs = qs.filter(prix__lte=prix_max)

        vendeur = entier(p, "vendeur")
        if vendeur is not None:
            qs = qs.filter(vendeur_id=vendeur)

        return qs


class ProduitDetailView(generics.RetrieveAPIView):
    serializer_class = ProduitSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        return produits_visibles()