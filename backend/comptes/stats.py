from django.db.models import Count, Sum
from rest_framework.response import Response
from rest_framework.views import APIView

from commandes.models import Commande
from paiements.models import Paiement
from paiements.services import verifier_echeances
from .models import ProfilVendeur, Utilisateur
from .permissions import EstAdmin


class StatistiquesView(APIView):
    permission_classes = [EstAdmin]

    def get(self, request):
        verifier_echeances()

        par_statut = {s: 0 for s, _ in Commande.Statut.choices}
        for ligne in Commande.objects.values("statut").annotate(n=Count("id")):
            par_statut[ligne["statut"]] = ligne["n"]

        montants = {s: 0 for s, _ in Paiement.Statut.choices}
        for ligne in Paiement.objects.values("statut").annotate(total=Sum("montant")):
            montants[ligne["statut"]] = ligne["total"] or 0

        users = Utilisateur.objects
        profils = ProfilVendeur.objects
        return Response({
            "utilisateurs": {
                "total": users.count(),
                "clients": users.filter(role="CLIENT").count(),
                "vendeurs": users.filter(role="VENDEUR").count(),
                "moderateurs": users.filter(role="MODERATEUR").count(),
            },
            "vendeurs": {
                "valides": profils.filter(statut="VALIDE").count(),
                "en_attente": profils.filter(statut="EN_ATTENTE").count(),
                "refuses": profils.filter(statut="REFUSE").count(),
            },
            "commandes": {"total": sum(par_statut.values()), "par_statut": par_statut},
            "ventes_simulees": {
                "liberees": montants["LIBERE"],
                "bloquees": montants["BLOQUE"],
                "remboursees": montants["REMBOURSE"],
            },
        })
        
class VerifierDelaisView(APIView):
    permission_classes = [EstAdmin]

    def post(self, request):
        n = verifier_echeances()
        return Response({"rembourses": n, "detail": f"{n} commande(s) remboursée(s)."})        