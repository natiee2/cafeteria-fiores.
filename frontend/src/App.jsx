import { useEffect, useState } from 'react'
import Login from './Login'
import { apiFetch } from './api'

export default function App() {
  const [conSesion, setConSesion] = useState(() => !!localStorage.getItem('access'))
  const [usuario, setUsuario] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const salir = () => {
      setUsuario(null)
      setConSesion(false)
    }
    window.addEventListener('sesion-expirada', salir)
    return () => window.removeEventListener('sesion-expirada', salir)
  }, [])

  useEffect(() => {
    if (!conSesion) return
    setError('')
    apiFetch('/me/')
      .then(async (r) => {
        if (r.ok) setUsuario(await r.json())
        else if (r.status !== 401) setError('No se pudo cargar tu usuario.')
      })
      .catch(() => setError('No se pudo conectar con el servidor.'))
  }, [conSesion])

  if (!conSesion) return <Login onLogin={() => setConSesion(true)} />
  if (error) return <p role="alert">{error}</p>
  if (!usuario) return <p>Cargando...</p>

  return <p>Hola, {usuario.username} ({usuario.rol})</p>
}