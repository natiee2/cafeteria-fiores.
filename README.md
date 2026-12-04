# Cafetería Fiores - API RESTful y cliente React

Evaluación N°4 de Programación Back End (TI3041). Sistema de pedidos para una cafetería:
API con Django REST Framework + JWT y cliente web en React (Vite).

## URLs publicadas

- **Front end (Netlify):** https://cafeteria-fiores-ez55.netlify.app
- **API (Render):** https://cafeteria-fiores-1.onrender.com/api/

> Nota: el back end está en un plan gratuito que se "duerme" tras unos minutos sin uso.
> La primera petición puede tardar cerca de 1 minuto.

## Usuarios de prueba

| Usuario | Contraseña | Rol |
|---|---|---|
| `encargado` | `Fiores.Encargado1` | encargado |
| `cliente1` | `Fiores.Cliente1` | cliente |
| `cliente2` | `Fiores.Cliente2` | cliente |

## Estructura

```
backend/    API Django REST Framework
frontend/   Cliente React (Vite)
```

## Ejecutar en local

### Back end

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env      # luego completar SECRET_KEY en .env
python manage.py migrate
python manage.py cargar_datos
python manage.py runserver
```

La API queda en http://localhost:8000/api/

`cargar_datos` crea 4 categorías, 20 productos (uno agotado y uno no disponible),
1 encargado y 2 clientes. Se puede ejecutar de nuevo para restaurar los datos.

### Front end

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

El cliente queda en http://localhost:5173

## Variables de entorno

### Back end (`backend/.env`, ver `backend/.env.example`)

| Variable | Descripción |
|---|---|
| `SECRET_KEY` | Clave secreta de Django (no se sube al repo) |
| `DEBUG` | `True` en local, `False` en producción |
| `ALLOWED_HOSTS` | Hosts permitidos, separados por coma |
| `CORS_ALLOWED_ORIGINS` | Orígenes del front end permitidos |
| `DATABASE_URL` | URL de la base de datos (SQLite en local, PostgreSQL en producción) |
| `HORA_APERTURA` | Opcional. Por defecto `08:00` |
| `HORA_CIERRE` | Opcional. Por defecto `18:00` |

### Front end (`frontend/.env`, ver `frontend/.env.example`)

| Variable | Descripción |
|---|---|
| `VITE_API_URL` | URL base de la API, por ejemplo `http://localhost:8000/api` |

## Autenticación

JWT con `djangorestframework-simplejwt`. Todos los endpoints exigen token salvo el login.
Sin token o con token inválido responde `401`; con token válido pero sin permiso, `403`.

- Access token: 30 minutos. Refresh token: 1 día.
- Se envía en el encabezado `Authorization: Bearer <access>`.
- El cliente React renueva el access token automáticamente con el refresh token.

## Endpoints

Prefijo `/api/`. Las listas están paginadas (10 por página).

| Método | Ruta | Descripción | Acceso |
|---|---|---|---|
| POST | `/auth/login/` | Obtiene tokens `access` y `refresh` | Público |
| POST | `/auth/refresh/` | Renueva el token de acceso | Público |
| GET | `/me/` | Usuario autenticado y su rol | Autenticado |
| GET | `/categorias/` | Lista categorías | Autenticado |
| GET | `/categorias/{id}/` | Detalle de categoría | Autenticado |
| POST, PUT, PATCH, DELETE | `/categorias/` y `/categorias/{id}/` | Crear, editar, eliminar (409 si tiene productos) | Encargado |
| GET | `/productos/` | Lista productos. Filtros: `?search=`, `?categoria=`, `?disponible=true\|false` | Autenticado |
| GET | `/productos/{id}/` | Detalle de producto | Autenticado |
| POST, PUT, PATCH, DELETE | `/productos/` y `/productos/{id}/` | Crear, editar, eliminar (409 si está en un pedido) | Encargado |
| POST | `/pedidos/` | Crea un pedido (`hora_retiro`, `observacion`, `detalles`) | Cliente |
| GET | `/pedidos/` | Cliente: sus pedidos. Encargado: pedidos de hoy, filtro `?estado=` | Autenticado |
| GET | `/pedidos/{id}/` | Detalle (un cliente solo ve los suyos; si no, 404) | Autenticado |
| POST | `/pedidos/{id}/cancelar/` | Cancela un pedido Pendiente y repone el stock | Cliente dueño |
| PATCH | `/pedidos/{id}/estado/` | Avanza el estado: Pendiente, En preparación, Listo, Entregado | Encargado |

Códigos usados: `200`, `201`, `204`, `400` (errores por campo en JSON), `401`, `403`, `404`, `409`.

## Reglas de negocio de los pedidos

- Máximo 10 unidades en total por pedido.
- Hora de retiro entre 08:00 y 18:00, y al menos 20 minutos después de la hora actual.
- Todo o nada: si falla un producto, no se crea el pedido. Se usa el precio vigente, se calcula el total y se descuenta el stock.
- El cliente solo ve y cancela sus pedidos, y solo mientras están Pendientes.
- El encargado ve los pedidos del día y los avanza en orden, sin retroceder ni saltarse estados.

## Validaciones del catálogo

- Código con formato `CAF-000` y único.
- Precio entre $100 y $20.000.
- Stock mayor o igual a 0.

## Despliegue

- **Back end:** Render (servicio web con gunicorn, base PostgreSQL gratuita).
- **Front end:** Netlify. El archivo `frontend/public/_redirects` permite recargar rutas de la SPA.
- Con `DEBUG=False` y sin secretos en el repositorio.

## Uso de IA

El detalle del uso de IA está en [BITACORA_IA.md](BITACORA_IA.md). Los commits llevan la etiqueta `[IA]`.