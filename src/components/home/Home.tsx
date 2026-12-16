import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Copy,
  Database,
  Download,
  FilePlus2,
  FileText,
  FolderOpen,
  Pencil,
  Search,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { WorkMethod } from '../../types'
import { cleanupOrphanImages, deleteMethod, duplicateMethod, listMethods, saveMethod } from '../../storage/db'
import { applyBackup, exportBackup, readBackup } from '../../storage/backup'
import { countPhotos, createEmptyMethod } from '../../storage/model'
import { navigate } from '../../hooks/useHashRoute'
import { releaseImageUrl } from '../../hooks/useImageUrl'
import { useInstallPrompt } from '../../hooks/useInstallPrompt'
import { formatBytes, formatDate, formatDateTime, normalize } from '../../utils/format'
import { downloadBlob } from '../../utils/download'
import { AppHeader } from '../ui/AppHeader'
import { useUI } from '../ui/UIProvider'

export function Home() {
  const { toast, confirm } = useUI()
  const [methods, setMethods] = useState<WorkMethod[] | null>(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [usage, setUsage] = useState<string>('')
  const importRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLElement>(null)
  const install = useInstallPrompt()

  const reload = useCallback(async () => {
    setMethods(await listMethods())
    navigator.storage
      ?.estimate?.()
      .then((e) => setUsage(e.usage != null ? formatBytes(e.usage) : ''))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    reload()
      .then(() => cleanupOrphanImages())
      .then((ids) => ids.forEach(releaseImageUrl))
      .catch((e) => console.error(e))
  }, [reload])

  const filtered = useMemo(() => {
    if (!methods) return []
    const q = normalize(query.trim())
    if (!q) return methods
    return methods.filter((m) =>
      [m.title, m.machine, m.location, m.code, m.department, m.responsible].some((v) => normalize(v).includes(q)),
    )
  }, [methods, query])

  async function handleNew() {
    const m = createEmptyMethod()
    await saveMethod(m)
    navigate(`/metodo/${m.id}`)
  }

  async function handleDuplicate(m: WorkMethod) {
    setBusy('Duplicando método…')
    try {
      const copy = await duplicateMethod(m.id)
      toast(`Creada la copia «${copy.title}»`, 'success')
      await reload()
    } catch (e) {
      console.error(e)
      toast('No se pudo duplicar el método', 'error')
    } finally {
      setBusy(null)
    }
  }

  async function handleDelete(m: WorkMethod) {
    const ok = await confirm({
      title: '¿Eliminar este método de trabajo?',
      message: (
        <p>
          Se eliminará <strong>«{m.title || 'Sin título'}»</strong> con sus {m.steps.length} paso(s) y {countPhotos(m)}{' '}
          fotografía(s). Esta acción no se puede deshacer.
        </p>
      ),
      confirmText: 'Eliminar',
      danger: true,
    })
    if (!ok) return
    try {
      const ids = await deleteMethod(m.id)
      ids.forEach(releaseImageUrl)
      toast('Método eliminado', 'success')
      await reload()
    } catch (e) {
      console.error(e)
      toast('No se pudo eliminar el método', 'error')
    }
  }

  async function handleExport() {
    setBusy('Preparando copia de seguridad…')
    try {
      const { blob, filename, methods: n, images } = await exportBackup()
      downloadBlob(blob, filename)
      toast(`Copia exportada: ${n} método(s), ${images} foto(s)`, 'success')
    } catch (e) {
      console.error(e)
      toast('No se pudo exportar la copia de seguridad', 'error')
    } finally {
      setBusy(null)
    }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      setBusy('Leyendo copia de seguridad…')
      const backup = await readBackup(file)
      setBusy(null)
      const ok = await confirm({
        title: 'Importar copia de seguridad',
        message: (
          <p>
            Se importarán <strong>{backup.methods.length} método(s)</strong> y {backup.images.length} fotografía(s). Los
            métodos que ya existan con el mismo identificador se sustituirán por los de la copia.
          </p>
        ),
        confirmText: 'Importar',
      })
      if (!ok) return
      setBusy('Importando…')
      await applyBackup(backup)
      backup.images.forEach((i) => releaseImageUrl(i.id))
      toast(`Importados ${backup.methods.length} método(s)`, 'success')
      await reload()
    } catch (err) {
      console.error(err)
      toast(err instanceof Error ? err.message : 'No se pudo importar la copia', 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="page">
      <AppHeader
        title="Métodos de Trabajo"
        subtitle="Mantenimiento industrial"
        right={
          install.canInstall ? (
            <button className="btn btn-primary btn-sm" onClick={() => install.promptInstall()}>
              <Smartphone size={18} /> Instalar
            </button>
          ) : null
        }
      />

      <main className="container">
        <section className="hero-actions">
          <button className="action-tile action-primary" onClick={handleNew}>
            <FilePlus2 size={34} />
            <span className="action-title">Nuevo método de trabajo</span>
            <span className="action-sub">Crear procedimiento con pasos y fotos</span>
          </button>
          <button className="action-tile" onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth' })}>
            <FolderOpen size={30} />
            <span className="action-title">Mis métodos</span>
            <span className="action-sub">{methods ? `${methods.length} guardado(s)` : 'Cargando…'}</span>
          </button>
          <button className="action-tile" onClick={handleExport} disabled={!methods?.length}>
            <Download size={30} />
            <span className="action-title">Exportar copia</span>
            <span className="action-sub">Copia de seguridad (.json)</span>
          </button>
          <button className="action-tile" onClick={() => importRef.current?.click()}>
            <Upload size={30} />
            <span className="action-title">Importar copia</span>
            <span className="action-sub">Restaurar desde archivo</span>
          </button>
          <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={handleImport} />
        </section>

        {install.showIOSHint && (
          <p className="ios-hint">
            <Smartphone size={18} /> Para instalar en iPhone/iPad: pulse <strong>Compartir</strong> y después{' '}
            <strong>«Añadir a pantalla de inicio»</strong>.
          </p>
        )}

        <section ref={listRef} className="list-section" aria-labelledby="list-title">
          <div className="list-head">
            <h2 id="list-title">Mis métodos de trabajo</h2>
            <div className="search">
              <Search size={20} className="search-icon" />
              <input
                type="search"
                className="input search-input"
                placeholder="Buscar por título, máquina o instalación…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Buscar métodos"
              />
              {query && (
                <button className="search-clear" onClick={() => setQuery('')} aria-label="Limpiar búsqueda">
                  <X size={18} />
                </button>
              )}
            </div>
          </div>

          {methods === null ? (
            <p className="muted">Cargando métodos…</p>
          ) : methods.length === 0 ? (
            <div className="empty">
              <FileText size={48} />
              <h3>Todavía no hay métodos de trabajo</h3>
              <p>Cree el primero para documentar un procedimiento de mantenimiento paso a paso.</p>
              <button className="btn btn-primary btn-lg" onClick={handleNew}>
                <FilePlus2 size={20} /> Nuevo método de trabajo
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="muted">Ningún método coincide con «{query}».</p>
          ) : (
            <div className="cards">
              {filtered.map((m) => (
                <article key={m.id} className="method-card">
                  <button className="method-card-main" onClick={() => navigate(`/metodo/${m.id}`)}>
                    <div className="method-card-top">
                      <span className="code-chip">{m.code || 'SIN CÓDIGO'}</span>
                      <span className="rev">Rev. {m.revision || '—'}</span>
                    </div>
                    <h3>{m.title || 'Sin título'}</h3>
                    <dl className="method-meta">
                      <div>
                        <dt>Equipo</dt>
                        <dd>{m.machine || '—'}</dd>
                      </div>
                      <div>
                        <dt>Fecha</dt>
                        <dd>{formatDate(m.date) || '—'}</dd>
                      </div>
                      {m.location && (
                        <div>
                          <dt>Ubicación</dt>
                          <dd>{m.location}</dd>
                        </div>
                      )}
                    </dl>
                    <div className="method-stats">
                      <span>{m.steps.length} paso(s)</span>
                      <span>{countPhotos(m)} foto(s)</span>
                      <span className="muted">Modificado {formatDateTime(m.updatedAt)}</span>
                    </div>
                  </button>
                  <div className="method-actions">
                    <button className="btn btn-navy btn-sm" onClick={() => navigate(`/metodo/${m.id}`)}>
                      <Pencil size={17} /> Editar
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => navigate(`/pdf/${m.id}`)}>
                      <FileText size={17} /> PDF
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => handleDuplicate(m)} title="Duplicar como plantilla">
                      <Copy size={17} /> Duplicar
                    </button>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(m)}>
                      <Trash2 size={17} /> Eliminar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="home-footer">
          <Database size={16} /> Datos guardados solo en este dispositivo{usage ? ` · ${usage} usados` : ''}. Exporte copias de
          seguridad periódicamente.
        </footer>
      </main>

      {busy && (
        <div className="busy-overlay" role="status">
          <div className="spinner" />
          <p>{busy}</p>
        </div>
      )}
    </div>
  )
}
