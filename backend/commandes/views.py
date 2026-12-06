from urllib.parse import urlencode

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.models import ProfilVendeur, Utilisateur
from comptes.permissions import EstClient, EstClientVendeurOuAdmin, EstVendeurValide
from paiements.models import Paiement
from paiements.services import (
    expirer_paiement,
    rembourser_apres_refus,
    restaurer_stock_commande,
)
from .models import Commande
from .serializers import (
    CommandeSerializer,
    CreationCommandeSerializer,
    StatutCommandeSerializer,
)
from .services import creer_commandes, deduire_stock_commande


def _commandes_queryset():
    return (
        Commande.objects.select_related(
            "client", "vendeur", "vendeur__profil_vendeur", "paiement"
        )
        .prefetch_related("lignes__produit")
        .order_by("-date_creation", "-id")
    )


class CommandeListCreateView(generics.ListCreateAPIView):
    serializer_class = CommandeSerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated(), EstClient()]
        return [permissions.IsAuthenticated(), EstClientVendeurOuAdmin()]

    def get_queryset(self):
        queryset = _commandes_queryset()
        user = self.request.user
        if user.role == Utilisateur.Role.CLIENT:
            return queryset.filter(client=user)
        if user.role == Utilisateur.Role.VENDEUR:
            return queryset.filter(vendeur=user)
        return queryset

    def create(self, request, *args, **kwargs):
        entree = CreationCommandeSerializer(data=request.data)
        entree.is_valid(raise_exception=True)
        commandes = creer_commandes(request.user, entree.validated_data)
        return Response(
            self.get_serializer(commandes, many=True).data,
            status=status.HTTP_201_CREATED,
        )


class CommandeDetailView(generics.RetrieveAPIView):
    serializer_class = CommandeSerializer
    permission_classes = [permissions.IsAuthenticated, EstClientVendeurOuAdmin]

    def get_queryset(self):
        queryset = _commandes_queryset()
        user = self.request.user
        if user.role == Utilisateur.Role.CLIENT:
            return queryset.filter(client=user)
        if user.role == Utilisateur.Role.VENDEUR:
            return queryset.filter(vendeur=user)
        return queryset


class CommandeStatutView(APIView):
    permission_classes = [permissions.IsAuthenticated, EstVendeurValide]

    @transaction.atomic
    def patch(self, request, pk):
        serializer = StatutCommandeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        commande = get_object_or_404(
            _commandes_queryset().select_for_update(of=("self",)),
            pk=pk,
            vendeur=request.user,
        )
        paiement = getattr(commande, "paiement", None)
        if (
            paiement
            and paiement.statut == Paiement.Statut.BLOQUE
            and paiement.echeance <= timezone.now()
        ):
            expirer_paiement(paiement.pk)
            return Response(
                {"detail": "L'échéance du paiement est dépassée."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        statut = serializer.validated_data["statut"]
        transitions = {
            Commande.Statut.EN_ATTENTE: (
                Commande.Statut.ACCEPTEE,
                Commande.Statut.REFUSEE,
            ),
            Commande.Statut.ACCEPTEE: (Commande.Statut.EN_LIVRAISON,),
        }
        if statut not in transitions.get(commande.statut, ()):
            raise ValidationError(
                {"statut": "Cette transition de commande n'est pas autorisée."}
            )

        if statut == Commande.Statut.ACCEPTEE:
            deduire_stock_commande(commande)
        commande.statut = statut
        commande.save(update_fields=("statut",))
        if statut == Commande.Statut.REFUSEE:
            rembourser_apres_refus(commande)

        commande.refresh_from_db()
        return Response(CommandeSerializer(commande, context={"request": request}).data)


class ConfirmationReceptionWhatsAppView(APIView):
    permission_classes = [permissions.IsAuthenticated, EstClient]

    @transaction.atomic
    def post(self, request, pk):
        commande = get_object_or_404(
            _commandes_queryset().select_for_update(of=("self",)),
            pk=pk,
            client=request.user,
        )
        if (
            commande.mode != Commande.Mode.WHATSAPP
            or commande.statut != Commande.Statut.EN_LIVRAISON
        ):
            raise ValidationError(
                {"detail": "Cette commande ne peut pas être confirmée comme reçue."}
            )
        commande.statut = Commande.Statut.LIVREE
        commande.save(update_fields=("statut",))
        return Response(CommandeSerializer(commande, context={"request": request}).data)


class ConfirmationCodePaiementView(APIView):
    permission_classes = [permissions.IsAuthenticated, EstClient]

    @transaction.atomic
    def post(self, request, pk):
        commande = get_object_or_404(
            _commandes_queryset().select_for_update(of=("self",)),
            pk=pk,
            client=request.user,
        )
        if (
            commande.mode not in (Commande.Mode.MOMO, Commande.Mode.OM)
            or commande.statut != Commande.Statut.EN_LIVRAISON
        ):
            raise ValidationError(
                {"detail": "Cette commande ne peut pas être confirmée par code."}
            )
        code = request.data.get("code_confirmation")
        if not isinstance(code, str) or len(code) != 6 or not code.isdigit():
            raise ValidationError(
                {"code_confirmation": "Le code doit contenir six chiffres."}
            )
        paiement = get_object_or_404(
            Paiement.objects.select_for_update(),
            commande=commande,
        )
        if paiement.code_confirmation != code:
            raise ValidationError({"detail": "Code incorrect."})
        if paiement.echeance <= timezone.now():
            if paiement.statut == Paiement.Statut.BLOQUE:
                restaurer_stock_commande(commande)
                commande.statut = Commande.Statut.REMBOURSEE
                commande.save(update_fields=("statut",))
                paiement.statut = Paiement.Statut.REMBOURSE
                paiement.save(update_fields=("statut",))
            return Response(
                {"detail": "L'échéance du paiement est dépassée."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if paiement.statut != Paiement.Statut.BLOQUE:
            raise ValidationError(
                {"detail": "Ce paiement n'est plus en attente de confirmation."}
            )

        paiement.statut = Paiement.Statut.LIBERE
        paiement.save(update_fields=("statut",))
        commande.statut = Commande.Statut.LIVREE
        commande.save(update_fields=("statut",))
        return Response(CommandeSerializer(commande, context={"request": request}).data)


class LienWhatsAppCommandeView(APIView):
    permission_classes = [permissions.IsAuthenticated, EstClient]

    def get(self, request, pk):
        commande = get_object_or_404(
            _commandes_queryset(),
            pk=pk,
            client=request.user,
        )
        if commande.mode != Commande.Mode.WHATSAPP:
            raise ValidationError(
                {"detail": "Cette commande n'utilise pas le mode WhatsApp."}
            )
        profil = ProfilVendeur.objects.filter(
            utilisateur=commande.vendeur,
            statut=ProfilVendeur.Statut.VALIDE,
        ).first()
        if not profil or not profil.numero_whatsapp:
            raise ValidationError(
                {"detail": "Le numéro WhatsApp du vendeur est indisponible."}
            )
        lignes = list(commande.lignes.select_related("produit"))
        detail = "\n".join(
            f"- {ligne.produit.nom} x {ligne.quantite} : "
            f"{ligne.quantite * ligne.prix_unitaire} FCFA"
            for ligne in lignes
        )
        message = (
            f"Bonjour, je confirme la commande #{commande.pk}.\n{detail}\n"
            f"Total : {commande.total} FCFA\n"
            f"Adresse de livraison : {commande.adresse_livraison}"
        )
        return Response(
            {
                "url": "https://wa.me/"
                + profil.numero_whatsapp
                + "?"
                + urlencode({"text": message})
            }
        )
