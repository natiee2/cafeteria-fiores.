import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from './api'

const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' })

const ETIQUETAS = {
  pendiente: 'Pendiente',
  en_preparacion: 'En preparación',
  listo: 'Listo',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
}

// Convierte los errores de la API (texto, lista u objeto) en una lista de mensajes
function aMensajes(valor) {
  if (typeof valor === 'string') return [valor]
  if (Array.isArray(valor)) return valor.flatMap(aMensajes)
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(aMensajes)
  return []
}

export default function Historial() {
  const [pedidos, setPedidos] = useState([])
  const [pagina, setPagina] = useState(1)
  const [hayAnterior, setHayAnterior] = useState(false)
  const [haySiguiente, setHaySiguiente] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [cancelando, setCancelando] = useState(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const respuesta = await apiFetch(`/pedidos/?page=${pagina}`)
      if (respuesta.ok) {
        const datos = await respuesta.json()
        setPedidos(datos.results)
        setHayAnterior(!!datos.previous)
        setHaySiguiente(!!datos.next)
      } else if (respuesta.status !== 401) {
        setError('No se pudo cargar tu historial de pedidos.')
      }
    } catch {
      setError('No se pudo conectar con el servidor.')
    } finally {
      setCargando(false)
    }
  }, [pagina])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function cancelar(pedido) {
    if (!window.confirm(`¿Cancelar el pedido #${pedido.id}?`)) return

    setCancelando(pedido.id)
    setError('')
    setExito('')
    try {
      const respuesta = await apiFetch(`/pedidos/${pedido.id}/cancelar/`, { method: 'POST' })
      if (respuesta.ok) {
        setExito(`Pedido #${pedido.id} cancelado.`)
        await cargar()
      } else if (respuesta.status !== 401) {
        const mensajes = aMensajes(await respuesta.json().catch(() => null))
        setError(mensajes.join(' ') || 'No se pudo cancelar el pedido.')
      }
    } catch {
      setError('No se pudo conectar con el servidor.')
    } finally {
      setCancelando(null)
    }
  }

  return (
    <main>
      <h2>Mis pedidos</h2>

      {cargando && <p>Cargando...</p>}
      {exito && <p role="status" style={{ color: 'seagreen' }}>{exito}</p>}
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}

      {!cargando && !error && pedidos.length === 0 && <p>Todavía no tienes pedidos.</p>}

      <ul style={{ listStyle: 'none', padding: 0 }}>
        {pedidos.map((p) => (
          <li key={p.id} style={{ padding: 8, marginBottom: 8, border: '1px solid #555' }}>
            <strong>Pedido #{p.id}</strong> - {ETIQUETAS[p.estado] || p.estado}
            <br />
            <small>
              Hecho: {new Date(p.fecha).toLocaleString('es-CL')} | Retiro: {p.hora_retiro.slice(0, 5)}
            </small>
            <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0' }}>
              {p.detalles.map((d) => (
                <li key={d.id ?? d.producto}>
                  {d.cantidad} x {d.producto_nombre} - {pesos.format(d.subtotal)}
                </li>
              ))}
            </ul>
            {p.observacion && <p style={{ margin: 0 }}>Observación: {p.observacion}</p>}
            <strong>Total: {pesos.format(p.total)}</strong>{' '}
            {p.estado === 'pendiente' && (
              <button disabled={cancelando === p.id} onClick={() => cancelar(p)}>
                {cancelando === p.id ? 'Cancelando...' : 'Cancelar pedido'}
              </button>
            )}
          </li>
        ))}
      </ul>

      <div>
        <button disabled={!hayAnterior || cargando} onClick={() => setPagina(pagina - 1)}>
          Anterior
        </button>{' '}
        Página {pagina}{' '}
        <button disabled={!haySiguiente || cargando} onClick={() => setPagina(pagina + 1)}>
          Siguiente
        </button>
      </div>
    </main>
  )
}