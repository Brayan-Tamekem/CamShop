from paiements.models import Paiement
from rest_framework import serializers
from .models import Commande, LigneCommande


class LignePanierSerializer(serializers.Serializer):
    produit_id = serializers.IntegerField()
    quantite = serializers.IntegerField(min_value=1)


class CreationCommandeSerializer(serializers.Serializer):
    lignes = LignePanierSerializer(many=True, allow_empty=False)
    mode = serializers.ChoiceField(choices=Commande.Mode.choices)
    adresse_livraison = serializers.CharField()
    numero_paiement = serializers.CharField(required=False, allow_blank=True)

    def validate(self, data):
        if data["mode"] in (Commande.Mode.MOMO, Commande.Mode.OM) and not data.get("numero_paiement"):
            raise serializers.ValidationError(
                {"numero_paiement": "Numéro requis pour un paiement Mobile Money."}
            )
        return data


class LigneCommandeSerializer(serializers.ModelSerializer):
    produit_nom = serializers.CharField(source="produit.nom", read_only=True)

    class Meta:
        model = LigneCommande
        fields = ("produit", "produit_nom", "quantite", "prix_unitaire")


class CommandeSerializer(serializers.ModelSerializer):
    boutique = serializers.CharField(source="vendeur.profil_vendeur.nom_boutique", read_only=True)
    lignes = LigneCommandeSerializer(many=True, read_only=True)

    class Meta:
        model = Commande
        fields = (
            "id", "vendeur", "boutique", "mode", "statut", "total",
            "adresse_livraison", "date_creation", "lignes",
        )
        
class PaiementClientSerializer(serializers.ModelSerializer):
    class Meta:
        model = Paiement
        fields = ("operateur", "numero", "montant", "statut", "echeance")


class PaiementVendeurSerializer(serializers.ModelSerializer):
    class Meta:
        model = Paiement
        fields = ("operateur", "numero", "montant", "statut", "echeance", "code_confirmation")


class CommandeClientSerializer(CommandeSerializer):
    paiement = PaiementClientSerializer(read_only=True, allow_null=True)  # null si WhatsApp

    class Meta(CommandeSerializer.Meta):
        fields = CommandeSerializer.Meta.fields + ("paiement",)


class CommandeVendeurSerializer(CommandeSerializer):
    client_nom = serializers.CharField(source="client.first_name", read_only=True)
    client_telephone = serializers.CharField(source="client.telephone", read_only=True)
    paiement = PaiementVendeurSerializer(read_only=True)

    class Meta(CommandeSerializer.Meta):
        fields = CommandeSerializer.Meta.fields + ("client_nom", "client_telephone", "paiement")        