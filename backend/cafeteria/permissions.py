from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Usuario


class EsEncargadoOSoloLectura(BasePermission):
    """Cualquier usuario con sesión puede leer; solo el encargado puede modificar."""

    message = "Solo el encargado puede modificar el catálogo."

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:  # GET, HEAD, OPTIONS
            return True
        return request.user.rol == Usuario.Rol.ENCARGADO