from rest_framework.permissions import BasePermission


class EstClient(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return u.is_authenticated and u.role == "CLIENT"


class EstVendeurValide(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        if not (u.is_authenticated and u.role == "VENDEUR"):
            return False
        profil = getattr(u, "profil_vendeur", None)
        return profil is not None and profil.statut == "VALIDE"


class EstModerateur(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return u.is_authenticated and u.role == "MODERATEUR"


class EstAdmin(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return u.is_authenticated and u.role == "ADMIN"
    
class EstVendeur(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return u.is_authenticated and u.role == "VENDEUR"