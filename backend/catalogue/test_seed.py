from io import BytesIO, StringIO
from tempfile import TemporaryDirectory
from unittest.mock import MagicMock, patch

from django.core.files.base import ContentFile
from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient
from storages.backends.s3 import S3Storage

from catalogue.management.commands.seed_catalogue import (
    DEMO_PASSWORD,
    _download_product_image,
    _storage_for_seed,
)
from catalogue.models import Categorie, Produit
from comptes.models import ProfilVendeur, Utilisateur


def _jpeg_image():
    output = BytesIO()
    Image.new("RGB", (32, 24), color=(235, 190, 130)).save(output, format="JPEG")
    return output.getvalue()


def _mock_image_response(image_data):
    response = MagicMock()
    response.__enter__.return_value.headers.get_content_type.return_value = (
        "image/jpeg"
    )
    response.__enter__.return_value.read.return_value = image_data
    return response


class SeedCatalogueTests(TestCase):
    def test_seed_s3_storage_does_not_check_object_existence(self):
        default_storage = S3Storage(file_overwrite=False)

        seed_storage = _storage_for_seed(default_storage)

        self.assertIsNot(seed_storage, default_storage)
        self.assertTrue(seed_storage.file_overwrite)
        with patch.object(
            seed_storage,
            "exists",
            side_effect=AssertionError("Le seed ne doit pas faire de HEAD."),
        ):
            self.assertEqual(
                seed_storage.get_available_name("produits/seed-example.png"),
                "produits/seed-example.png",
            )

    def test_download_builds_a_trusted_unsplash_url_and_validates_jpeg(self):
        image_data = _jpeg_image()
        response = patch(
            "catalogue.management.commands.seed_catalogue.urlopen"
        )
        mock_urlopen = response.start()
        self.addCleanup(response.stop)
        mock_response = mock_urlopen.return_value.__enter__.return_value
        mock_response.headers.get_content_type.return_value = "image/jpeg"
        mock_response.read.return_value = image_data

        downloaded = _download_product_image("photo-12345-abcdef")

        self.assertEqual(downloaded, image_data)
        request = mock_urlopen.call_args.args[0]
        self.assertTrue(
            request.full_url.startswith("https://images.unsplash.com/photo-")
        )
        self.assertIn("fm=jpg", request.full_url)

    def test_download_uses_fallback_when_primary_photo_is_unavailable(self):
        image_data = _jpeg_image()
        response = patch(
            "catalogue.management.commands.seed_catalogue.urlopen",
            side_effect=[
                OSError("réseau indisponible"),
                OSError("réseau indisponible"),
                OSError("réseau indisponible"),
                _mock_image_response(image_data),
            ],
        )
        mock_urlopen = response.start()
        self.addCleanup(response.stop)
        with patch("catalogue.management.commands.seed_catalogue.sleep"):
            downloaded = _download_product_image(
                "photo-12345-abcdef",
                "photo-67890-fedcba",
            )

        self.assertEqual(downloaded, image_data)
        self.assertEqual(mock_urlopen.call_count, 4)
        self.assertIn("photo-67890-fedcba", mock_urlopen.call_args.args[0].full_url)

    def test_seed_creates_visible_products_and_is_idempotent(self):
        with TemporaryDirectory() as media_root:
            storage_settings = {
                "default": {
                    "BACKEND": "django.core.files.storage.FileSystemStorage",
                },
                "staticfiles": {
                    "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
                },
            }
            with override_settings(MEDIA_ROOT=media_root, STORAGES=storage_settings):
                with patch(
                    "catalogue.management.commands.seed_catalogue._download_product_image",
                    return_value=_jpeg_image(),
                ) as download:
                    call_command("seed_catalogue", stdout=StringIO())

                self.assertEqual(Categorie.objects.count(), 4)
                self.assertEqual(Produit.objects.count(), 12)
                self.assertEqual(download.call_count, 12)
                self.assertEqual(
                    Utilisateur.objects.filter(role=Utilisateur.Role.VENDEUR).count(),
                    4,
                )
                self.assertEqual(
                    ProfilVendeur.objects.filter(
                        statut=ProfilVendeur.Statut.VALIDE
                    ).count(),
                    4,
                )

                for product in Produit.objects.select_related("vendeur").all():
                    self.assertTrue(product.actif)
                    self.assertGreater(product.prix, 0)
                    self.assertGreater(product.stock, 0)
                    self.assertTrue(product.photo.name.endswith(".jpg"))
                    self.assertTrue(product.photo.storage.exists(product.photo.name))
                    with product.photo.open("rb") as image_file:
                        with Image.open(image_file) as image:
                            self.assertEqual(image.format, "JPEG")
                    self.assertTrue(product.vendeur.check_password(DEMO_PASSWORD))
                    self.assertEqual(product.vendeur.telephone[:6], "237000")
                    self.assertEqual(
                        product.vendeur.profil_vendeur.numero_whatsapp[:6],
                        "237000",
                    )

                login_response = APIClient().post(
                    "/api/auth/connexion/",
                    {
                        "email": "atelier.mboa@example.test",
                        "password": DEMO_PASSWORD,
                    },
                    format="json",
                )
                self.assertEqual(login_response.status_code, 200)
                self.assertEqual(login_response.data["role"], Utilisateur.Role.VENDEUR)

                original_names = set(
                    Produit.objects.values_list("nom", flat=True)
                )
                first_seller = Utilisateur.objects.get(
                    email="atelier.mboa@example.test"
                )
                first_seller.set_password("MotDePasseModifie!2026")
                first_seller.save(update_fields=("password",))
                with patch(
                    "catalogue.management.commands.seed_catalogue._download_product_image"
                ) as download_again:
                    call_command("seed_catalogue", stdout=StringIO())
                    download_again.assert_not_called()
                first_seller.refresh_from_db()
                self.assertTrue(first_seller.check_password("MotDePasseModifie!2026"))

                custom_product = Produit.objects.get(nom="Sac cabas en toile")
                custom_product.photo.save(
                    "photo-personnalisee.jpg",
                    ContentFile(_jpeg_image()),
                    save=True,
                )
                custom_photo_name = custom_product.photo.name
                with patch(
                    "catalogue.management.commands.seed_catalogue._download_product_image"
                ) as download_custom:
                    call_command("seed_catalogue", stdout=StringIO())
                    download_custom.assert_not_called()
                custom_product.refresh_from_db()
                self.assertEqual(custom_product.photo.name, custom_photo_name)

                self.assertEqual(Categorie.objects.count(), 4)
                self.assertEqual(Produit.objects.count(), 12)
                self.assertEqual(
                    set(Produit.objects.values_list("nom", flat=True)),
                    original_names,
                )

                legacy_product = Produit.objects.get(nom="Sac cabas en toile")
                legacy_product.photo.name = "produits/seed-sac-cabas-en-toile.png"
                legacy_product.save(update_fields=("photo",))
                with patch(
                    "catalogue.management.commands.seed_catalogue._download_product_image",
                    return_value=_jpeg_image(),
                ) as legacy_download:
                    call_command("seed_catalogue", stdout=StringIO())
                    legacy_download.assert_called_once()
                legacy_product.refresh_from_db()
                self.assertTrue(legacy_product.photo.name.endswith(".jpg"))

    def test_failed_download_preserves_progress_for_the_next_run(self):
        with TemporaryDirectory() as media_root:
            storage_settings = {
                "default": {
                    "BACKEND": "django.core.files.storage.FileSystemStorage",
                },
                "staticfiles": {
                    "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
                },
            }
            with override_settings(MEDIA_ROOT=media_root, STORAGES=storage_settings):
                download = patch(
                    "catalogue.management.commands.seed_catalogue._download_product_image",
                    side_effect=[_jpeg_image()] * 5 + [
                        CommandError("photo indisponible")
                    ],
                )
                mock_download = download.start()
                self.addCleanup(download.stop)
                with self.assertRaises(CommandError):
                    call_command("seed_catalogue", stdout=StringIO())

                self.assertEqual(Produit.objects.count(), 6)
                products = list(Produit.objects.order_by("id"))
                self.assertTrue(all(product.photo for product in products[:5]))
                self.assertTrue(all(product.actif for product in products[:5]))
                self.assertFalse(products[5].photo)
                self.assertFalse(products[5].actif)

                with patch(
                    "catalogue.management.commands.seed_catalogue._download_product_image",
                    return_value=_jpeg_image(),
                ) as resume_download:
                    call_command("seed_catalogue", stdout=StringIO())

                self.assertEqual(Produit.objects.count(), 12)
                self.assertEqual(resume_download.call_count, 7)
                self.assertTrue(
                    all(
                        product.photo and product.actif
                        for product in Produit.objects.all()
                    )
                )
