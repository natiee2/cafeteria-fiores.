import re
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import Categoria, DetallePedido, Pedido, Producto


class UsuarioSerializer(serializers.ModelSerializer):
    rol = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "rol"]

    def get_rol(self, obj):
        if obj.is_staff:
            return "encargado"
        if obj.groups.filter(name="barista").exists():
            return "cliente"
        


class CategoriaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categoria
        fields = ["id", "nombre", "descripcion", "activa"]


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
        fields = ["producto", "producto_nombre", "cantidad", "precio_unitario", "subtotal"]
        # El precio y el subtotal NO los envía el cliente: se calculan al confirmar
        read_only_fields = ["precio_unitario", "subtotal"]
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
            "fecha",
            "hora_retiro",
            "observacion",
            "estado",
            "total",
            "detalles",
        ]
        read_only_fields = ["estado", "total", "fecha"]

    def validate_hora_retiro(self, hora):
        # Regla 1: entre la apertura y el cierre (08:00 a 18:00 por defecto)
        if not settings.HORA_APERTURA <= hora <= settings.HORA_CIERRE:
            raise serializers.ValidationError(
                f"La hora de retiro debe estar entre las {settings.HORA_APERTURA:%H:%M} "
                f"y las {settings.HORA_CIERRE:%H:%M}."
            )
        # Regla 2: al menos 20 minutos después de la hora actual
        ahora = timezone.localtime()
        minimo = ahora + timedelta(minutes=settings.MINUTOS_ANTICIPACION)
        retiro = ahora.replace(
            hour=hora.hour, minute=hora.minute, second=hora.second, microsecond=0
        )
        if retiro < minimo:
            raise serializers.ValidationError(
                f"La hora de retiro debe ser al menos {settings.MINUTOS_ANTICIPACION} "
                "minutos después de la hora actual."
            )
        return hora

    def validate_detalles(self, detalles):
        if not detalles:
            raise serializers.ValidationError("El pedido debe incluir al menos un producto.")
        ids = [d["producto"].id for d in detalles]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("Un producto no puede repetirse en el pedido.")
        # Regla 3: máximo 10 unidades en total
        unidades = sum(d["cantidad"] for d in detalles)
        if unidades > settings.MAX_UNIDADES_PEDIDO:
            raise serializers.ValidationError(
                f"Un pedido no puede tener más de {settings.MAX_UNIDADES_PEDIDO} "
                f"unidades en total (enviaste {unidades})."
            )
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

            if not producto.disponible or not producto.categoria.activa:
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
            subtotal = producto.precio * cantidad
            DetallePedido.objects.create(
                pedido=pedido,
                producto=producto,
                cantidad=cantidad,
                precio_unitario=producto.precio,
                subtotal=subtotal,
            )
            total += subtotal

        pedido.total = total
        pedido.save(update_fields=["total"])
        return pedido