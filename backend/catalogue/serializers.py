from rest_framework import serializers
from .models import Categorie, Produit


class CategorieSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categorie
        fields = ("id", "nom")
        read_only_fields = ("id",)


class PhotoProduitField(serializers.ImageField):
    def to_representation(self, value):
        if not value:
            return None
        return value.url


class ProduitSerializer(serializers.ModelSerializer):
    vendeur_id = serializers.IntegerField(source="vendeur.id", read_only=True)
    categorie_id = serializers.PrimaryKeyRelatedField(
        source="categorie",
        queryset=Categorie.objects.all(),
    )
    photo = PhotoProduitField(required=False, allow_null=True)

    class Meta:
        model = Produit
        fields = (
            "id",
            "vendeur_id",
            "categorie_id",
            "nom",
            "description",
            "prix",
            "stock",
            "photo",
            "actif",
        )
        read_only_fields = ("id", "vendeur_id")


class ProduitAdminWriteSerializer(serializers.ModelSerializer):
    vendeur_id = serializers.IntegerField(source="vendeur.id", read_only=True)
    categorie_id = serializers.PrimaryKeyRelatedField(
        source="categorie",
        read_only=True,
    )
    photo = PhotoProduitField(read_only=True)

    class Meta:
        model = Produit
        fields = (
            "id",
            "vendeur_id",
            "categorie_id",
            "nom",
            "description",
            "prix",
            "stock",
            "photo",
            "actif",
        )
        read_only_fields = (
            "id",
            "vendeur_id",
            "categorie_id",
            "nom",
            "description",
            "prix",
            "stock",
            "photo",
        )

    def update(self, instance, validated_data):
        instance.actif = validated_data["actif"]
        instance.save(update_fields=("actif",))
        return instance

    def to_internal_value(self, data):
        if set(data.keys()) != {"actif"}:
            raise serializers.ValidationError(
                {"detail": "Seul le champ actif peut être modifié ici."}
            )
        return super().to_internal_value(data)
