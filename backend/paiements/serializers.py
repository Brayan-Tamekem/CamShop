from rest_framework import serializers

from .models import Paiement


class PaiementSerializer(serializers.ModelSerializer):
    commande_id = serializers.IntegerField(read_only=True)
    operateur = serializers.SerializerMethodField()

    class Meta:
        model = Paiement
        fields = (
            "id",
            "commande_id",
            "operateur",
            "numero",
            "montant",
            "statut",
            "code_confirmation",
            "echeance",
        )

    def get_operateur(self, paiement):
        return {
            Paiement.Operateur.MOMO: "MTN_MOMO",
            Paiement.Operateur.OM: "ORANGE_MONEY",
        }[paiement.operateur]

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        request = self.context.get("request")
        if not request or not request.user.is_authenticated or not (
            request.user.role == "ADMIN"
            or instance.commande.vendeur_id == request.user.id
        ):
            representation.pop("code_confirmation", None)
        return representation
