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


class EstConnecteAvecRole(BasePermission):
    roles = ()

    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in self.roles


class EstClientOuVendeur(EstConnecteAvecRole):
    roles = ("CLIENT", "VENDEUR")


class EstClientVendeurOuAdmin(EstConnecteAvecRole):
    roles = ("CLIENT", "VENDEUR", "ADMIN")


class EstVendeurOuAdmin(EstConnecteAvecRole):
    roles = ("VENDEUR", "ADMIN")