from django.core.management.base import BaseCommand
from django.contrib.auth.models import Group, User

class Command(BaseCommand):
    help = "Crea el grupo 'barista' y un usuario de prueba con dicho rol"

    def handle(self, *args, **kwargs):
        # Crear el grupo 'barista' si no existe
        group, created = Group.objects.get_or_create(name="barista")
        if created:
            self.stdout.write(self.style.SUCCESS("Grupo 'barista' creado."))
        else:
            self.stdout.write("El grupo 'barista' ya existe.")

        # Crear un usuario de prueba
        username = "barista1"
        password = "Fiores.Barista1"
        if not User.objects.filter(username=username).exists():
            user = User.objects.create_user(username=username, password=password)
            user.groups.add(group)
            user.save()
            self.stdout.write(self.style.SUCCESS(f"Usuario '{username}' creado con éxito."))
        else:
            self.stdout.write(f"El usuario '{username}' ya existe.")