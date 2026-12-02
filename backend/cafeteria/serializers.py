import re

from rest_framework import serializers

from .models import Categoria, Producto, Usuario


class UsuarioSerializer(serializers.ModelSerializer):
    class Meta:
        model = Usuario
        fields = ["id", "username", "rol"]


class CategoriaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categoria
        fields = ["id", "nombre"]


class ProductoSerializer(serializers.ModelSerializer):
    categoria_nombre = serializers.CharField(source="categoria.nombre", read_only=True)

    class Meta:
        model = Producto
        fields = [
            "id",
            "codigo",
            "nombre",
            "precio",
            "stock",
            "disponible",
            "categoria",
            "categoria_nombre",
        ]
        extra_kwargs = {
            "stock": {"error_messages": {"min_value": "El stock no puede ser negativo."}},
        }

    def validate_codigo(self, valor):
        if not re.fullmatch(r"CAF-\d{3}", valor):
            raise serializers.ValidationError(
                "El código debe tener el formato CAF-000 (por ejemplo, CAF-021)."
            )
        return valor

    def validate_precio(self, valor):
        if not 100 <= valor <= 20000:
            raise serializers.ValidationError("El precio debe estar entre $100 y $20.000.")
        return valor