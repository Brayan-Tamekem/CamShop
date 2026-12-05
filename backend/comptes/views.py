from rest_framework import generics, permissions
from rest_framework_simplejwt.views import TokenObtainPairView
from .serializers import (
    InscriptionClientSerializer, UtilisateurSerializer, ConnexionSerializer,
)


class InscriptionView(generics.CreateAPIView):
    serializer_class = InscriptionClientSerializer
    permission_classes = [permissions.AllowAny]


class ConnexionView(TokenObtainPairView):
    serializer_class = ConnexionSerializer


class MonCompteView(generics.RetrieveUpdateAPIView):
    serializer_class = UtilisateurSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user
