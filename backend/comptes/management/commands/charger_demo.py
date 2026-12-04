import io

from datetime import timedelta

from django.db.models import F
from django.utils import timezone

from commandes.models import Commande, LigneCommande
from paiements.models import Paiement
from paiements.services import generer_code_unique

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.db import transaction
from PIL import Image, ImageDraw, ImageFont

from catalogue.models import Categorie, Produit
from comptes.models import ProfilVendeur, Utilisateur

MOT_DE_PASSE = "Demo1234!"

CATEGORIES = [
    "Vêtements", "Téléphones", "Maison & cuisine", "Beauté & soins", "Alimentation",
]

# (email, nom, rôle, téléphone)
COMPTES = [
    ("moderateur@demo.cm", "Modérateur Démo", "MODERATEUR", "237670000010"),
    ("vendeur1@demo.cm", "Mode Douala", "VENDEUR", "237670000001"),
    ("vendeur2@demo.cm", "Tech Akwa", "VENDEUR", "237670000002"),
    ("vendeur3@demo.cm", "Boutique en attente", "VENDEUR", "237670000003"),
    ("client1@demo.cm", "Client Un", "CLIENT", "237670000021"),
    ("client2@demo.cm", "Client Deux", "CLIENT", "237670000022"),
]

# (email vendeur, nom boutique, numéro WhatsApp, statut)
BOUTIQUES = [
    ("vendeur1@demo.cm", "Mode Douala", "237670000001", "VALIDE"),
    ("vendeur2@demo.cm", "Tech Akwa", "237670000002", "VALIDE"),
    ("vendeur3@demo.cm", "Boutique en attente", "237670000003", "EN_ATTENTE"),
]

# (email vendeur, catégorie, nom, description, prix FCFA, stock)
PRODUITS = [
    ("vendeur1@demo.cm", "Vêtements", "Robe en pagne wax", "Robe élégante en tissu wax.", 15000, 12),
    ("vendeur1@demo.cm", "Vêtements", "Chemise africaine homme", "Chemise coupe droite, coton.", 12000, 15),
    ("vendeur1@demo.cm", "Vêtements", "Sandales en cuir", "Sandales artisanales en cuir.", 8000, 20),
    ("vendeur1@demo.cm", "Vêtements", "Sac à main tissé", "Sac tissé à la main.", 9500, 8),
    ("vendeur1@demo.cm", "Beauté & soins", "Beurre de karité 250 g", "Beurre de karité pur.", 3000, 40),
    ("vendeur1@demo.cm", "Beauté & soins", "Huile de coco", "Huile de coco vierge.", 2500, 30),
    ("vendeur1@demo.cm", "Beauté & soins", "Savon noir artisanal", "Savon noir traditionnel.", 1500, 50),
    ("vendeur1@demo.cm", "Alimentation", "Miel de Dschang 500 g", "Miel naturel de l'Ouest.", 4000, 25),
    ("vendeur1@demo.cm", "Alimentation", "Café de l'Ouest 250 g", "Café moulu de qualité.", 3500, 35),
    ("vendeur1@demo.cm", "Maison & cuisine", "Nappe en wax", "Nappe en wax, 6 places.", 6000, 0),
    ("vendeur2@demo.cm", "Téléphones", "Smartphone Android 64 Go", "Écran 6,5 pouces, double SIM.", 85000, 10),
    ("vendeur2@demo.cm", "Téléphones", "Écouteurs Bluetooth", "Autonomie 20 heures.", 9000, 25),
    ("vendeur2@demo.cm", "Téléphones", "Chargeur rapide 25 W", "Câble USB-C inclus.", 5000, 40),
    ("vendeur2@demo.cm", "Téléphones", "Coque de protection", "Coque antichoc.", 2000, 60),
    ("vendeur2@demo.cm", "Téléphones", "Batterie externe 10000 mAh", "Deux ports USB.", 12000, 18),
    ("vendeur2@demo.cm", "Maison & cuisine", "Ventilateur de table", "Trois vitesses.", 14000, 9),
    ("vendeur2@demo.cm", "Maison & cuisine", "Bouilloire électrique", "Capacité 1,7 litre.", 11000, 12),
    ("vendeur2@demo.cm", "Maison & cuisine", "Lampe LED rechargeable", "Idéale pendant les coupures.", 6500, 22),
    ("vendeur2@demo.cm", "Maison & cuisine", "Set de casseroles", "Set de 5 pièces antiadhésives.", 25000, 6),
    ("vendeur2@demo.cm", "Alimentation", "Riz parfumé 5 kg", "Riz long grain parfumé.", 5500, 30),
]

COULEURS = [(231, 111, 81), (42, 157, 143), (233, 196, 106),
            (38, 70, 83), (244, 162, 97), (106, 76, 147)]


def image_produit(nom, index):
    """Fabrique une image de remplacement : aucun téléchargement nécessaire."""
    img = Image.new("RGB", (600, 450), COULEURS[index % len(COULEURS)])
    dessin = ImageDraw.Draw(img)
    dessin.rectangle((20, 20, 580, 430), outline=(255, 255, 255), width=4)
    try:
        police = ImageFont.load_default(size=28)
    except TypeError:
        police = ImageFont.load_default()
    dessin.text((40, 200), nom, fill=(255, 255, 255), font=police)
    tampon = io.BytesIO()
    img.save(tampon, "JPEG", quality=85)
    return ContentFile(tampon.getvalue())

# (client, vendeur, mode, statut, [(produit, quantité)], statut du paiement, ancienneté en jours)
SCENARIOS = [
    ("client1@demo.cm", "vendeur1@demo.cm", "MOMO", "EN_ATTENTE",
     [("Robe en pagne wax", 1), ("Savon noir artisanal", 2)], "BLOQUE", 0),
    ("client2@demo.cm", "vendeur2@demo.cm", "WHATSAPP", "ACCEPTEE",
     [("Écouteurs Bluetooth", 1)], None, 1),
    ("client1@demo.cm", "vendeur2@demo.cm", "OM", "EN_LIVRAISON",
     [("Smartphone Android 64 Go", 1)], "BLOQUE", 2),
    ("client2@demo.cm", "vendeur1@demo.cm", "MOMO", "LIVREE",
     [("Miel de Dschang 500 g", 2)], "LIBERE", 5),
    ("client1@demo.cm", "vendeur1@demo.cm", "OM", "REMBOURSEE",
     [("Chemise africaine homme", 1)], "REMBOURSE", 9),
    ("client2@demo.cm", "vendeur2@demo.cm", "MOMO", "REFUSEE",
     [("Ventilateur de table", 1)], "REMBOURSE", 3),
]


def creer_commandes_demo(utilisateurs):
    # Déjà chargées : on ne crée pas de doublons
    if Commande.objects.filter(client__email__endswith="@demo.cm").exists():
        return 0

    produits = {p.nom: p for p in Produit.objects.filter(vendeur__email__endswith="@demo.cm")}
    maintenant = timezone.now()

    for email_client, email_vendeur, mode, statut, articles, statut_paiement, jours in SCENARIOS:
        client = utilisateurs[email_client]
        lignes = [(produits[nom], qte) for nom, qte in articles]
        total = sum(p.prix * q for p, q in lignes)

        commande = Commande.objects.create(
            client=client, vendeur=utilisateurs[email_vendeur], mode=mode,
            statut=statut, total=total, adresse_livraison="Akwa, Douala",
        )
        for p, q in lignes:
            LigneCommande.objects.create(
                commande=commande, produit=p, quantite=q, prix_unitaire=p.prix
            )
            # Le stock est rendu pour les commandes refusées ou remboursées
            if statut not in ("REMBOURSEE", "REFUSEE"):
                Produit.objects.filter(pk=p.pk).update(stock=F("stock") - q)

        if statut_paiement:
            # Échéance dans le futur pour les paiements bloqués, afin que le
            # remboursement automatique ne les touche pas pendant la démonstration
            echeance = (
                maintenant - timedelta(days=1) if statut == "REMBOURSEE"
                else maintenant + timedelta(days=7)
            )
            Paiement.objects.create(
                commande=commande, operateur=mode, numero=client.telephone,
                montant=total, statut=statut_paiement,
                code_confirmation=generer_code_unique(), echeance=echeance,
            )
        Commande.objects.filter(pk=commande.pk).update(
            date_creation=maintenant - timedelta(days=jours)
        )
    return len(SCENARIOS)

class Command(BaseCommand):
    help = "Charge les données de démonstration (comptes, catégories, produits)."

    @transaction.atomic
    def handle(self, *args, **options):
        # Comptes
        utilisateurs = {}
        if not Utilisateur.objects.filter(email="admin@demo.cm").exists():
            Utilisateur.objects.create_superuser(
                username="admin@demo.cm", email="admin@demo.cm",
                password=MOT_DE_PASSE, first_name="Administrateur Démo",
                telephone="237670000000",
            )
        for email, nom, role, tel in COMPTES:
            user = Utilisateur.objects.filter(email=email).first()
            if user is None:
                user = Utilisateur.objects.create_user(
                    username=email, email=email, password=MOT_DE_PASSE,
                    first_name=nom, telephone=tel, role=role,
                )
            utilisateurs[email] = user

        # Profils vendeurs
        for email, boutique, whatsapp, statut in BOUTIQUES:
            ProfilVendeur.objects.get_or_create(
                utilisateur=utilisateurs[email],
                defaults={
                    "nom_boutique": boutique,
                    "numero_whatsapp": whatsapp,
                    "description": f"Boutique de démonstration : {boutique}.",
                    "statut": statut,
                },
            )

        # Catégories
        categories = {nom: Categorie.objects.get_or_create(nom=nom)[0] for nom in CATEGORIES}

        # Produits et photos
        for i, (email, cat, nom, desc, prix, stock) in enumerate(PRODUITS):
            produit, _ = Produit.objects.get_or_create(
                vendeur=utilisateurs[email], nom=nom,
                defaults={
                    "categorie": categories[cat], "description": desc,
                    "prix": prix, "stock": stock,
                },
            )
            photo_absente = (
                not produit.photo
                or not produit.photo.storage.exists(produit.photo.name)
            )
            if photo_absente:
                produit.photo.save(f"demo_{produit.pk}.jpg", image_produit(nom, i), save=True)

        creer_commandes_demo(utilisateurs)
        nb = creer_commandes_demo(utilisateurs)
        self.stdout.write(f"{nb} commandes de démonstration créées (tous les statuts).")
        self.stdout.write(self.style.SUCCESS("Données de démonstration chargées."))
        self.stdout.write(f"Mot de passe de tous les comptes : {MOT_DE_PASSE}")