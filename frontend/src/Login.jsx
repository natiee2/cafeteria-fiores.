import { useState } from 'react'
import { login } from './api'

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setError('')
    setCargando(true)
    try {
      await login(username, password)
      onLogin()
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }

  return (
    <form onSubmit={enviar}>
      <h1>Cafetería Fiores</h1>
      <p>
        <label>
          Usuario{' '}
          <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
      </p>
      <p>
        <label>
          Contraseña{' '}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
      </p>
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}
      <button disabled={cargando}>{cargando ? 'Ingresando...' : 'Iniciar sesión'}</button>
    </form>
  )
}