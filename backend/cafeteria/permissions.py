from rest_framework.permissions import SAFE_METHODS, BasePermission



class EsEncargadoOSoloLectura(BasePermission):
    """Cualquier usuario con sesión puede leer; solo el encargado (is_staff) puede modificar."""

    message = "Solo el encargado puede modificar el catálogo."

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:  # GET, HEAD, OPTIONS
            return True
        return request.user.is_staff


def es_personal(user):
    """Encargado (is_staff) o barista (grupo 'barista')."""
    return bool(
        user
        and user.is_authenticated
        and (user.is_staff or user.groups.filter(name="barista").exists())
    )


class EsPersonal(BasePermission):  # Cambiado de Espersonal a EsPersonal
    message = "Solo el personal puede realizar esta acción."

    def has_permission(self, request, view):
        return es_personal(request.user)
        