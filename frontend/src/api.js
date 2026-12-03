const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

export async function login(username, password) {
  let respuesta
  try {
    respuesta = await fetch(`${API_URL}/auth/login/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor.')
  }

  if (respuesta.status === 401) {
    throw new Error('Usuario o contraseña incorrectos.')
  }
  if (!respuesta.ok) {
    throw new Error('Ocurrió un error al iniciar sesión.')
  }

  const datos = await respuesta.json()
  localStorage.setItem('access', datos.access)
  localStorage.setItem('refresh', datos.refresh)
}
export function cerrarSesion() {
  localStorage.removeItem('access')
  localStorage.removeItem('refresh')
}

async function renovarToken() {
  const refresh = localStorage.getItem('refresh')
  if (!refresh) return false

  const respuesta = await fetch(`${API_URL}/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  if (!respuesta.ok) return false

  const datos = await respuesta.json()
  localStorage.setItem('access', datos.access)
  return true
}

export async function apiFetch(ruta, opciones = {}) {
  const enviar = () =>
    fetch(`${API_URL}${ruta}`, {
      ...opciones,
      headers: {
        'Content-Type': 'application/json',
        ...opciones.headers,
        Authorization: `Bearer ${localStorage.getItem('access')}`,
      },
    })

  let respuesta = await enviar()

  // Si el token de acceso expiró, se renueva y se reintenta una vez
  if (respuesta.status === 401) {
    if (await renovarToken()) {
      respuesta = await enviar()
    }
    if (respuesta.status === 401) {
      cerrarSesion()
      window.dispatchEvent(new Event('sesion-expirada'))
    }
  }

  return respuesta
}