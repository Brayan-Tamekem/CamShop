from django.test import TestCase
from rest_framework.test import APIClient

from catalogue.models import Categorie, Produit
from commandes.models import Commande
from .models import ProfilVendeur, Utilisateur


class CompteEtModerationTests(TestCase):
    def setUp(self):
        self.client_user = Utilisateur.objects.create_user(
            username="client@example.com",
            email="client@example.com",
            password="password-123",
            first_name="Client",
            role=Utilisateur.Role.CLIENT,
        )
        self.moderateur = Utilisateur.objects.create_user(
            username="moderateur@example.com",
            email="moderateur@example.com",
            password="password-123",
            role=Utilisateur.Role.MODERATEUR,
        )
        self.admin = Utilisateur.objects.create_user(
            username="admin@example.com",
            email="admin@example.com",
            password="password-123",
            role=Utilisateur.Role.ADMIN,
        )

    def test_demande_vendeur_est_liee_au_client_et_retournee_sans_pagination(self):
        api = APIClient()
        api.force_authenticate(user=self.client_user)
        response = api.post(
            "/api/vendeurs/demande/",
            {
                "nom_boutique": "Chez Amina",
                "numero_whatsapp": "237600000000",
                "description": "Accessoires",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["utilisateur_id"], self.client_user.pk)
        self.assertEqual(response.data["statut"], "EN_ATTENTE")
        self.assertEqual(api.get("/api/vendeurs/demande/").status_code, 200)

    def test_validation_moderateur_attribue_le_role_vendeur(self):
        profil = ProfilVendeur.objects.create(
            utilisateur=self.client_user,
            nom_boutique="Chez Amina",
            numero_whatsapp="237600000000",
        )
        api = APIClient()
        api.force_authenticate(user=self.moderateur)

        response = api.post(
            f"/api/moderation/demandes-vendeurs/{profil.pk}/valider/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["statut"], "VALIDE")
        self.client_user.refresh_from_db()
        self.assertEqual(self.client_user.role, Utilisateur.Role.VENDEUR)

    def test_refresh_retourne_le_role_vendeur_apres_validation(self):
        login = APIClient()
        login_response = login.post(
            "/api/auth/connexion/",
            {"email": "client@example.com", "password": "password-123"},
            format="json",
        )
        self.assertEqual(login_response.status_code, 200)

        self.client_user.role = Utilisateur.Role.VENDEUR
        self.client_user.save(update_fields=("role",))

        refresh_response = login.post(
            "/api/auth/refresh/",
            {"refresh": login_response.data["refresh"]},
            format="json",
        )
        self.assertEqual(refresh_response.status_code, 200)
        self.assertEqual(refresh_response.data["role"], Utilisateur.Role.VENDEUR)

    def test_patch_admin_ne_modifie_que_le_champ_actif(self):
        api = APIClient()
        api.force_authenticate(user=self.admin)

        invalid_response = api.patch(
            f"/api/admin/utilisateurs/{self.client_user.pk}/",
            {"nom": "Autre nom"},
            format="json",
        )
        valid_response = api.patch(
            f"/api/admin/utilisateurs/{self.client_user.pk}/",
            {"actif": False},
            format="json",
        )

        self.assertEqual(invalid_response.status_code, 400)
        self.assertEqual(valid_response.status_code, 200)
        self.assertFalse(valid_response.data["actif"])

    def test_admin_peut_creer_un_moderateur_sans_exposer_le_mot_de_passe(self):
        api = APIClient()
        api.force_authenticate(user=self.admin)

        response = api.post(
            "/api/admin/moderateurs/",
            {
                "nom": "Nadia",
                "email": "nadia@example.com",
                "telephone": "237600000003",
                "password": "password-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["role"], Utilisateur.Role.MODERATEUR)
        self.assertNotIn("password", response.data)
        self.assertIsInstance(api.get("/api/admin/moderateurs/").data, list)

    def test_statistiques_admin_exposent_des_indicateurs_explicites(self):
        categorie = Categorie.objects.create(nom="Accessoires")
        Produit.objects.create(
            vendeur=Utilisateur.objects.create_user(
                username="vendeur-stats@example.com",
                email="vendeur-stats@example.com",
                password="password-123",
                role=Utilisateur.Role.VENDEUR,
            ),
            categorie=categorie,
            nom="Sac",
            prix=10000,
            stock=2,
            actif=True,
        )
        api = APIClient()
        api.force_authenticate(user=self.admin)

        response = api.get("/api/admin/statistiques/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            set(response.data),
            {
                "utilisateurs",
                "nouveaux_utilisateurs_30j",
                "produits",
                "produits_actifs",
                "commandes",
                "commandes_30j",
                "commandes_en_attente",
            },
        )
        self.assertEqual(response.data["produits"], 1)
        self.assertEqual(response.data["produits_actifs"], 1)


class InscriptionConnexionTests(TestCase):
    def setUp(self):
        self.api = APIClient()

    def inscrire(self, **overrides):
        data = {
            "nom": "Amina",
            "email": "amina@example.com",
            "telephone": "237600000000",
            "password": "motdepasse-123",
        }
        data.update(overrides)
        return self.api.post("/api/auth/inscription/", data, format="json")

    def test_inscription_normalise_email_et_cree_un_client(self):
        response = self.inscrire(email="Amina@Example.COM")

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["email"], "amina@example.com")
        utilisateur = Utilisateur.objects.get(email="amina@example.com")
        self.assertEqual(utilisateur.username, "amina@example.com")
        self.assertEqual(utilisateur.role, Utilisateur.Role.CLIENT)
        self.assertTrue(utilisateur.check_password("motdepasse-123"))

    def test_inscription_refuse_un_email_deja_utilise_sans_tenir_compte_de_la_casse(self):
        self.inscrire()

        response = self.inscrire(email="AMINA@EXAMPLE.COM")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.data["email"][0],
            "Cette adresse e-mail est déjà associée à un compte.",
        )

    def test_inscription_refuse_un_telephone_absent_ou_invalide(self):
        registration_without_phone = {
            "nom": "Amina",
            "email": "sans-telephone@example.com",
            "password": "motdepasse-123",
        }
        missing_phone_field_response = self.api.post(
            "/api/auth/inscription/",
            registration_without_phone,
            format="json",
        )
        missing_phone_response = self.inscrire(telephone="")
        invalid_phone_response = self.inscrire(
            email="autre@example.com",
            telephone="2371234",
        )

        self.assertEqual(missing_phone_field_response.status_code, 400)
        self.assertEqual(
            missing_phone_field_response.data["telephone"][0],
            "Le téléphone est obligatoire.",
        )
        self.assertEqual(missing_phone_response.status_code, 400)
        self.assertEqual(
            missing_phone_response.data["telephone"][0],
            "Le téléphone est obligatoire.",
        )
        self.assertEqual(invalid_phone_response.status_code, 400)
        self.assertEqual(
            invalid_phone_response.data["telephone"][0],
            "Le téléphone doit être au format 237XXXXXXXXX (12 chiffres).",
        )

    def test_inscription_refuse_une_adresse_email_invalide(self):
        response = self.inscrire(email="adresse-invalide")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.data["email"][0],
            "Saisissez une adresse e-mail valide.",
        )

    def test_connexion_accepte_une_casse_d_email_differente(self):
        self.inscrire()

        response = self.api.post(
            "/api/auth/connexion/",
            {"email": "AMINA@EXAMPLE.COM", "password": "motdepasse-123"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["role"], Utilisateur.Role.CLIENT)
        self.assertEqual(response.data["nom"], "Amina")
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    def test_connexion_retourne_une_erreur_francaise_generique(self):
        self.inscrire()
        wrong_password = self.api.post(
            "/api/auth/connexion/",
            {"email": "amina@example.com", "password": "incorrect"},
            format="json",
        )
        unknown_email = self.api.post(
            "/api/auth/connexion/",
            {"email": "inconnu@example.com", "password": "incorrect"},
            format="json",
        )

        expected_message = "Adresse e-mail ou mot de passe incorrect."
        self.assertEqual(wrong_password.status_code, 401)
        self.assertEqual(unknown_email.status_code, 401)
        self.assertEqual(wrong_password.data["detail"], expected_message)
        self.assertEqual(unknown_email.data["detail"], expected_message)
