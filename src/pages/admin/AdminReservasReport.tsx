import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import './AdminReservasReport.css'

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'https://landingweed.178.104.112.97.nip.io/api').replace(/\/$/, '')
const TOKEN_STORAGE_KEY = 'adminToken'
const PAGE_SIZE = 20
const EXPORT_PAGE_SIZE = 2000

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

function escapeHtml(value: string | number | null | undefined) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character)
}

function createPdfDocument(range: DateRange, reservations: Reserva[]) {
  const documentElement = document.createElement('section')
  const rows = reservations.map((reserva) => {
    const status = reserva.cancelada ? 'Cancelada' : reserva.qrUsado ? 'Usada' : 'Activa'
    return `<tr>
      <td>${escapeHtml(reserva.nombre)}</td>
      <td>${escapeHtml(reserva.fecha)}</td>
      <td>${escapeHtml(reserva.hora?.slice(0, 5))}</td>
      <td>${escapeHtml(reserva.email)}</td>
      <td>${escapeHtml(reserva.telefono)}</td>
      <td>${escapeHtml(status)}</td>
      <td>${escapeHtml(reserva.codigoSocioRecomendado || '—')}</td>
    </tr>`
  }).join('')

  documentElement.innerHTML = `
    <style>
      .pdf-reservations { width: 1100px; padding: 28px; color: #172019; background: #fff; font-family: Arial, sans-serif; }
      .pdf-reservations h1 { margin: 0 0 8px; color: #163d22; font-size: 24px; }
      .pdf-reservations p { margin: 0 0 20px; color: #526157; font-size: 12px; }
      .pdf-reservations table { width: 100%; border-collapse: collapse; font-size: 10px; }
      .pdf-reservations th { padding: 9px 7px; color: #fff; background: #215b31; text-align: left; }
      .pdf-reservations td { padding: 8px 7px; border-bottom: 1px solid #dce5de; overflow-wrap: anywhere; }
      .pdf-reservations tr { page-break-inside: avoid; }
      .pdf-reservations .pdf-count { margin-top: 16px; font-size: 11px; }
    </style>
    <div class="pdf-reservations">
      <h1>Reservas</h1>
      <p>Periodo: ${escapeHtml(range.fechaInicio)} — ${escapeHtml(range.fechaFin)}</p>
      <table>
        <thead><tr><th>Nombre</th><th>Fecha</th><th>Hora</th><th>Email</th><th>Teléfono</th><th>Estado</th><th>Código de socio</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="pdf-count">Total: ${reservations.length} ${reservations.length === 1 ? 'reserva' : 'reservas'}</p>
    </div>`
  documentElement.style.position = 'fixed'
  documentElement.style.left = '-12000px'
  documentElement.style.top = '0'
  documentElement.style.zIndex = '-1'
  return documentElement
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
  const [page, setPage] = useState<ReservaPage | null>(null)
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
    const params = new URLSearchParams({ page: String(pageNumber), size: String(PAGE_SIZE), sort: 'fecha,asc' })
    if (appliedRange) {
      params.set('fechaInicio', appliedRange.fechaInicio)
      params.set('fechaFin', appliedRange.fechaFin)
    }

    try {
      const response = await fetch(`${API_BASE_URL}/admin/reservas?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem(TOKEN_STORAGE_KEY)
        setToken('')
        throw new Error('La sesión ha caducado. Inicia sesión de nuevo.')
      }
      if (!response.ok) throw new Error(await getErrorMessage(response))
      setPage(await response.json() as ReservaPage)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudieron cargar las reservas.')
    } finally {
      setLoading(false)
    }
  }, [appliedRange, pageNumber, token])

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

  async function exportFilteredReservations() {
    if (!appliedRange || !page || page.totalElements === 0 || exportingPdf) return

    setExportingPdf(true)
    setError('')
    try {
      const fetchExportPage = async (pageIndex: number) => {
        const params = new URLSearchParams({
          page: String(pageIndex),
          size: String(EXPORT_PAGE_SIZE),
          sort: 'fecha,asc',
          fechaInicio: appliedRange.fechaInicio,
          fechaFin: appliedRange.fechaFin,
        })
        const response = await fetch(`${API_BASE_URL}/api/admin/reservas?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem(TOKEN_STORAGE_KEY)
          setToken('')
          throw new Error('La sesión ha caducado. Inicia sesión de nuevo.')
        }
        if (!response.ok) throw new Error(await getErrorMessage(response))
        return await response.json() as ReservaPage
      }

      const firstPage = await fetchExportPage(0)
      const allReservations = [...firstPage.content]
      for (let batchStart = 1; batchStart < firstPage.totalPages; batchStart += 5) {
        const batchEnd = Math.min(batchStart + 5, firstPage.totalPages)
        const remainingPages = await Promise.all(
          Array.from({ length: batchEnd - batchStart }, (_, index) => fetchExportPage(batchStart + index)),
        )
        remainingPages.forEach((result) => allReservations.push(...result.content))
      }

      const pdfElement = createPdfDocument(appliedRange, allReservations)
      document.body.appendChild(pdfElement)
      const filename = `reservas-${appliedRange.fechaInicio}-a-${appliedRange.fechaFin}.pdf`
      try {
        const { default: html2pdf } = await import('html2pdf.js')
        await html2pdf().set({
          margin: [8, 8, 8, 8],
          filename,
          image: { type: 'jpeg', quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
          enableLinks: true,
        }).from(pdfElement).save()
      } finally {
        pdfElement.remove()
      }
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
            {page && <span>{page.totalElements} {page.totalElements === 1 ? 'reserva' : 'reservas'}</span>}
            <button
              className="admin-primary-button"
              type="button"
              onClick={() => void exportFilteredReservations()}
              disabled={!appliedRange || !page || page.totalElements === 0 || loading || exportingPdf}
              title={!appliedRange ? 'Aplica un intervalo de fechas para generar el PDF' : undefined}
            >
              {exportingPdf ? 'Generando PDF…' : 'Descargar PDF'}
            </button>
          </div>
        </div>
        {loading && <p className="admin-empty-state">Cargando reservas…</p>}
        {!loading && page && page.content.length === 0 && <p className="admin-empty-state">No hay reservas para mostrar.</p>}
        {!loading && page && page.content.length > 0 && (
          <div className="reservations-table-wrap">
            <table className="reservations-table">
              <thead>
                <tr><th>Nombre</th><th>Fecha</th><th>Hora</th><th>Email</th><th>Teléfono</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {page.content.map((reserva) => (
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
        {page && page.totalPages > 1 && (
          <nav className="admin-pagination" aria-label="Paginación de reservas">
            <button className="admin-secondary-button" type="button" onClick={() => setPageNumber((current) => Math.max(0, current - 1))} disabled={page.number === 0 || loading}>Anterior</button>
            <span>Página {page.number + 1} de {page.totalPages}</span>
            <button className="admin-secondary-button" type="button" onClick={() => setPageNumber((current) => current + 1)} disabled={page.number + 1 >= page.totalPages || loading}>Siguiente</button>
          </nav>
        )}
      </section>
    </main>
  )
}

export default AdminReservasPage
