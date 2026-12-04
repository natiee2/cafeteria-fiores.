from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Categoria, Pedido, Producto
from .permissions import EsEncargadoOSoloLectura, EsPersonal, es_personal
from .serializers import (
    CategoriaSerializer,
    PedidoSerializer,
    ProductoSerializer,
    UsuarioSerializer,
)

# Orden en que avanza un pedido (no se puede retroceder ni saltarse estados)
FLUJO_ESTADOS = [
    Pedido.Estado.PENDIENTE,
    Pedido.Estado.EN_PREPARACION,
    Pedido.Estado.LISTO,
    Pedido.Estado.ENTREGADO,
]


class MeView(APIView):
    # La protección viene de DEFAULT_PERMISSION_CLASSES (IsAuthenticated)
    def get(self, request):
        return Response(UsuarioSerializer(request.user).data)


class CategoriaViewSet(viewsets.ModelViewSet):
    queryset = Categoria.objects.all()
    serializer_class = CategoriaSerializer
    permission_classes = [EsEncargadoOSoloLectura]

    def destroy(self, request, *args, **kwargs):
        categoria = self.get_object()
        if categoria.productos.exists():
            return Response(
                {"detail": "No se puede eliminar la categoría porque tiene productos asociados."},
                status=status.HTTP_409_CONFLICT,
            )
        self.perform_destroy(categoria)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductoViewSet(viewsets.ModelViewSet):
    serializer_class = ProductoSerializer
    permission_classes = [EsEncargadoOSoloLectura]

    def get_queryset(self):
        queryset = Producto.objects.select_related("categoria")
        params = self.request.query_params

        # ?search=latte  -> busca en el nombre o en el código
        buscar = params.get("search")
        if buscar:
            queryset = queryset.filter(
                Q(nombre__icontains=buscar) | Q(codigo__icontains=buscar)
            )

        # ?categoria=3  -> id de la categoría
        categoria = params.get("categoria")
        if categoria:
            if not categoria.isdigit():
                raise ValidationError({"categoria": "Debe ser el número (id) de una categoría."})
            queryset = queryset.filter(categoria_id=int(categoria))

        # ?disponible=true | false
        disponible = params.get("disponible")
        if disponible is not None:
            valores = {"true": True, "1": True, "false": False, "0": False}
            if disponible.lower() not in valores:
                raise ValidationError({"disponible": "Use true o false."})
            queryset = queryset.filter(disponible=valores[disponible.lower()])

        return queryset

    def destroy(self, request, *args, **kwargs):
        producto = self.get_object()
        if producto.detallepedido_set.exists():
            return Response(
                {"detail": "No se puede eliminar el producto porque figura en uno o más pedidos."},
                status=status.HTTP_409_CONFLICT,
            )
        self.perform_destroy(producto)
        return Response(status=status.HTTP_204_NO_CONTENT)


class PedidoViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = PedidoSerializer

    def get_queryset(self):
        pedidos = Pedido.objects.select_related("cliente").prefetch_related(
            "detalles__producto"
        )
        usuario = self.request.user

        if not es_personal(usuario):  # Cambiado de usuario.is_staff a es_personal(usuario)
            # Un cliente solo "ve" sus pedidos: si pide uno ajeno, no existe para él (404)
            pedidos = pedidos.filter(cliente=usuario)
        elif self.action == "list":
            # El encargado ve los pedidos de hoy, ordenados por hora de retiro
            pedidos = pedidos.filter(fecha__date=timezone.localdate()).order_by(
                "hora_retiro", "id"
            )

        # ?estado=pendiente | en_preparacion | listo | entregado | cancelado
        if self.action == "list":
            estado = self.request.query_params.get("estado")
            if estado:
                if estado not in Pedido.Estado.values:
                    raise ValidationError(
                        {"estado": "Estado no válido. Use: " + ", ".join(Pedido.Estado.values) + "."}
                    )
                pedidos = pedidos.filter(estado=estado)

        return pedidos

    @action(
        detail=True,
        methods=["patch"],
        url_path="estado",
        permission_classes=[EsPersonal],  # Cambiado de IsAdminUser a EsPersonal
    )
    @transaction.atomic
    def cambiar_estado(self, request, pk=None):
        pedido = Pedido.objects.select_for_update().get(pk=self.get_object().pk)
        nuevo = request.data.get("estado")

        if nuevo not in Pedido.Estado.values:
            raise ValidationError(
                {"estado": "Estado no válido. Use: " + ", ".join(Pedido.Estado.values) + "."}
            )

        # Un pedido cancelado o entregado ya no cambia de estado
        if pedido.estado not in FLUJO_ESTADOS or pedido.estado == FLUJO_ESTADOS[-1]:
            return Response(
                {
                    "detail": f"El pedido está {pedido.get_estado_display()} "
                    "y ya no puede cambiar de estado."
                },
                status=status.HTTP_409_CONFLICT,
            )

        # Solo se acepta el estado que sigue: sin retroceder ni saltarse estados
        siguiente = FLUJO_ESTADOS[FLUJO_ESTADOS.index(pedido.estado) + 1]
        if nuevo != siguiente:
            raise ValidationError(
                {
                    "estado": f"El pedido está {pedido.get_estado_display()} y el siguiente "
                    f"estado es {Pedido.Estado(siguiente).label}. "
                    "No se puede retroceder ni saltarse estados."
                }
            )

        pedido.estado = nuevo
        pedido.save(update_fields=["estado"])
        return Response(self.get_serializer(pedido).data)

    @action(
        detail=True,
        methods=["patch"],
        url_path="estado",
        permission_classes=[IsAdminUser],  # solo el encargado (is_staff); el cliente recibe 403
    )
    @transaction.atomic
    def cambiar_estado(self, request, pk=None):
        pedido = Pedido.objects.select_for_update().get(pk=self.get_object().pk)
        nuevo = request.data.get("estado")

        if nuevo not in Pedido.Estado.values:
            raise ValidationError(
                {"estado": "Estado no válido. Use: " + ", ".join(Pedido.Estado.values) + "."}
            )

        # Un pedido cancelado o entregado ya no cambia de estado
        if pedido.estado not in FLUJO_ESTADOS or pedido.estado == FLUJO_ESTADOS[-1]:
            return Response(
                {
                    "detail": f"El pedido está {pedido.get_estado_display()} "
                    "y ya no puede cambiar de estado."
                },
                status=status.HTTP_409_CONFLICT,
            )

        # Solo se acepta el estado que sigue: sin retroceder ni saltarse estados
        siguiente = FLUJO_ESTADOS[FLUJO_ESTADOS.index(pedido.estado) + 1]
        if nuevo != siguiente:
            raise ValidationError(
                {
                    "estado": f"El pedido está {pedido.get_estado_display()} y el siguiente "
                    f"estado es {Pedido.Estado(siguiente).label}. "
                    "No se puede retroceder ni saltarse estados."
                }
            )

        pedido.estado = nuevo
        pedido.save(update_fields=["estado"])
        return Response(self.get_serializer(pedido).data)