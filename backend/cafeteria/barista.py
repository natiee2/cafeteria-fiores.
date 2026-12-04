from django.contrib.auth import get_user_model
from django.contrib.auth import Group 
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Crea el grupo barista y un usuario de prueba con este rol"

    def handle(self, *args, **options):
        User = get_user_model()
        grupo, _ = Group.objecs.get_or_create(name="barista")
        usuario, _ = User.objects.get_or_create(username="barista")
        usuario.is_staff = False
        usuario.set_password("Fiores.Barista")
        usuario.save
        usuario.groups.add(grupo)
        self.stdout.write(self.style.SUCCESS("Usuario barista1 listo"))
        