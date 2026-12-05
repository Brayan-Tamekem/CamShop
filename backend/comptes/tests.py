from django.test import TestCase
from rest_framework.test import APIClient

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
