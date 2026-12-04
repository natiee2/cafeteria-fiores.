import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Login from './Login'
import Catalogo from './Catalogo'
import Carrito from './Carrito'
import Historial from './Historial'
import Productos from './Productos'
import PedidosHoy from './PedidosHoy'
import Menu from './Menu'
import { apiFetch, cerrarSesion } from './api'

export default function App() {
  const [conSesion, setConSesion] = useState(() => !!localStorage.getItem('access'))
  const [usuario, setUsuario] = useState(null)
  const [error, setError] = useState('')
  const [carrito, setCarrito] = useState([])

  useEffect(() => {
    const salir = () => {
      setUsuario(null)
      setCarrito([])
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
    setCarrito([])
    setConSesion(false)
  }

  // Suma o resta unidades de un producto; si llega a 0, lo quita
  function cambiarCantidad(producto, cambio) {
    setCarrito((actual) => {
      if (!actual.some((p) => p.id === producto.id)) {
        return [...actual, { ...producto, cantidad: cambio }]
      }
      return actual
        .map((p) => (p.id === producto.id ? { ...p, cantidad: p.cantidad + cambio } : p))
        .filter((p) => p.cantidad > 0)
    })
  }

  const unidades = carrito.reduce((suma, p) => suma + p.cantidad, 0)

  // Exige sesión y, si se pide, un rol
  function protegida(pagina, rol) {
    if (!conSesion) return <Navigate to="/login" replace />
    if (error) return <p role="alert">{error}</p>
    if (!usuario) return <p>Cargando...</p>

    const denegado = rol && usuario.rol !== rol
    return (
      <>
        <Menu usuario={usuario} unidades={unidades} onSalir={cerrar} />
        {denegado ? (
          <p role="alert">Acceso denegado: esta sección es solo para el {rol}.</p>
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
        <Route
          path="/"
          element={protegida(
            <Catalogo
              puedeComprar={usuario?.rol === 'cliente'}
              carrito={carrito}
              onCambiar={cambiarCantidad}
            />
          )}
        />
        <Route
          path="/carrito"
          element={protegida(
            <Carrito
              carrito={carrito}
              onCambiar={cambiarCantidad}
              onPedidoCreado={() => setCarrito([])}
            />,
            'cliente'
          )}
        />
        <Route path="/pedidos" element={protegida(<Historial />, 'cliente')} />
               <Route path="/encargado" element={<Navigate to="/encargado/productos" replace />} />
        <Route path="/encargado/productos" element={protegida(<Productos />, 'encargado')} />
                <Route path="/encargado/pedidos" element={protegida(<PedidosHoy />, 'encargado')} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}