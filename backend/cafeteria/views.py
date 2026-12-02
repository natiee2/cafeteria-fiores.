from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import UsuarioSerializer


class MeView(APIView):
    # La protección viene de DEFAULT_PERMISSION_CLASSES (IsAuthenticated)
    def get(self, request):
        return Response(UsuarioSerializer(request.user).data)