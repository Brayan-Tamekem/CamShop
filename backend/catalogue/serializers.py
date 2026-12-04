from rest_framework import serializers
from .models import Categorie, Produit


class CategorieSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categorie
        fields = ("id", "nom")


class ProduitSerializer(serializers.ModelSerializer):
    categorie = CategorieSerializer(read_only=True)
    vendeur_id = serializers.IntegerField(read_only=True)
    boutique = serializers.CharField(source="vendeur.profil_vendeur.nom_boutique", read_only=True)
    disponible = serializers.SerializerMethodField()

    class Meta:
        model = Produit
        fields = (
            "id", "nom", "description", "prix", "stock", "disponible",
            "photo", "categorie", "vendeur_id", "boutique",
        )

    def get_disponible(self, obj):
        return obj.stock > 0
    
class ProduitVendeurSerializer(serializers.ModelSerializer):
    disponible = serializers.SerializerMethodField()

    class Meta:
        model = Produit
        fields = ("id", "nom", "description", "prix", "stock", "disponible",
                  "photo", "categorie", "actif")

    def get_disponible(self, obj):
        return obj.stock > 0
    
class ProduitAdminSerializer(ProduitSerializer):
    class Meta(ProduitSerializer.Meta):
        fields = ProduitSerializer.Meta.fields + ("actif",)    