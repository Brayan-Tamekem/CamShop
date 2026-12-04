import re
from django.db import transaction

from rest_framework import serializers

from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import Utilisateur, ProfilVendeur


class InscriptionClientSerializer(serializers.ModelSerializer):
    nom = serializers.CharField(source="first_name")
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = Utilisateur
        fields = ("nom", "email", "telephone", "password")

    def create(self, validated_data):
        email = validated_data["email"]
        return Utilisateur.objects.create_user(
            username=email,
            email=email,
            password=validated_data["password"],
            first_name=validated_data["first_name"],
            telephone=validated_data.get("telephone", ""),
            role=Utilisateur.Role.CLIENT,
        )


class UtilisateurSerializer(serializers.ModelSerializer):
    nom = serializers.CharField(source="first_name")

    class Meta:
        model = Utilisateur
        fields = ("id", "nom", "email", "telephone", "adresse", "role")
        read_only_fields = ("id", "email", "role")


class ConnexionSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        data["role"] = self.user.role
        data["nom"] = self.user.first_name
        return data


def valider_whatsapp(valeur):
    if not re.fullmatch(r"237\d{9}", valeur):
        raise serializers.ValidationError("Format attendu : 237XXXXXXXXX (12 chiffres).")
    return valeur


def verifier_email_libre(valeur):
    if Utilisateur.objects.filter(email__iexact=valeur).exists():
        raise serializers.ValidationError("Cet e-mail est déjà utilisé.")
    return valeur


class DemandeVendeurSerializer(serializers.Serializer):
    nom = serializers.CharField(max_length=150)
    email = serializers.EmailField(validators=[verifier_email_libre])
    telephone = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True, min_length=8)
    nom_boutique = serializers.CharField(max_length=120)
    numero_whatsapp = serializers.CharField(validators=[valider_whatsapp])
    description = serializers.CharField(required=False, allow_blank=True)

    @transaction.atomic
    def create(self, data):
        user = Utilisateur.objects.create_user(
            username=data["email"], email=data["email"], password=data["password"],
            first_name=data["nom"], telephone=data["telephone"],
            role=Utilisateur.Role.VENDEUR,
        )
        ProfilVendeur.objects.create(
            utilisateur=user,
            nom_boutique=data["nom_boutique"],
            numero_whatsapp=data["numero_whatsapp"],
            description=data.get("description", ""),
        )
        return user


class ProfilVendeurSerializer(serializers.ModelSerializer):
    nom = serializers.CharField(source="utilisateur.first_name", read_only=True)
    email = serializers.EmailField(source="utilisateur.email", read_only=True)
    telephone = serializers.CharField(source="utilisateur.telephone", read_only=True)

    class Meta:
        model = ProfilVendeur
        fields = ("id", "nom", "email", "telephone", "nom_boutique",
                  "numero_whatsapp", "description", "statut", "motif_refus")
        read_only_fields = ("statut", "motif_refus")


class MotifRefusSerializer(serializers.Serializer):
    motif = serializers.CharField(error_messages={
        "required": "Le motif est obligatoire pour refuser.",
        "blank": "Le motif est obligatoire pour refuser.",
    })


class UtilisateurAdminSerializer(serializers.ModelSerializer):
    nom = serializers.CharField(source="first_name", read_only=True)
    actif = serializers.BooleanField(source="is_active", read_only=True)
    boutique = serializers.SerializerMethodField()
    statut_vendeur = serializers.SerializerMethodField()

    class Meta:
        model = Utilisateur
        fields = ("id", "nom", "email", "telephone", "role", "actif",
                  "boutique", "statut_vendeur", "date_joined")

    def get_boutique(self, obj):
        p = getattr(obj, "profil_vendeur", None)
        return p.nom_boutique if p else None

    def get_statut_vendeur(self, obj):
        p = getattr(obj, "profil_vendeur", None)
        return p.statut if p else None


class CreerModerateurSerializer(serializers.Serializer):
    nom = serializers.CharField(max_length=150)
    email = serializers.EmailField(validators=[verifier_email_libre])
    telephone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=8)

    def create(self, data):
        return Utilisateur.objects.create_user(
            username=data["email"], email=data["email"], password=data["password"],
            first_name=data["nom"], telephone=data.get("telephone", ""),
            role=Utilisateur.Role.MODERATEUR,
        )    