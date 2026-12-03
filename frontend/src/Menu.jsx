import { Link } from 'react-router-dom'

export default function Menu({ usuario, onSalir }) {
  return (
    <nav style={{ display: 'flex', gap: 16, justifyContent: 'center', alignItems: 'center', padding: 12 }}>
      <Link to="/">Inicio</Link>
      {usuario.rol === 'encargado' && <Link to="/encargado">Encargado</Link>}
      <span>{usuario.username} ({usuario.rol})</span>
      <button onClick={onSalir}>Cerrar sesión</button>
    </nav>
  )
}