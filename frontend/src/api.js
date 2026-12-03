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