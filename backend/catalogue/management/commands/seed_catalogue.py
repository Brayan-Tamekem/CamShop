import re
from io import BytesIO
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from botocore.exceptions import ClientError
from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db.models import Q
from django.utils.text import slugify
from PIL import Image, UnidentifiedImageError
from storages.backends.s3 import S3Storage

from comptes.models import ProfilVendeur
from catalogue.models import Categorie, Produit


DEMO_PASSWORD = "CamShopDemo2026!"

VENDORS = (
    {
        "email": "atelier.mboa@example.test",
        "nom": "Atelier Mboa",
        "telephone": "237000000001",
        "boutique": "Mboa Style",
        "description": "Mode et accessoires inspirés du savoir-faire local.",
        "whatsapp": "237000000001",
    },
    {
        "email": "maison.naya@example.test",
        "nom": "Maison Naya",
        "telephone": "237000000002",
        "boutique": "Maison Naya",
        "description": "Objets utiles et décoration pour une maison chaleureuse.",
        "whatsapp": "237000000002",
    },
    {
        "email": "tech.bassa@example.test",
        "nom": "Tech Bassa",
        "telephone": "237000000003",
        "boutique": "Tech Bassa",
        "description": "Accessoires électroniques pratiques pour le quotidien.",
        "whatsapp": "237000000003",
    },
    {
        "email": "racines.artisanat@example.test",
        "nom": "Racines & Artisanat",
        "telephone": "237000000004",
        "boutique": "Racines & Artisanat",
        "description": "Petites séries artisanales et créations originales.",
        "whatsapp": "237000000004",
    },
)

CATEGORIES = (
    "Mode et accessoires",
    "Maison et décoration",
    "Électronique",
    "Artisanat et beauté",
)

PRODUCTS = (
    {
        "vendeur": "atelier.mboa@example.test",
        "categorie": "Mode et accessoires",
        "nom": "Sac cabas en toile",
        "description": "Cabas robuste en toile épaisse, cousu en petite série.",
        "prix": 12500,
        "stock": 14,
        "image_id": "photo-1584917865442-de89df76afd3",
    },
    {
        "vendeur": "atelier.mboa@example.test",
        "categorie": "Mode et accessoires",
        "nom": "T-shirt coton soleil",
        "description": "T-shirt confortable en coton, coupe unisexe.",
        "prix": 8500,
        "stock": 22,
        "image_id": "photo-1521572163474-6864f9cf17ab",
    },
    {
        "vendeur": "atelier.mboa@example.test",
        "categorie": "Mode et accessoires",
        "nom": "Sandales cuir naturel",
        "description": "Sandales légères à semelle souple et brides en cuir.",
        "prix": 18000,
        "stock": 9,
        "image_id": "photo-1543163521-1bf539c55dd2",
    },
    {
        "vendeur": "maison.naya@example.test",
        "categorie": "Maison et décoration",
        "nom": "Lampe de chevet bambou",
        "description": "Lampe d'ambiance avec abat-jour tressé et pied en bois.",
        "prix": 24500,
        "stock": 7,
        "image_id": "photo-1507473885765-e6ed057f782c",
    },
    {
        "vendeur": "maison.naya@example.test",
        "categorie": "Maison et décoration",
        "nom": "Coussin imprimé graphique",
        "description": "Housse de coussin décorative aux motifs géométriques.",
        "prix": 9500,
        "stock": 16,
        "image_id": "photo-1584100936595-c0654b55a2e2",
    },
    {
        "vendeur": "maison.naya@example.test",
        "categorie": "Maison et décoration",
        "nom": "Panier tressé naturel",
        "description": "Panier polyvalent tressé à la main avec poignées.",
        "prix": 15000,
        "stock": 11,
        "image_id": "photo-1593085260707-5377ba37f765",
        "fallback_image_id": "photo-1584100936595-c0654b55a2e2",
    },
    {
        "vendeur": "tech.bassa@example.test",
        "categorie": "Électronique",
        "nom": "Casque audio sans fil",
        "description": "Casque Bluetooth pliable avec coussinets confortables.",
        "prix": 32000,
        "stock": 8,
        "image_id": "photo-1505740420928-5e560c06d30e",
    },
    {
        "vendeur": "tech.bassa@example.test",
        "categorie": "Électronique",
        "nom": "Batterie externe 20000 mAh",
        "description": "Batterie externe compacte avec indicateur de charge.",
        "prix": 22000,
        "stock": 12,
        "image_id": "photo-1609091839311-d5365f9ff1c5",
    },
    {
        "vendeur": "tech.bassa@example.test",
        "categorie": "Électronique",
        "nom": "Lampe rechargeable",
        "description": "Lampe LED rechargeable, pratique en déplacement.",
        "prix": 14500,
        "stock": 18,
        "image_id": "photo-1513506003901-1e6a229e2d15",
    },
    {
        "vendeur": "racines.artisanat@example.test",
        "categorie": "Artisanat et beauté",
        "nom": "Collier perles colorées",
        "description": "Collier fait main avec perles aux couleurs chaleureuses.",
        "prix": 7500,
        "stock": 20,
        "image_id": "photo-1515562141207-7a88fb7ce338",
    },
    {
        "vendeur": "racines.artisanat@example.test",
        "categorie": "Artisanat et beauté",
        "nom": "Savon artisanal au karité",
        "description": "Savon doux fabriqué en petite série au beurre de karité.",
        "prix": 2500,
        "stock": 30,
        "image_id": "photo-1600857544200-b2f666a9a2ec",
    },
    {
        "vendeur": "racines.artisanat@example.test",
        "categorie": "Artisanat et beauté",
        "nom": "Tasse en céramique",
        "description": "Tasse en céramique façonnée et émaillée à la main.",
        "prix": 6500,
        "stock": 13,
        "image_id": "photo-1514228742587-6b1558fcca3d",
    },
)


def _download_product_image(image_id, fallback_image_id=None):
    image_ids = (image_id, fallback_image_id)
    failures = []

    for candidate_id in image_ids:
        if candidate_id is None:
            continue
        if not re.fullmatch(r"photo-\d+-[a-f0-9]+", candidate_id):
            raise CommandError("Identifiant de photo Unsplash invalide dans le seed.")

        url = (
            f"https://images.unsplash.com/{candidate_id}"
            "?auto=format&fit=crop&w=1200&h=900&q=82&fm=jpg"
        )
        request = Request(url, headers={"User-Agent": "CamShop catalogue seed"})
        image_data = None
        for attempt in range(3):
            try:
                with urlopen(request, timeout=30) as response:
                    if response.headers.get_content_type() != "image/jpeg":
                        raise CommandError(
                            f"Unsplash n'a pas renvoyé une image JPEG pour {candidate_id}."
                        )
                    image_data = response.read(5 * 1024 * 1024 + 1)
                break
            except HTTPError as exc:
                failures.append(f"{candidate_id}: HTTP {exc.code}")
                if 400 <= exc.code < 500:
                    break
                if attempt < 2:
                    sleep(attempt + 1)
            except (OSError, URLError, TimeoutError) as exc:
                failures.append(f"{candidate_id}: {exc}")
                if attempt < 2:
                    sleep(attempt + 1)
        else:
            continue

        if image_data is None:
            continue
        if len(image_data) > 5 * 1024 * 1024:
            failures.append(f"{candidate_id}: image supérieure à 5 Mo")
            continue

        try:
            with Image.open(BytesIO(image_data)) as image:
                if image.format != "JPEG":
                    failures.append(f"{candidate_id}: format non JPEG")
                    continue
                image.verify()
        except (UnidentifiedImageError, OSError):
            failures.append(f"{candidate_id}: image illisible")
            continue

        return image_data

    details = "; ".join(failures)
    raise CommandError(
        "Impossible de récupérer une photo Unsplash après plusieurs essais. "
        "Vérifie la connexion Internet puis relance le seed. "
        f"Détails : {details}"
    )


def _storage_for_seed(storage):
    if isinstance(storage, S3Storage):
        return S3Storage(file_overwrite=True)
    return storage


class Command(BaseCommand):
    help = "Ajoute un catalogue de démonstration avec des photos libres Unsplash."

    def handle(self, *args, **options):
        User = get_user_model()
        sellers = {}

        for data in VENDORS:
            email = data["email"]
            matches = list(
                User.objects.filter(
                    Q(email__iexact=email) | Q(username__iexact=email)
                )[:2]
            )
            if len(matches) > 1:
                raise CommandError(
                    f"Plusieurs comptes correspondent au vendeur de démonstration {email}."
                )
            if matches:
                seller = matches[0]
                if seller.role != User.Role.VENDEUR or seller.is_superuser:
                    raise CommandError(
                        f"Le compte {email} existe déjà et n'est pas un vendeur de démonstration."
                    )
            else:
                seller = User.objects.create_user(
                    username=email,
                    email=email,
                    first_name=data["nom"],
                    telephone=data["telephone"],
                    role=User.Role.VENDEUR,
                )

            if not seller.has_usable_password():
                seller.set_password(DEMO_PASSWORD)
                seller.save(update_fields=("password",))
            if seller.telephone != data["telephone"]:
                seller.telephone = data["telephone"]
                seller.save(update_fields=("telephone",))

            profile, _ = ProfilVendeur.objects.get_or_create(
                utilisateur=seller,
                defaults={
                    "nom_boutique": data["boutique"],
                    "numero_whatsapp": data["whatsapp"],
                    "description": data["description"],
                    "statut": ProfilVendeur.Statut.VALIDE,
                },
            )
            if profile.numero_whatsapp != data["whatsapp"]:
                profile.numero_whatsapp = data["whatsapp"]
                profile.save(update_fields=("numero_whatsapp",))
            if profile.statut != ProfilVendeur.Statut.VALIDE:
                profile.statut = ProfilVendeur.Statut.VALIDE
                profile.save(update_fields=("statut",))
            sellers[email] = seller

        categories = {
            name: Categorie.objects.get_or_create(nom=name)[0]
            for name in CATEGORIES
        }

        created_products = 0
        created_images = 0
        for data in PRODUCTS:
            product, created = Produit.objects.get_or_create(
                vendeur=sellers[data["vendeur"]],
                nom=data["nom"],
                defaults={
                    "categorie": categories[data["categorie"]],
                    "description": data["description"],
                    "prix": data["prix"],
                    "stock": data["stock"],
                    "actif": False,
                },
            )
            created_products += int(created)
            product_slug = slugify(data["nom"])
            filename = f"seed-{product_slug}.jpg"
            legacy_filename = f"seed-{product_slug}.png"
            current_photo_name = product.photo.name or ""
            previous_filename = current_photo_name.rsplit("/", 1)[-1]
            if not current_photo_name or previous_filename == legacy_filename:
                image_data = _download_product_image(
                    data["image_id"],
                    data.get("fallback_image_id"),
                )
                storage = _storage_for_seed(product.photo.storage)
                filename = product.photo.field.generate_filename(product, filename)
                try:
                    saved_name = storage.save(
                        filename,
                        ContentFile(image_data, name=filename),
                    )
                except ClientError as exc:
                    if exc.response.get("Error", {}).get("Code") in (
                        "AccessDenied",
                        "403",
                    ):
                        raise CommandError(
                            "R2 a refusé l'envoi d'une photo. Vérifie que le jeton "
                            "autorise l'écriture d'objets dans le bucket configuré."
                        ) from exc
                    raise
                product.photo.name = saved_name
                product.actif = True
                product.save(update_fields=("photo", "actif"))
                created_images += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Catalogue de démonstration prêt : "
                f"{len(sellers)} vendeurs, {len(categories)} catégories, "
                f"{len(PRODUCTS)} produits; "
                f"{created_products} nouveau(x) produit(s), "
                f"{created_images} nouvelle(s) image(s)."
            )
        )
