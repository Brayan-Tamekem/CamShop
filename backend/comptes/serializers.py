from django.core.validators import EmailValidator
from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenRefreshSerializer,
)
from .models import ProfilVendeur, Utilisateur


class InscriptionClientSerializer(serializers.ModelSerializer):
    nom = serializers.CharField(source="first_name")
    email = serializers.EmailField(
        validators=[EmailValidator(message="Saisissez une adresse e-mail valide.")],
        error_messages={
            "blank": "L'adresse e-mail est obligatoire.",
            "required": "L'adresse e-mail est obligatoire.",
        },
    )
    telephone = serializers.RegexField(
        regex=r"^237\d{9}$",
        required=True,
        error_messages={
            "blank": "Le téléphone est obligatoire.",
            "invalid": "Le téléphone doit être au format 237XXXXXXXXX (12 chiffres).",
            "required": "Le téléphone est obligatoire.",
        },
    )
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = Utilisateur
        fields = ("nom", "email", "telephone", "password")

    def validate_email(self, value):
        email = value.strip().lower()
        if Utilisateur.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                "Cette adresse e-mail est déjà associée à un compte."
            )
        return email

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


class ProfilVendeurSerializer(serializers.ModelSerializer):
    utilisateur_id = serializers.IntegerField(read_only=True)
    numero_cni = serializers.CharField(required=True, allow_blank=False)
    cni_image = serializers.ImageField(required=True, write_only=True)
    selfie_image = serializers.ImageField(required=True, write_only=True)
    cni_url = serializers.SerializerMethodField()
    selfie_url = serializers.SerializerMethodField()

    class Meta:
        model = ProfilVendeur
        fields = (
            "id",
            "utilisateur_id",
            "nom_boutique",
            "numero_whatsapp",
            "description",
            "numero_cni",
            "cni_image",
            "selfie_image",
            "cni_url",
            "selfie_url",
            "statut",
            "motif_refus",
        )
        read_only_fields = ("id", "utilisateur_id", "statut", "motif_refus")

    def validate_numero_cni(self, value):
        value = value.strip().upper()
        if not 5 <= len(value) <= 30:
            raise serializers.ValidationError("Saisissez un numéro de CNI valide.")
        return value

    def validate_cni_image(self, value):
        return self._validate_image(value)

    def validate_selfie_image(self, value):
        return self._validate_image(value)

    @staticmethod
    def _validate_image(value):
        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("L'image ne doit pas dépasser 5 Mo.")
        if getattr(getattr(value, "image", None), "format", None) not in ("JPEG", "PNG", "WEBP"):
            raise serializers.ValidationError("Utilisez une image JPEG, PNG ou WebP.")
        return value

    def get_cni_url(self, obj):
        return f"/api/moderation/demandes-vendeurs/{obj.pk}/documents/cni/"

    def get_selfie_url(self, obj):
        return f"/api/moderation/demandes-vendeurs/{obj.pk}/documents/selfie/"

    def validate(self, attrs):
        request = self.context.get("request")
        if request and hasattr(request.user, "profil_vendeur"):
            raise serializers.ValidationError(
                {"detail": "Une demande vendeur existe déjà pour ce compte."}
            )
        return attrs

    def create(self, validated_data):
        try:
            with transaction.atomic():
                return ProfilVendeur.objects.create(
                    utilisateur=self.context["request"].user,
                    **validated_data,
                )
        except IntegrityError as exc:
            raise serializers.ValidationError(
                {"detail": "Une demande vendeur existe déjà pour ce compte."}
            ) from exc


class ProfilVendeurRefusSerializer(serializers.Serializer):
    motif_refus = serializers.CharField(
        allow_blank=False,
        trim_whitespace=True,
        error_messages={"blank": "Le motif du refus est obligatoire."},
    )


class AdminUtilisateurSerializer(serializers.ModelSerializer):
    nom = serializers.CharField(source="first_name")
    actif = serializers.BooleanField(source="is_active", required=True)

    class Meta:
        model = Utilisateur
        fields = (
            "id",
            "nom",
            "email",
            "telephone",
            "adresse",
            "role",
            "actif",
        )
        read_only_fields = ("id", "email", "role")

    def to_internal_value(self, data):
        if set(data.keys()) != {"actif"}:
            raise serializers.ValidationError(
                {"detail": "Seul le champ actif peut être modifié ici."}
            )
        return super().to_internal_value(data)


class CreationModerateurSerializer(serializers.ModelSerializer):
    nom = serializers.CharField(source="first_name")
    password = serializers.CharField(write_only=True, min_length=8)
    actif = serializers.BooleanField(source="is_active", read_only=True)

    class Meta:
        model = Utilisateur
        fields = ("id", "nom", "email", "telephone", "role", "actif", "password")
        read_only_fields = ("id", "role", "actif")

    def create(self, validated_data):
        return Utilisateur.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["first_name"],
            telephone=validated_data.get("telephone", ""),
            role=Utilisateur.Role.MODERATEUR,
        )


class ModerateurSerializer(serializers.ModelSerializer):
    nom = serializers.CharField(source="first_name")
    actif = serializers.BooleanField(source="is_active", required=True)

    class Meta:
        model = Utilisateur
        fields = ("id", "nom", "email", "telephone", "role", "actif")
        read_only_fields = ("id", "email", "role")

    def to_internal_value(self, data):
        if set(data.keys()) != {"actif"}:
            raise serializers.ValidationError(
                {"detail": "Seul le champ actif peut être modifié ici."}
            )
        return super().to_internal_value(data)


class ConnexionSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        email = attrs[self.username_field].strip()
        matching_users = list(
            Utilisateur.objects.filter(email__iexact=email)[:2]
        )
        if len(matching_users) != 1:
            raise AuthenticationFailed(
                "Adresse e-mail ou mot de passe incorrect."
            )
        attrs[self.username_field] = matching_users[0].email
        try:
            data = super().validate(attrs)
        except AuthenticationFailed as exc:
            raise AuthenticationFailed(
                "Adresse e-mail ou mot de passe incorrect."
            ) from exc
        data["role"] = self.user.role
        data["nom"] = self.user.first_name
        return data


class RefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        refresh = self.token_class(attrs["refresh"])
        user = Utilisateur.objects.filter(pk=refresh["user_id"]).first()
        if user:
            data["role"] = user.role
            data["nom"] = user.first_name
        return data
