import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Login from './Login'
import Menu from './Menu'
import { apiFetch, cerrarSesion } from './api'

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

  function cerrar() {
    cerrarSesion()
    setUsuario(null)
    setConSesion(false)
  }

  // Exige sesión y, si se pide, el rol de encargado
  function protegida(pagina, soloEncargado = false) {
    if (!conSesion) return <Navigate to="/login" replace />
    if (error) return <p role="alert">{error}</p>
    if (!usuario) return <p>Cargando...</p>

    const denegado = soloEncargado && usuario.rol !== 'encargado'
    return (
      <>
        <Menu usuario={usuario} onSalir={cerrar} />
        {denegado ? (
          <p role="alert">Acceso denegado: esta sección es solo para el encargado.</p>
        ) : (
          pagina
        )}
      </>
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            conSesion ? <Navigate to="/" replace /> : <Login onLogin={() => setConSesion(true)} />
          }
        />
        <Route path="/" element={protegida(<p>Hola, {usuario?.username} ({usuario?.rol})</p>)} />
        <Route path="/encargado" element={protegida(<p>Panel del encargado</p>, true)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}