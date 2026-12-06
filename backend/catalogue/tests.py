from django.test import TestCase
from rest_framework.test import APIClient

from comptes.models import ProfilVendeur, Utilisateur

from .models import Categorie, Produit


class CataloguePublicTests(TestCase):
    def test_api_expose_un_nom_de_boutique_sans_donnees_personnelles(self):
        vendeur = Utilisateur.objects.create_user(
            username="vendeur@example.com",
            email="vendeur@example.com",
            password="password-123",
            role=Utilisateur.Role.VENDEUR,
        )
        ProfilVendeur.objects.create(
            utilisateur=vendeur,
            nom_boutique="Atelier",
            numero_whatsapp="237600000001",
            statut=ProfilVendeur.Statut.VALIDE,
        )
        categorie = Categorie.objects.create(nom="Accessoires")
        Produit.objects.create(
            vendeur=vendeur,
            categorie=categorie,
            nom="Sac",
            prix=12000,
            stock=3,
        )

        response = APIClient().get("/api/produits/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]["vendeur_nom_boutique"], "Atelier")
        self.assertEqual(response.data[0]["categorie_nom"], "Accessoires")
        self.assertNotIn("email", response.data[0])
