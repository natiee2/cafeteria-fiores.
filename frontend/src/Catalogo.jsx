import { useEffect, useState } from 'react'
import { apiFetch } from './api'

const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' })

export default function Catalogo({ puedeComprar, carrito, onCambiar }) {
  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [buscar, setBuscar] = useState('')
  const [categoria, setCategoria] = useState('')
  const [pagina, setPagina] = useState(1)
  const [haySiguiente, setHaySiguiente] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    apiFetch('/categorias/')
      .then(async (r) => {
        if (!r.ok) throw new Error()
        setCategorias((await r.json()).results)
      })
      .catch(() => setError('No se pudieron cargar las categorías.'))
  }, [])

  useEffect(() => {
    let vigente = true // ignora respuestas de búsquedas anteriores
    setCargando(true)
    setError('')
    const params = new URLSearchParams({ page: pagina })
    if (buscar) params.set('search', buscar)
    if (categoria) params.set('categoria', categoria)

    apiFetch(`/productos/?${params}`)
      .then(async (r) => {
        if (!r.ok) throw new Error()
        const datos = await r.json()
        if (!vigente) return
        setProductos(datos.results)
        setHaySiguiente(!!datos.next)
      })
      .catch(() => vigente && setError('No se pudieron cargar los productos.'))
      .finally(() => vigente && setCargando(false))

    return () => {
      vigente = false
    }
  }, [buscar, categoria, pagina])

  return (
    <main>
      <h2>Catálogo</h2>
      <input
        placeholder="Buscar por nombre o código"
        value={buscar}
        onChange={(e) => {
          setBuscar(e.target.value)
          setPagina(1)
        }}
      />{' '}
      <select
        value={categoria}
        onChange={(e) => {
          setCategoria(e.target.value)
          setPagina(1)
        }}
      >
        <option value="">Todas las categorías</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>{c.nombre}</option>
        ))}
      </select>

      {cargando && <p>Cargando...</p>}
      {error && <p role="alert">{error}</p>}

      {!cargando && !error && (
        <>
          {productos.length === 0 && <p>No hay productos que coincidan.</p>}
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {productos.map((p) => {
              const agotado = p.stock === 0
              const enCarrito = carrito.find((c) => c.id === p.id)?.cantidad || 0
              return (
                <li key={p.id} style={{ padding: 8, opacity: agotado || !p.disponible ? 0.5 : 1 }}>
                  <strong>{p.nombre}</strong> ({p.codigo}) - {pesos.format(p.precio)}
                  {agotado && <em> · Agotado</em>}
                  {!agotado && !p.disponible && <em> · No disponible</em>}
                  {puedeComprar && !agotado && p.disponible && (
                    <>
                      {' '}
                      <button disabled={enCarrito >= p.stock} onClick={() => onCambiar(p, 1)}>
                        Agregar
                      </button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
          <button disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span> Página {pagina} </span>
          <button disabled={!haySiguiente} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
        </>
      )}
    </main>
  )
}