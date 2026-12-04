import { Link } from 'react-router-dom'

export default function Menu({ usuario, unidades, onSalir }) {
  return (
    <nav style={{ display: 'flex', gap: 16, justifyContent: 'center', alignItems: 'center', padding: 12 }}>
      <Link to="/">Inicio</Link>
      {usuario.rol === 'cliente' && <Link to="/carrito">Carrito ({unidades})</Link>}
      {usuario.rol === 'cliente' && <Link to="/pedidos">Mis pedidos</Link>}
      {usuario.rol === 'encargado' && <Link to="/encargado/productos">Productos</Link>}
      {usuario.rol === 'encargado' && <Link to="/encargado/pedidos">Pedidos de hoy</Link>}
      <span>{usuario.username} ({usuario.rol})</span>
      <button onClick={onSalir}>Cerrar sesión</button>
    </nav>
  )
}