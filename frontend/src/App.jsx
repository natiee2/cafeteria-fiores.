import { useState } from 'react'
import Login from './Login'

export default function App() {
  const [conSesion, setConSesion] = useState(false)

  if (!conSesion) return <Login onLogin={() => setConSesion(true)} />

  return <p>Sesión iniciada correctamente.</p>
}