from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import Utilisateur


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