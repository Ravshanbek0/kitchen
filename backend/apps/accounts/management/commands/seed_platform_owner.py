from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

DEFAULT_USERNAME = "platform_owner"
DEFAULT_PASSWORD = "platform12345"


class Command(BaseCommand):
    help = (
        "Platforma egasi (super-admin) hisobini yaratadi/tiklaydi — yangi restoranlarni "
        "ro'yxatdan o'tkazish panelidan kirish uchun. Demo parolni productionda albatta almashtiring."
    )

    def add_arguments(self, parser):
        parser.add_argument("--username", default=DEFAULT_USERNAME)
        parser.add_argument("--password", default=DEFAULT_PASSWORD)

    def handle(self, *args, **options):
        username = options["username"]
        password = options["password"]
        user, created = User.objects.get_or_create(username=username)
        user.is_superuser = True
        user.is_staff = True
        user.set_password(password)
        user.save()
        action = "yaratildi" if created else "yangilandi"
        self.stdout.write(self.style.SUCCESS(f"Platforma egasi {action}: {username} / {password}"))
