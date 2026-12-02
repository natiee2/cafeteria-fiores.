from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction

from cafeteria.models import Categoria, Producto

# categoría: [(nombre, precio, stock, disponible)]
CATALOGO = {
    "Bebidas calientes": [
        ("Café espresso", 1200, 30, True),
        ("Café americano", 1500, 30, True),
        ("Capuccino", 2200, 25, True),
        ("Latte", 2300, 25, True),
        ("Té verde", 1000, 0, True),  # sin stock
    ],
    "Bebidas frías": [
        ("Jugo de naranja", 1800, 15, True),
        ("Limonada", 1600, 15, True),
        ("Café helado", 2500, 10, True),
        ("Agua mineral", 900, 40, True),
        ("Batido de frutilla", 2400, 8, False),  # no disponible
    ],
    "Sándwiches": [
        ("Ave palta", 3200, 12, True),
        ("Jamón queso", 2500, 12, True),
        ("Barros Luco", 3800, 10, True),
        ("Vegetariano", 3000, 0, True),  # sin stock
        ("Churrasco italiano", 4200, 6, True),
    ],
    "Pastelería": [
        ("Medialuna", 900, 20, True),
        ("Queque", 1100, 18, True),
        ("Kuchen de manzana", 2000, 9, True),
        ("Brownie", 1500, 14, True),
        ("Torta tres leches", 2800, 5, False),  # no disponible
    ],
}

# Usuarios solo de prueba (se publican en el README): (usuario, clave, es_encargado)
USUARIOS = [
    ("encargado", "Fiores.Encargado1", True),
    ("cliente1", "Fiores.Cliente1", False),
    ("cliente2", "Fiores.Cliente2", False),
]


class Command(BaseCommand):
    help = "Carga categorías, productos y usuarios de prueba"

    @transaction.atomic
    def handle(self, *args, **options):
        numero = 1
        for nombre_categoria, productos in CATALOGO.items():
            categoria, _ = Categoria.objects.get_or_create(nombre=nombre_categoria)
            for nombre, precio, stock, disponible in productos:
                Producto.objects.update_or_create(
                    codigo=f"CAF-{numero:03d}",
                    defaults={
                        "nombre": nombre,
                        "precio": precio,
                        "stock": stock,
                        "disponible": disponible,
                        "categoria": categoria,
                    },
                )
                numero += 1

        for username, clave, es_encargado in USUARIOS:
            usuario, _ = User.objects.get_or_create(username=username)
            usuario.is_staff = es_encargado  # el encargado es is_staff
            usuario.set_password(clave)  # guarda la clave cifrada (hash)
            usuario.save()

        self.stdout.write(self.style.SUCCESS("Datos de prueba cargados"))