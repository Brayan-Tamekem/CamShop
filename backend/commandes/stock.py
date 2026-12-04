from django.db.models import F

from catalogue.models import Produit


def retablir_stock(commande):
    """Remet en stock les quantités d'une commande refusée ou remboursée."""
    for ligne in commande.lignes.all():
        Produit.objects.filter(pk=ligne.produit_id).update(stock=F("stock") + ligne.quantite)