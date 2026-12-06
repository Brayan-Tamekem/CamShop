from django.core.management.base import BaseCommand

from paiements.services import expirer_paiements_echus


class Command(BaseCommand):
    help = "Rembourse les paiements mobiles échus et restitue le stock associé."

    def handle(self, *args, **options):
        nombre = expirer_paiements_echus()
        self.stdout.write(
            self.style.SUCCESS(f"{nombre} paiement(s) expiré(s) et traité(s).")
        )
