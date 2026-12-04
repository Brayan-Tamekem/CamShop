from rest_framework import serializers

from .models import Paiement


class PaiementListeSerializer(serializers.ModelSerializer):
    commande_id = serializers.IntegerField(read_only=True)
    commande_statut = serializers.CharField(source="commande.statut", read_only=True)
    client_nom = serializers.CharField(source="commande.client.first_name", read_only=True)
    boutique = serializers.CharField(
        source="commande.vendeur.profil_vendeur.nom_boutique", read_only=True
    )

    class Meta:
        model = Paiement
        fields = ("id", "commande_id", "commande_statut", "client_nom", "boutique",
                  "operateur", "numero", "montant", "statut", "echeance")