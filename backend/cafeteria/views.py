from rest_framework import status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Categoria, Producto
from .serializers import CategoriaSerializer, ProductoSerializer, UsuarioSerializer


class MeView(APIView):
    # La protección viene de DEFAULT_PERMISSION_CLASSES (IsAuthenticated)
    def get(self, request):
        return Response(UsuarioSerializer(request.user).data)


class CategoriaViewSet(viewsets.ModelViewSet):
    queryset = Categoria.objects.all()
    serializer_class = CategoriaSerializer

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
    queryset = Producto.objects.select_related("categoria")
    serializer_class = ProductoSerializer