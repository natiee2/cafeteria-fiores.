const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' })

export default function Carrito({ carrito, onCambiar }) {
  const total = carrito.reduce((suma, p) => suma + p.precio * p.cantidad, 0)

  if (carrito.length === 0) return <p>Tu carrito está vacío.</p>

  return (
    <main>
      <h2>Carrito</h2>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {carrito.map((p) => (
          <li key={p.id} style={{ padding: 8 }}>
            <strong>{p.nombre}</strong> - {pesos.format(p.precio * p.cantidad)}{' '}
            <button onClick={() => onCambiar(p, -1)}>-</button>
            <span> {p.cantidad} </span>
            <button disabled={p.cantidad >= p.stock} onClick={() => onCambiar(p, 1)}>+</button>{' '}
            <button onClick={() => onCambiar(p, -p.cantidad)}>Quitar</button>
          </li>
        ))}
      </ul>
      <p><strong>Total: {pesos.format(total)}</strong></p>
    </main>
  )
}