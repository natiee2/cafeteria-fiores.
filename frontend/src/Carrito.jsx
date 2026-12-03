import { useState } from 'react'
import { apiFetch } from './api'

const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' })

// Convierte los errores de la API (texto, lista u objeto) en una lista de mensajes
function aMensajes(valor) {
  if (typeof valor === 'string') return [valor]
  if (Array.isArray(valor)) return valor.flatMap(aMensajes)
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(aMensajes)
  return []
}

export default function Carrito({ carrito, onCambiar, onPedidoCreado }) {
  const [horaRetiro, setHoraRetiro] = useState('')
  const [observacion, setObservacion] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [errores, setErrores] = useState([])
  const [exito, setExito] = useState(null)

  const total = carrito.reduce((suma, p) => suma + p.precio * p.cantidad, 0)

  async function confirmar(e) {
    e.preventDefault()
    setErrores([])
    setExito(null)

    if (!horaRetiro) {
      setErrores(['Indica la hora de retiro.'])
      return
    }

    setEnviando(true)
    try {
      const respuesta = await apiFetch('/pedidos/', {
        method: 'POST',
        body: JSON.stringify({
          hora_retiro: horaRetiro,
          observacion,
          detalles: carrito.map((p) => ({ producto: p.id, cantidad: p.cantidad })),
        }),
      })

      if (respuesta.status === 201) {
        const pedido = await respuesta.json()
        setExito(`¡Pedido #${pedido.id} confirmado! Total: ${pesos.format(pedido.total)}.`)
        setHoraRetiro('')
        setObservacion('')
        onPedidoCreado()
      } else if (respuesta.status === 400) {
        const datos = await respuesta.json()
        const mensajes = aMensajes(datos)
        setErrores(mensajes.length ? mensajes : ['Revisa los datos del pedido.'])
      } else if (respuesta.status !== 401) {
        setErrores(['No se pudo confirmar el pedido. Inténtalo de nuevo.'])
      }
    } catch {
      setErrores(['No se pudo conectar con el servidor.'])
    } finally {
      setEnviando(false)
    }
  }

  if (carrito.length === 0) {
    return (
      <main>
        <h2>Carrito</h2>
        {exito && <p role="status">{exito}</p>}
        <p>Tu carrito está vacío.</p>
      </main>
    )
  }

  return (
    <main>
      <h2>Carrito</h2>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {carrito.map((p) => (
          <li key={p.id} style={{ padding: 8 }}>
            <strong>{p.nombre}</strong> - {pesos.format(p.precio * p.cantidad)}{' '}
            <button disabled={enviando} onClick={() => onCambiar(p, -1)}>-</button>
            <span> {p.cantidad} </span>
            <button disabled={enviando || p.cantidad >= p.stock} onClick={() => onCambiar(p, 1)}>+</button>{' '}
            <button disabled={enviando} onClick={() => onCambiar(p, -p.cantidad)}>Quitar</button>
          </li>
        ))}
      </ul>
      <p><strong>Total: {pesos.format(total)}</strong></p>

      <form onSubmit={confirmar}>
        <div style={{ marginBottom: 8 }}>
          <label>
            Hora de retiro (08:00 a 18:00):{' '}
            <input
              type="time"
              value={horaRetiro}
              onChange={(e) => setHoraRetiro(e.target.value)}
              disabled={enviando}
            />
          </label>
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>
            Observación (opcional):{' '}
            <textarea
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              disabled={enviando}
              rows={2}
            />
          </label>
        </div>

        {errores.length > 0 && (
          <div role="alert" style={{ color: 'crimson', marginBottom: 8 }}>
            {errores.map((m, i) => (
              <p key={i} style={{ margin: 0 }}>{m}</p>
            ))}
          </div>
        )}

        <button type="submit" disabled={enviando}>
          {enviando ? 'Confirmando...' : 'Confirmar pedido'}
        </button>
      </form>
    </main>
  )
}