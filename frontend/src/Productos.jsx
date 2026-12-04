import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from './api'

const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' })

const VACIO = { codigo: '', nombre: '', precio: '', stock: '', categoria: '', disponible: true }

// Convierte los errores de la API (texto, lista u objeto) en una lista de mensajes
function aMensajes(valor) {
  if (typeof valor === 'string') return [valor]
  if (Array.isArray(valor)) return valor.flatMap(aMensajes)
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(aMensajes)
  return []
}

export default function Productos() {
  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [pagina, setPagina] = useState(1)
  const [hayAnterior, setHayAnterior] = useState(false)
  const [haySiguiente, setHaySiguiente] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')

  const [form, setForm] = useState(VACIO)
  const [editandoId, setEditandoId] = useState(null)
  const [erroresCampo, setErroresCampo] = useState({})
  const [erroresGenerales, setErroresGenerales] = useState([])
  const [guardando, setGuardando] = useState(false)
  const [eliminando, setEliminando] = useState(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const respuesta = await apiFetch(`/productos/?page=${pagina}`)
      if (respuesta.ok) {
        const datos = await respuesta.json()
        setProductos(datos.results)
        setHayAnterior(!!datos.previous)
        setHaySiguiente(!!datos.next)
      } else if (respuesta.status !== 401) {
        setError('No se pudieron cargar los productos.')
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

  useEffect(() => {
    apiFetch('/categorias/')
      .then(async (r) => {
        if (r.ok) setCategorias((await r.json()).results)
      })
      .catch(() => {})
  }, [])

  function cambiar(campo, valor) {
    setForm((actual) => ({ ...actual, [campo]: valor }))
  }

  function limpiarFormulario() {
    setForm(VACIO)
    setEditandoId(null)
    setErroresCampo({})
    setErroresGenerales([])
  }

  function editar(p) {
    setForm({
      codigo: p.codigo,
      nombre: p.nombre,
      precio: String(p.precio),
      stock: String(p.stock),
      categoria: String(p.categoria),
      disponible: p.disponible,
    })
    setEditandoId(p.id)
    setErroresCampo({})
    setErroresGenerales([])
    setExito('')
  }

  async function guardar(e) {
    e.preventDefault()
    setErroresCampo({})
    setErroresGenerales([])
    setExito('')
    setGuardando(true)

    const cuerpo = {
      codigo: form.codigo,
      nombre: form.nombre,
      precio: form.precio === '' ? null : Number(form.precio),
      stock: form.stock === '' ? null : Number(form.stock),
      categoria: form.categoria === '' ? null : Number(form.categoria),
      disponible: form.disponible,
    }
    const ruta = editandoId ? `/productos/${editandoId}/` : '/productos/'

    try {
      const respuesta = await apiFetch(ruta, {
        method: editandoId ? 'PUT' : 'POST',
        body: JSON.stringify(cuerpo),
      })

      if (respuesta.ok) {
        setExito(editandoId ? 'Producto actualizado.' : 'Producto creado.')
        limpiarFormulario()
        await cargar()
      } else if (respuesta.status === 400) {
        const datos = await respuesta.json()
        setErroresCampo(datos)
      } else if (respuesta.status !== 401) {
        const mensajes = aMensajes(await respuesta.json().catch(() => null))
        setErroresGenerales(mensajes.length ? mensajes : ['No se pudo guardar el producto.'])
      }
    } catch {
      setErroresGenerales(['No se pudo conectar con el servidor.'])
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(p) {
    if (!window.confirm(`¿Eliminar "${p.nombre}"? Esta acción no se puede deshacer.`)) return

    setEliminando(p.id)
    setError('')
    setExito('')
    try {
      const respuesta = await apiFetch(`/productos/${p.id}/`, { method: 'DELETE' })
      if (respuesta.status === 204) {
        setExito(`Producto "${p.nombre}" eliminado.`)
        if (editandoId === p.id) limpiarFormulario()
        await cargar()
      } else if (respuesta.status !== 401) {
        const mensajes = aMensajes(await respuesta.json().catch(() => null))
        setError(mensajes.join(' ') || 'No se pudo eliminar el producto.')
      }
    } catch {
      setError('No se pudo conectar con el servidor.')
    } finally {
      setEliminando(null)
    }
  }

  const errorDe = (campo) =>
    erroresCampo[campo] ? (
      <small role="alert" style={{ color: 'crimson', display: 'block' }}>
        {aMensajes(erroresCampo[campo]).join(' ')}
      </small>
    ) : null

  return (
    <main>
      <h2>Gestión de productos</h2>

      <form onSubmit={guardar} style={{ marginBottom: 24 }}>
        <h3>{editandoId ? 'Editar producto' : 'Nuevo producto'}</h3>

        <div style={{ marginBottom: 8 }}>
          <label>
            Código (CAF-000):{' '}
            <input value={form.codigo} onChange={(e) => cambiar('codigo', e.target.value)} disabled={guardando} />
          </label>
          {errorDe('codigo')}
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>
            Nombre:{' '}
            <input value={form.nombre} onChange={(e) => cambiar('nombre', e.target.value)} disabled={guardando} />
          </label>
          {errorDe('nombre')}
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>
            Precio ($100 a $20.000):{' '}
            <input type="number" value={form.precio} onChange={(e) => cambiar('precio', e.target.value)} disabled={guardando} />
          </label>
          {errorDe('precio')}
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>
            Stock:{' '}
            <input type="number" value={form.stock} onChange={(e) => cambiar('stock', e.target.value)} disabled={guardando} />
          </label>
          {errorDe('stock')}
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>
            Categoría:{' '}
            <select value={form.categoria} onChange={(e) => cambiar('categoria', e.target.value)} disabled={guardando}>
              <option value="">Selecciona...</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </label>
          {errorDe('categoria')}
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>
            <input
              type="checkbox"
              checked={form.disponible}
              onChange={(e) => cambiar('disponible', e.target.checked)}
              disabled={guardando}
            />{' '}
            Disponible
          </label>
          {errorDe('disponible')}
        </div>

        {erroresGenerales.length > 0 && (
          <div role="alert" style={{ color: 'crimson', marginBottom: 8 }}>
            {erroresGenerales.map((m, i) => <p key={i} style={{ margin: 0 }}>{m}</p>)}
          </div>
        )}

        <button type="submit" disabled={guardando}>
          {guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Crear producto'}
        </button>{' '}
        {editandoId && (
          <button type="button" disabled={guardando} onClick={limpiarFormulario}>
            Cancelar edición
          </button>
        )}
      </form>

      {cargando && <p>Cargando...</p>}
      {exito && <p role="status" style={{ color: 'seagreen' }}>{exito}</p>}
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}

      <ul style={{ listStyle: 'none', padding: 0 }}>
        {productos.map((p) => (
          <li key={p.id} style={{ padding: 8 }}>
            <strong>{p.nombre}</strong> ({p.codigo}) - {pesos.format(p.precio)} - Stock: {p.stock}
            {!p.disponible && <em> · No disponible</em>}{' '}
            <button disabled={eliminando === p.id} onClick={() => editar(p)}>Editar</button>{' '}
            <button disabled={eliminando === p.id} onClick={() => eliminar(p)}>
              {eliminando === p.id ? 'Eliminando...' : 'Eliminar'}
            </button>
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