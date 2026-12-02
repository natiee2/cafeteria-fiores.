import re

from django.db import transaction
from rest_framework import serializers

from .models import Categoria, DetallePedido, Pedido, Producto, Usuario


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


class DetallePedidoSerializer(serializers.ModelSerializer):
    producto_nombre = serializers.CharField(source="producto.nombre", read_only=True)

    class Meta:
        model = DetallePedido
        fields = ["producto", "producto_nombre", "cantidad", "precio_unitario"]
        # El precio NO lo envía el cliente: se toma del producto al confirmar
        read_only_fields = ["precio_unitario"]
        extra_kwargs = {
            "cantidad": {
                "min_value": 1,
                "error_messages": {"min_value": "La cantidad debe ser al menos 1."},
            },
        }


class PedidoSerializer(serializers.ModelSerializer):
    cliente = serializers.CharField(source="cliente.username", read_only=True)
    detalles = DetallePedidoSerializer(many=True)

    class Meta:
        model = Pedido
        fields = [
            "id",
            "cliente",
            "creado",
            "hora_retiro",
            "observacion",
            "estado",
            "total",
            "detalles",
        ]
        read_only_fields = ["estado", "total", "creado"]

    def validate_detalles(self, detalles):
        if not detalles:
            raise serializers.ValidationError("El pedido debe incluir al menos un producto.")
        ids = [d["producto"].id for d in detalles]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("Un producto no puede repetirse en el pedido.")
        return detalles

    @transaction.atomic  # todo o nada: si algo falla, se deshace todo
    def create(self, validated_data):
        detalles_data = validated_data.pop("detalles")
        pedido = Pedido.objects.create(
            cliente=self.context["request"].user, **validated_data
        )

        total = 0
        for item in detalles_data:
            # Se vuelve a leer el producto para usar el precio y el stock vigentes
            producto = Producto.objects.select_for_update().get(pk=item["producto"].pk)
            cantidad = item["cantidad"]

            if not producto.disponible:
                raise serializers.ValidationError(
                    {"detalles": f"El producto {producto.nombre} no está disponible."}
                )
            if producto.stock < cantidad:
                raise serializers.ValidationError(
                    {
                        "detalles": f"Stock insuficiente de {producto.nombre} "
                        f"(quedan {producto.stock})."
                    }
                )

            producto.stock -= cantidad
            producto.save(update_fields=["stock"])
            DetallePedido.objects.create(
                pedido=pedido,
                producto=producto,
                cantidad=cantidad,
                precio_unitario=producto.precio,
            )
            total += producto.precio * cantidad

        pedido.total = total
        pedido.save(update_fields=["total"])
        return pedido