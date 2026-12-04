from urllib.parse import quote

from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.permissions import EstClient
from .models import Commande


def construire_lien_whatsapp(commande):
    profil = commande.vendeur.profil_vendeur
    produits = "\n".join(
        f"- {ligne.quantite} x {ligne.produit.nom}"
        for ligne in commande.lignes.select_related("produit")
    )
    total = f"{commande.total:,}".replace(",", " ")
    message = (
        f"Bonjour, je suis {commande.client.first_name}.\n"
        f"Je vous contacte au sujet de la commande n°{commande.pk} :\n"
        f"{produits}\n"
        f"Total : {total} FCFA\n"
        f"Adresse de livraison : {commande.adresse_livraison}"
    )
    return f"https://wa.me/{profil.numero_whatsapp}?text={quote(message, safe='')}"


class LienWhatsAppView(APIView):
    permission_classes = [EstClient]

    def get(self, request, pk):
        try:
            commande = Commande.objects.select_related(
                "client", "vendeur__profil_vendeur"
            ).get(pk=pk, client=request.user)
        except Commande.DoesNotExist:
            raise NotFound("Commande introuvable.")
        return Response({"url": construire_lien_whatsapp(commande)})