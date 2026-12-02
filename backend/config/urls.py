from django.urls import include, path

urlpatterns = [
    path("api/", include("cafeteria.urls")),
]