import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import './AdminReservasReport.css'

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'https://landingweed.178.104.112.97.nip.io/api').replace(/\/$/, '')
const TOKEN_STORAGE_KEY = 'adminToken'
const PAGE_SIZE = 20
const API_PAGE_SIZE = 500

type Reserva = {
  id: number
  nombre: string
  email: string
  telefono: string
  fecha: string
  hora: string
  qrUsado: boolean
  cancelada: boolean
  codigoSocioRecomendado?: string | null
}

type ReservaPage = {
  content: Reserva[]
  number: number
  totalPages: number
  totalElements: number
}

type DateRange = {
  fechaInicio: string
  fechaFin: string
}

async function getErrorMessage(response: Response) {
  try {
    const body = await response.json()
    return body.message ?? body.detail ?? body.error ?? `Error ${response.status}`
  } catch {
    return `Error ${response.status}`
  }
}

function AdminReservasPage() {
  const navigate = useNavigate()
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) ?? '')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [reservations, setReservations] = useState<Reserva[]>([])
  const [pageNumber, setPageNumber] = useState(0)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [appliedRange, setAppliedRange] = useState<DateRange | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)

  const loadReservations = useCallback(async () => {
    if (!token) return

    setLoading(true)
    setError('')

    try {
      const fetchPage = async (pageIndex: number): Promise<ReservaPage> => {
        const params = new URLSearchParams({
          page: String(pageIndex),
          size: String(API_PAGE_SIZE),
          sort: 'fecha,asc',
        })
        const response = await fetch(`${API_BASE_URL}/admin/reservas?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem(TOKEN_STORAGE_KEY)
          setToken('')
          throw new Error('La sesión ha caducado. Inicia sesión de nuevo.')
        }
        if (!response.ok) throw new Error(await getErrorMessage(response))

        const result = await response.json() as ReservaPage
        if (!Array.isArray(result.content)) throw new Error('La respuesta de reservas no tiene un formato válido.')
        return result
      }

      const firstPage = await fetchPage(0)
      const allReservations = [...firstPage.content]
      const totalPages = Math.max(1, firstPage.totalPages || 1)

      for (let batchStart = 1; batchStart < totalPages; batchStart += 5) {
        const batchEnd = Math.min(batchStart + 5, totalPages)
        const pages = await Promise.all(
          Array.from({ length: batchEnd - batchStart }, (_, index) => fetchPage(batchStart + index)),
        )
        pages.forEach((result) => allReservations.push(...result.content))
      }

      setReservations(allReservations)
      setPageNumber(0)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudieron cargar las reservas.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadReservations()
  }, [loadReservations])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      if (!response.ok) throw new Error(await getErrorMessage(response))
      const result = await response.json() as { token: string }
      localStorage.setItem(TOKEN_STORAGE_KEY, result.token)
      setToken(result.token)
      setPassword('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo iniciar sesión.')
    } finally {
      setLoading(false)
    }
  }

  function applyDateFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!startDate || !endDate) {
      setError('Para filtrar, selecciona tanto la fecha de inicio como la fecha de fin.')
      return
    }
    if (startDate > endDate) {
      setError('La fecha de inicio no puede ser posterior a la fecha de fin.')
      return
    }
    setPageNumber(0)
    setAppliedRange({ fechaInicio: startDate, fechaFin: endDate })
  }

  function clearDateFilter() {
    setStartDate('')
    setEndDate('')
    setAppliedRange(null)
    setPageNumber(0)
    setError('')
  }

  const filteredReservations = appliedRange
    ? reservations.filter((reserva) => {
      const reservationDate = reserva.fecha?.slice(0, 10)
      return reservationDate >= appliedRange.fechaInicio && reservationDate <= appliedRange.fechaFin
    })
    : reservations
  const totalPages = Math.ceil(filteredReservations.length / PAGE_SIZE)
  const visibleReservations = filteredReservations.slice(pageNumber * PAGE_SIZE, (pageNumber + 1) * PAGE_SIZE)

  async function exportFilteredReservations() {
    if (!appliedRange || filteredReservations.length === 0 || exportingPdf) return

    setExportingPdf(true)
    setError('')
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      const margin = 10
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const filename = `reservas-${appliedRange.fechaInicio}-a-${appliedRange.fechaFin}.pdf`

      autoTable(pdf, {
        head: [['Nombre', 'Fecha', 'Hora', 'Email', 'Teléfono', 'Estado', 'Código de socio']],
        body: filteredReservations.map((reserva) => [
          reserva.nombre || '',
          reserva.fecha?.slice(0, 10) || '',
          reserva.hora?.slice(0, 5) || '',
          reserva.email || '',
          reserva.telefono || '',
          reserva.cancelada ? 'Cancelada' : reserva.qrUsado ? 'Usada' : 'Activa',
          reserva.codigoSocioRecomendado || '—',
        ]),
        startY: 28,
        margin: { top: 28, right: margin, bottom: 14, left: margin },
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
        headStyles: { fillColor: [33, 91, 49], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [244, 248, 245] },
        rowPageBreak: 'avoid',
        willDrawPage: () => {
          pdf.setTextColor(22, 61, 34)
          pdf.setFontSize(16)
          pdf.text('Reservas', margin, 14)
          pdf.setTextColor(82, 97, 87)
          pdf.setFontSize(9)
          pdf.text(`Periodo: ${appliedRange.fechaInicio} — ${appliedRange.fechaFin}`, margin, 21)
        },
      })

      const totalPdfPages = pdf.getNumberOfPages()
      for (let pageIndex = 1; pageIndex <= totalPdfPages; pageIndex += 1) {
        pdf.setPage(pageIndex)
        pdf.setTextColor(82, 97, 87)
        pdf.setFontSize(8)
        pdf.text(`Total: ${filteredReservations.length} reservas`, margin, pageHeight - 6)
        pdf.text(`Página ${pageIndex} de ${totalPdfPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' })
      }

      pdf.save(filename)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo generar el PDF.')
    } finally {
      setExportingPdf(false)
    }
  }

  function logout() {
    navigate('/admin/reservas')
  }

  if (!token) {
    return (
      <main className="admin-page admin-login-page">
        <form className="admin-login-card" onSubmit={handleLogin}>
          <span className="admin-eyebrow">CLUB CANNABICO · ADMIN</span>
          <h1>Iniciar sesión</h1>
          <p>Accede para consultar y gestionar las reservas.</p>
          <label htmlFor="admin-username">Usuario</label>
          <input id="admin-username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
          <label htmlFor="admin-password">Contraseña</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          {error && <p className="admin-error" role="alert">{error}</p>}
          <button className="admin-primary-button" type="submit" disabled={loading}>{loading ? 'Accediendo…' : 'Entrar'}</button>
        </form>
      </main>
    )
  }

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <div>
          <span className="admin-eyebrow">CLUB CANNABICO · ADMINISTRACIÓN</span>
          <h1>Reservas</h1>
        </div>
        <button className="admin-secondary-button" type="button" onClick={logout}>Volver a reservas</button>
      </header>

      <section className="admin-panel" aria-labelledby="filter-title">
        <div className="admin-panel-heading">
          <div>
            <h2 id="filter-title">Filtrar por fechas</h2>
            <p>Selecciona las dos fechas para consultar el intervalo, incluidos ambos días.</p>
          </div>
        </div>
        <form className="date-filter-form" onSubmit={applyDateFilter}>
          <div className="date-filter-field">
            <label htmlFor="fecha-inicio">Fecha de inicio</label>
            <input id="fecha-inicio" type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} />
          </div>
          <div className="date-filter-field">
            <label htmlFor="fecha-fin">Fecha de fin</label>
            <input id="fecha-fin" type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} />
          </div>
          <div className="date-filter-actions">
            <button className="admin-primary-button" type="submit">Aplicar filtro</button>
            <button className="admin-secondary-button" type="button" onClick={clearDateFilter}>Limpiar</button>
          </div>
        </form>
        {error && <p className="admin-error" role="alert">{error}</p>}
      </section>

      <section className="admin-panel reservations-panel" aria-label="Listado de reservas">
        <div className="reservations-summary">
          <h2>{appliedRange ? `Reservas del ${appliedRange.fechaInicio} al ${appliedRange.fechaFin}` : 'Todas las reservas'}</h2>
          <div className="reservations-summary-actions">
            <span>{filteredReservations.length} {filteredReservations.length === 1 ? 'reserva' : 'reservas'}</span>
            <button className="admin-secondary-button" type="button" onClick={() => void loadReservations()} disabled={loading || exportingPdf}>
              {loading ? 'Cargando…' : 'Actualizar'}
            </button>
            <button
              className="admin-primary-button"
              type="button"
              onClick={() => void exportFilteredReservations()}
              disabled={!appliedRange || filteredReservations.length === 0 || loading || exportingPdf}
              title={!appliedRange ? 'Aplica un intervalo de fechas para generar el PDF' : undefined}
            >
              {exportingPdf ? 'Generando PDF…' : 'Descargar PDF'}
            </button>
          </div>
        </div>
        {loading && <p className="admin-empty-state">Cargando reservas…</p>}
        {!loading && reservations.length === 0 && !error && <p className="admin-empty-state">No hay reservas para mostrar.</p>}
        {!loading && reservations.length > 0 && filteredReservations.length === 0 && <p className="admin-empty-state">No hay reservas en el intervalo seleccionado.</p>}
        {!loading && visibleReservations.length > 0 && (
          <div className="reservations-table-wrap">
            <table className="reservations-table">
              <thead>
                <tr><th>Nombre</th><th>Fecha</th><th>Hora</th><th>Email</th><th>Teléfono</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {visibleReservations.map((reserva) => (
                  <tr key={reserva.id}>
                    <td data-label="Nombre">{reserva.nombre}</td>
                    <td data-label="Fecha">{reserva.fecha}</td>
                    <td data-label="Hora">{reserva.hora?.slice(0, 5)}</td>
                    <td data-label="Email">{reserva.email}</td>
                    <td data-label="Teléfono">{reserva.telefono}</td>
                    <td data-label="Estado"><span className={`reservation-status ${reserva.cancelada ? 'is-cancelled' : reserva.qrUsado ? 'is-used' : 'is-active'}`}>
                      {reserva.cancelada ? 'Cancelada' : reserva.qrUsado ? 'Usada' : 'Activa'}
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <nav className="admin-pagination" aria-label="Paginación de reservas">
            <button className="admin-secondary-button" type="button" onClick={() => setPageNumber((current) => Math.max(0, current - 1))} disabled={pageNumber === 0 || loading}>Anterior</button>
            <span>Página {pageNumber + 1} de {totalPages}</span>
            <button className="admin-secondary-button" type="button" onClick={() => setPageNumber((current) => current + 1)} disabled={pageNumber + 1 >= totalPages || loading}>Siguiente</button>
          </nav>
        )}
      </section>
    </main>
  )
}

export default AdminReservasPage
