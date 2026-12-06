from datetime import timedelta
from unittest.mock import patch

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from catalogue.models import Categorie, Produit
from comptes.models import ProfilVendeur, Utilisateur
from paiements.models import Paiement
from paiements.services import expirer_paiements_echus
from .models import Commande


class CommandeWorkflowTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.client_user = Utilisateur.objects.create_user(
            username="client@example.com",
            email="client@example.com",
            password="password-123",
            first_name="Client",
            role=Utilisateur.Role.CLIENT,
        )
        cls.vendeur = cls.creer_vendeur(
            "vendeur@example.com",
            "Vendeur",
            "237600000001",
        )
        cls.autre_vendeur = cls.creer_vendeur(
            "autre@example.com",
            "Autre vendeur",
            "237600000002",
        )
        cls.admin = Utilisateur.objects.create_user(
            username="admin@example.com",
            email="admin@example.com",
            password="password-123",
            first_name="Admin",
            role=Utilisateur.Role.ADMIN,
        )
        cls.categorie = Categorie.objects.create(nom="Accessoires")
        cls.produit = Produit.objects.create(
            vendeur=cls.vendeur,
            categorie=cls.categorie,
            nom="Sac",
            prix=12000,
            stock=5,
        )
        cls.produit_autre_vendeur = Produit.objects.create(
            vendeur=cls.autre_vendeur,
            categorie=cls.categorie,
            nom="Pochette",
            prix=4000,
            stock=3,
        )

    @staticmethod
    def creer_vendeur(email, nom, telephone):
        vendeur = Utilisateur.objects.create_user(
            username=email,
            email=email,
            password="password-123",
            first_name=nom,
            role=Utilisateur.Role.VENDEUR,
        )
        ProfilVendeur.objects.create(
            utilisateur=vendeur,
            nom_boutique=nom,
            numero_whatsapp=telephone,
            statut=ProfilVendeur.Statut.VALIDE,
        )
        return vendeur

    def setUp(self):
        self.api = APIClient()
        self.api.force_authenticate(user=self.client_user)

    def payload(self, mode="WHATSAPP", lignes=None):
        donnees = {
            "mode": mode,
            "adresse_livraison": "Douala, Bonapriso",
            "lignes": lignes or [{"produit_id": self.produit.pk, "quantite": 2}],
        }
        if mode in (Commande.Mode.MOMO, Commande.Mode.OM):
            donnees["paiement"] = {
                "operateur": (
                    "MTN_MOMO"
                    if mode == Commande.Mode.MOMO
                    else "ORANGE_MONEY"
                ),
                "numero": "+237 600 000000",
            }
        return donnees

    def test_creation_separe_les_vendeurs_sans_diminuer_le_stock(self):
        response = self.api.post(
            "/api/commandes/",
            self.payload(
                lignes=[
                    {"produit_id": self.produit.pk, "quantite": 2},
                    {"produit_id": self.produit_autre_vendeur.pk, "quantite": 1},
                ]
            ),
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.data), 2)
        self.assertEqual(
            {commande["vendeur_id"] for commande in response.data},
            {self.vendeur.pk, self.autre_vendeur.pk},
        )
        self.produit.refresh_from_db()
        self.produit_autre_vendeur.refresh_from_db()
        self.assertEqual(self.produit.stock, 5)
        self.assertEqual(self.produit_autre_vendeur.stock, 3)
        self.assertNotIn("code_confirmation", response.data[0])
        self.assertEqual(response.data[0]["vendeur_nom_boutique"], "Vendeur")
        self.assertIsNone(response.data[0]["client_nom"])
        self.assertEqual(response.data[0]["lignes"][0]["produit_nom"], "Sac")

    def test_vendeur_et_admin_voient_nom_client_mais_pas_telephone(self):
        creation = self.api.post(
            "/api/commandes/",
            self.payload(),
            format="json",
        )
        commande_id = creation.data[0]["id"]

        vendeur_api = APIClient()
        vendeur_api.force_authenticate(user=self.vendeur)
        vendeur_response = vendeur_api.get(f"/api/commandes/{commande_id}/")

        admin_api = APIClient()
        admin_api.force_authenticate(user=self.admin)
        admin_response = admin_api.get(f"/api/commandes/{commande_id}/")

        self.assertEqual(vendeur_response.data["client_nom"], "Client")
        self.assertEqual(admin_response.data["client_nom"], "Client")
        self.assertNotIn("client_telephone", vendeur_response.data)
        self.assertNotIn("client_telephone", admin_response.data)

    def test_acceptation_reverifie_et_deduit_le_stock(self):
        premiere = self.api.post(
            "/api/commandes/",
            self.payload(lignes=[{"produit_id": self.produit.pk, "quantite": 4}]),
            format="json",
        )
        seconde = self.api.post(
            "/api/commandes/",
            self.payload(lignes=[{"produit_id": self.produit.pk, "quantite": 4}]),
            format="json",
        )
        vendeur_api = APIClient()
        vendeur_api.force_authenticate(user=self.vendeur)

        acceptee = vendeur_api.patch(
            f"/api/commandes/{premiere.data[0]['id']}/statut/",
            {"statut": "ACCEPTEE"},
            format="json",
        )
        refusee_par_stock = vendeur_api.patch(
            f"/api/commandes/{seconde.data[0]['id']}/statut/",
            {"statut": "ACCEPTEE"},
            format="json",
        )

        self.produit.refresh_from_db()
        self.assertEqual(acceptee.status_code, 200)
        self.assertEqual(refusee_par_stock.status_code, 400)
        self.assertEqual(self.produit.stock, 1)

    def test_stock_insuffisant_ne_cree_pas_de_commande(self):
        response = self.api.post(
            "/api/commandes/",
            self.payload(
                lignes=[{"produit_id": self.produit.pk, "quantite": 6}]
            ),
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.produit.stock, 5)
        self.assertEqual(self.client_user.commandes_passees.count(), 0)

    def test_paiement_mobile_est_mappe_et_libere_apres_code(self):
        response = self.api.post(
            "/api/commandes/",
            self.payload(Commande.Mode.MOMO),
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        commande_id = response.data[0]["id"]
        paiement = Paiement.objects.get(commande_id=commande_id)
        self.assertEqual(paiement.operateur, Paiement.Operateur.MOMO)
        self.assertEqual(paiement.numero, "237600000000")
        self.assertEqual(response.data[0]["statut"], "EN_ATTENTE")
        self.assertNotIn(
            "code_confirmation",
            self.api.get(f"/api/commandes/{commande_id}/paiement/").data,
        )

        vendeur_api = APIClient()
        vendeur_api.force_authenticate(user=self.vendeur)
        commande_response = vendeur_api.get(f"/api/commandes/{commande_id}/")
        self.assertEqual(
            commande_response.data["code_confirmation"],
            paiement.code_confirmation,
        )
        self.assertEqual(
            vendeur_api.get(
                f"/api/commandes/{commande_id}/paiement/"
            ).data["code_confirmation"],
            paiement.code_confirmation,
        )
        paiement_response = vendeur_api.get("/api/paiements/")
        self.assertEqual(paiement_response.data[0]["operateur"], "MTN_MOMO")

        vendeur_api.patch(
            f"/api/commandes/{commande_id}/statut/",
            {"statut": "ACCEPTEE"},
            format="json",
        )
        vendeur_api.patch(
            f"/api/commandes/{commande_id}/statut/",
            {"statut": "EN_LIVRAISON"},
            format="json",
        )
        response = self.api.post(
            f"/api/commandes/{commande_id}/confirmer-code/",
            {"code_confirmation": paiement.code_confirmation},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["statut"], "LIVREE")
        paiement.refresh_from_db()
        self.assertEqual(paiement.statut, Paiement.Statut.LIBERE)

    def test_refus_vendeur_rembourse_sans_modifier_stock_non_accepte(self):
        response = self.api.post(
            "/api/commandes/",
            self.payload(Commande.Mode.MOMO),
            format="json",
        )
        commande_id = response.data[0]["id"]
        paiement = Paiement.objects.get(commande_id=commande_id)

        vendeur_api = APIClient()
        vendeur_api.force_authenticate(user=self.vendeur)
        response = vendeur_api.patch(
            f"/api/commandes/{commande_id}/statut/",
            {"statut": "REFUSEE"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["statut"], "REFUSEE")
        self.produit.refresh_from_db()
        paiement.refresh_from_db()
        self.assertEqual(self.produit.stock, 5)
        self.assertEqual(paiement.statut, Paiement.Statut.REMBOURSE)

    def test_echeance_rembourse_et_restitue_le_stock(self):
        response = self.api.post(
            "/api/commandes/",
            self.payload(Commande.Mode.OM),
            format="json",
        )
        commande_id = response.data[0]["id"]
        paiement = Paiement.objects.get(commande_id=commande_id)
        vendeur_api = APIClient()
        vendeur_api.force_authenticate(user=self.vendeur)
        vendeur_api.patch(
            f"/api/commandes/{commande_id}/statut/",
            {"statut": "ACCEPTEE"},
            format="json",
        )
        paiement.echeance = timezone.now() - timedelta(minutes=1)
        paiement.save(update_fields=("echeance",))

        self.assertEqual(expirer_paiements_echus(), 1)
        commande = paiement.commande
        commande.refresh_from_db()
        paiement.refresh_from_db()
        self.produit.refresh_from_db()
        self.assertEqual(commande.statut, "REMBOURSEE")
        self.assertEqual(paiement.statut, Paiement.Statut.REMBOURSE)
        self.assertEqual(self.produit.stock, 5)

    def test_commande_whatsapp_peut_etre_recue_et_genere_un_lien(self):
        response = self.api.post(
            "/api/commandes/",
            self.payload(),
            format="json",
        )
        commande_id = response.data[0]["id"]
        link_response = self.api.get(
            f"/api/commandes/{commande_id}/lien-whatsapp/"
        )
        self.assertEqual(link_response.status_code, 200)
        self.assertIn("wa.me/237600000001", link_response.data["url"])
        self.assertIn("text=", link_response.data["url"])

        vendeur_api = APIClient()
        vendeur_api.force_authenticate(user=self.vendeur)
        vendeur_api.patch(
            f"/api/commandes/{commande_id}/statut/",
            {"statut": "ACCEPTEE"},
            format="json",
        )
        vendeur_api.patch(
            f"/api/commandes/{commande_id}/statut/",
            {"statut": "EN_LIVRAISON"},
            format="json",
        )
        response = self.api.post(
            f"/api/commandes/{commande_id}/confirmer-reception/"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["statut"], "LIVREE")

    def test_listes_catalogue_sont_des_tableaux_et_patch_admin_est_limite(self):
        public_api = APIClient()
        categories = public_api.get("/api/categories/")
        produits = public_api.get("/api/produits/")
        self.assertEqual(categories.status_code, 200)
        self.assertEqual(produits.status_code, 200)
        self.assertIsInstance(categories.data, list)
        self.assertIsInstance(produits.data, list)

        admin_api = APIClient()
        admin_api.force_authenticate(user=self.admin)
        invalid_patch = admin_api.patch(
            f"/api/admin/produits/{self.produit.pk}/",
            {"nom": "Nom non autorisé"},
            format="json",
        )
        valid_patch = admin_api.patch(
            f"/api/admin/produits/{self.produit.pk}/",
            {"actif": False},
            format="json",
        )
        self.assertEqual(invalid_patch.status_code, 400)
        self.assertEqual(valid_patch.status_code, 200)
        self.assertFalse(valid_patch.data["actif"])

    def test_vendeur_cree_ses_produits_et_categorie_utilisee_est_protegee(self):
        vendeur_api = APIClient()
        vendeur_api.force_authenticate(user=self.vendeur)
        response = vendeur_api.post(
            "/api/vendeurs/produits/",
            {
                "categorie_id": self.categorie.pk,
                "nom": "Porte-monnaie",
                "description": "Fait main",
                "prix": 5000,
                "stock": 2,
                "actif": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["vendeur_id"], self.vendeur.pk)
        self.assertIsInstance(vendeur_api.get("/api/vendeurs/produits/").data, list)

        admin_api = APIClient()
        admin_api.force_authenticate(user=self.admin)
        response = admin_api.delete(f"/api/categories/{self.categorie.pk}/")
        self.assertEqual(response.status_code, 409)

    @patch.dict("os.environ", {"VERCEL_CRON_SECRET": "cron-test-secret"})
    def test_cron_exige_le_secret(self):
        public_api = APIClient()
        unauthorized = public_api.get("/api/cron/expire-paiements/")
        authorized = public_api.get(
            "/api/cron/expire-paiements/",
            HTTP_AUTHORIZATION="Bearer cron-test-secret",
        )

        self.assertEqual(unauthorized.status_code, 401)
        self.assertEqual(authorized.status_code, 200, authorized.data)
