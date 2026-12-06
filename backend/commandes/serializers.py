import re

from rest_framework import serializers

from .models import Commande, LigneCommande


class LigneCommandeEntreeSerializer(serializers.Serializer):
    produit_id = serializers.IntegerField(min_value=1)
    quantite = serializers.IntegerField(min_value=1)


class PaiementEntreeSerializer(serializers.Serializer):
    operateur = serializers.ChoiceField(choices=("MTN_MOMO", "ORANGE_MONEY"))
    numero = serializers.CharField(max_length=20, trim_whitespace=True)


class CreationCommandeSerializer(serializers.Serializer):
    mode = serializers.ChoiceField(choices=Commande.Mode.choices)
    adresse_livraison = serializers.CharField(trim_whitespace=True)
    lignes = LigneCommandeEntreeSerializer(many=True, allow_empty=False)
    paiement = PaiementEntreeSerializer(required=False)

    def validate(self, attrs):
        mobile = attrs["mode"] in (Commande.Mode.MOMO, Commande.Mode.OM)
        if mobile and "paiement" not in attrs:
            raise serializers.ValidationError(
                {"paiement": "Les informations de paiement sont obligatoires."}
            )
        if not mobile and "paiement" in attrs:
            raise serializers.ValidationError(
                {"paiement": "Un paiement mobile n'est pas accepté pour une commande WhatsApp."}
            )
        if mobile:
            attendu = {
                Commande.Mode.MOMO: "MTN_MOMO",
                Commande.Mode.OM: "ORANGE_MONEY",
            }[attrs["mode"]]
            if attrs["paiement"]["operateur"] != attendu:
                raise serializers.ValidationError(
                    {"paiement": "L'opérateur ne correspond pas au mode de commande."}
                )
            numero = attrs["paiement"]["numero"]
            if not re.fullmatch(r"[0-9+ ]{8,16}", numero):
                raise serializers.ValidationError(
                    {"paiement": {"numero": "Saisissez un numéro valide."}}
                )
            numero_normalise = numero.replace("+", "").replace(" ", "")
            if not numero_normalise.isdigit() or not 9 <= len(numero_normalise) <= 15:
                raise serializers.ValidationError(
                    {"paiement": {"numero": "Saisissez un numéro valide."}}
                )
            attrs["paiement"]["numero"] = numero_normalise
        if not attrs["adresse_livraison"]:
            raise serializers.ValidationError(
                {"adresse_livraison": "L'adresse de livraison est obligatoire."}
            )
        return attrs


class LigneCommandeSerializer(serializers.ModelSerializer):
    produit_id = serializers.IntegerField(read_only=True)
    produit_nom = serializers.CharField(source="produit.nom", read_only=True)

    class Meta:
        model = LigneCommande
        fields = ("produit_id", "produit_nom", "quantite", "prix_unitaire")


class CommandeSerializer(serializers.ModelSerializer):
    client_id = serializers.IntegerField(read_only=True)
    client_nom = serializers.SerializerMethodField()
    vendeur_id = serializers.IntegerField(read_only=True)
    vendeur_nom_boutique = serializers.SerializerMethodField()
    lignes = LigneCommandeSerializer(many=True, read_only=True)
    code_confirmation = serializers.SerializerMethodField()

    class Meta:
        model = Commande
        fields = (
            "id",
            "client_id",
            "client_nom",
            "vendeur_id",
            "vendeur_nom_boutique",
            "mode",
            "statut",
            "total",
            "adresse_livraison",
            "date_creation",
            "lignes",
            "code_confirmation",
        )

    def get_client_nom(self, commande):
        request = self.context.get("request")
        if (
            request
            and request.user.is_authenticated
            and (
                request.user.role == "ADMIN"
                or commande.vendeur_id == request.user.id
            )
        ):
            return commande.client.get_full_name() or "Client"
        return None

    def get_vendeur_nom_boutique(self, commande):
        profil = getattr(commande.vendeur, "profil_vendeur", None)
        if profil and profil.nom_boutique:
            return profil.nom_boutique
        return "Boutique"

    def get_code_confirmation(self, commande):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return None
        if request.user.role == "ADMIN" or commande.vendeur_id == request.user.id:
            paiement = getattr(commande, "paiement", None)
            return paiement.code_confirmation if paiement else None
        return None

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        request = self.context.get("request")
        if not request or not request.user.is_authenticated or not (
            request.user.role == "ADMIN" or instance.vendeur_id == request.user.id
        ):
            representation.pop("code_confirmation", None)
        return representation


class StatutCommandeSerializer(serializers.Serializer):
    statut = serializers.ChoiceField(
        choices=(
            Commande.Statut.ACCEPTEE,
            Commande.Statut.REFUSEE,
            Commande.Statut.EN_LIVRAISON,
        )
    )

    def to_internal_value(self, data):
        if set(data.keys()) != {"statut"}:
            raise serializers.ValidationError(
                {"detail": "Seul le statut de la commande peut être modifié ici."}
            )
        return super().to_internal_value(data)
