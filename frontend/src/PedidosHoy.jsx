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

// Orden en que avanza un pedido
const SIGUIENTE = {
  pendiente: 'en_preparacion',
  en_preparacion: 'listo',
  listo: 'entregado',
}

// Convierte los errores de la API (texto, lista u objeto) en una lista de mensajes
function aMensajes(valor) {
  if (typeof valor === 'string') return [valor]
  if (Array.isArray(valor)) return valor.flatMap(aMensajes)
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(aMensajes)
  return []
}

export default function PedidosHoy() {
  const [pedidos, setPedidos] = useState([])
  const [estado, setEstado] = useState('')
  const [pagina, setPagina] = useState(1)
  const [hayAnterior, setHayAnterior] = useState(false)
  const [haySiguiente, setHaySiguiente] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [avanzando, setAvanzando] = useState(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const filtro = estado ? `&estado=${estado}` : ''
      const respuesta = await apiFetch(`/pedidos/?page=${pagina}${filtro}`)
      if (respuesta.ok) {
        const datos = await respuesta.json()
        setPedidos(datos.results)
        setHayAnterior(!!datos.previous)
        setHaySiguiente(!!datos.next)
      } else if (respuesta.status !== 401) {
        setError('No se pudieron cargar los pedidos de hoy.')
      }
    } catch {
      setError('No se pudo conectar con el servidor.')
    } finally {
      setCargando(false)
    }
  }, [estado, pagina])

  useEffect(() => {
    cargar()
  }, [cargar])

  function cambiarFiltro(valor) {
    setEstado(valor)
    setPagina(1)
  }

  async function avanzar(pedido) {
    const nuevo = SIGUIENTE[pedido.estado]
    setAvanzando(pedido.id)
    setError('')
    setExito('')
    try {
      const respuesta = await apiFetch(`/pedidos/${pedido.id}/estado/`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: nuevo }),
      })
      if (respuesta.ok) {
        setExito(`Pedido #${pedido.id} ahora está ${ETIQUETAS[nuevo]}.`)
        await cargar()
      } else if (respuesta.status !== 401) {
        const mensajes = aMensajes(await respuesta.json().catch(() => null))
        setError(mensajes.join(' ') || 'No se pudo cambiar el estado del pedido.')
      }
    } catch {
      setError('No se pudo conectar con el servidor.')
    } finally {
      setAvanzando(null)
    }
  }

  return (
    <main>
      <h2>Pedidos de hoy</h2>

      <label>
        Filtrar por estado:{' '}
        <select value={estado} onChange={(e) => cambiarFiltro(e.target.value)} disabled={cargando}>
          <option value="">Todos</option>
          {Object.entries(ETIQUETAS).map(([valor, texto]) => (
            <option key={valor} value={valor}>{texto}</option>
          ))}
        </select>
      </label>{' '}
      <button disabled={cargando} onClick={cargar}>Actualizar</button>

      {cargando && <p>Cargando...</p>}
      {exito && <p role="status" style={{ color: 'seagreen' }}>{exito}</p>}
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}

      {!cargando && !error && pedidos.length === 0 && <p>No hay pedidos para mostrar.</p>}

      <ul style={{ listStyle: 'none', padding: 0 }}>
        {pedidos.map((p) => (
          <li key={p.id} style={{ padding: 8, marginBottom: 8, border: '1px solid #555' }}>
            <strong>Pedido #{p.id}</strong> - {ETIQUETAS[p.estado] || p.estado}
            <br />
            <small>Cliente: {p.cliente} | Retiro: {p.hora_retiro.slice(0, 5)}</small>
            <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0' }}>
              {p.detalles.map((d) => (
                <li key={d.id ?? d.producto}>
                  {d.cantidad} x {d.producto_nombre} - {pesos.format(d.subtotal)}
                </li>
              ))}
            </ul>
            {p.observacion && <p style={{ margin: 0 }}>Observación: {p.observacion}</p>}
            <strong>Total: {pesos.format(p.total)}</strong>{' '}
            {SIGUIENTE[p.estado] && (
              <button disabled={avanzando === p.id} onClick={() => avanzar(p)}>
                {avanzando === p.id ? 'Actualizando...' : `Pasar a ${ETIQUETAS[SIGUIENTE[p.estado]]}`}
              </button>
            )}
          </li>
        ))}
      </ul>

      <div>
        <button disabled={!hayAnterior || cargando} onClick={() => setPagina(pagina - 1)}>Anterior</button>{' '}
        Página {pagina}{' '}
        <button disabled={!haySiguiente || cargando} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
      </div>
    </main>
  )
}