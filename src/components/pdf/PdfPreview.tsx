import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Download, ExternalLink, FileText, Pencil, RefreshCw, Share2 } from 'lucide-react'
import type { WorkMethod } from '../../types'
import type { PdfResult } from '../../pdf/generatePdf'
import { getMethod } from '../../storage/db'
import { navigate } from '../../hooks/useHashRoute'
import { canShareFiles, downloadBlob, shareFile } from '../../utils/download'
import { formatBytes } from '../../utils/format'
import { AppHeader } from '../ui/AppHeader'
import { useUI } from '../ui/UIProvider'

type Phase = 'loading' | 'ready' | 'error' | 'notfound'

export function PdfPreview({ id }: { id: string }) {
  const { toast } = useUI()
  const [method, setMethod] = useState<WorkMethod | null>(null)
  const [result, setResult] = useState<PdfResult | null>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  const [progress, setProgress] = useState('Preparando…')
  const [version, setVersion] = useState(0)
  const [fallback, setFallback] = useState(false)
  const [rendering, setRendering] = useState(false)
  const pagesRef = useRef<HTMLDivElement>(null)
  const shareSupported = useMemo(() => canShareFiles(), [])

  // Generación del PDF (se repite al pulsar «Regenerar»)
  useEffect(() => {
    let alive = true
    ;(async () => {
      setPhase('loading')
      setResult(null)
      setProgress('Leyendo el método…')
      const m = await getMethod(id)
      if (!alive) return
      if (!m) {
        setPhase('notfound')
        return
      }
      setMethod(m)
      try {
        const { generateMethodPdf } = await import('../../pdf/generatePdf')
        const r = await generateMethodPdf(m, (msg) => alive && setProgress(msg))
        if (!alive) return
        setResult(r)
        setPhase('ready')
      } catch (e) {
        console.error(e)
        if (alive) setPhase('error')
      }
    })()
    return () => {
      alive = false
    }
  }, [id, version])

  // Vista previa página a página
  useEffect(() => {
    const container = pagesRef.current
    if (!result || !container) return
    let cancelled = false
    // Cada renderizado usa su propio contenedor: al cancelar se elimina entero.
    const host = document.createElement('div')
    container.appendChild(host)
    setFallback(false)
    setRendering(true)
    import('../../pdf/renderPreview')
      .then(({ renderPdfPages }) => renderPdfPages(result.blob, host, () => cancelled))
      .catch((e) => {
        console.warn('Vista previa con pdf.js no disponible', e)
        if (!cancelled) setFallback(true)
      })
      .finally(() => !cancelled && setRendering(false))
    return () => {
      cancelled = true
      host.remove()
    }
  }, [result])

  const objectUrl = useMemo(() => (result ? URL.createObjectURL(result.blob) : null), [result])
  useEffect(() => () => void (objectUrl && URL.revokeObjectURL(objectUrl)), [objectUrl])

  const handleDownload = () => {
    if (!result) return
    downloadBlob(result.blob, result.filename)
    toast('PDF descargado', 'success')
  }

  const handleShare = async () => {
    if (!result) return
    try {
      await shareFile(result.blob, result.filename, method?.title || 'Método de trabajo')
    } catch (e) {
      console.error(e)
      toast('No se pudo compartir. Se descargará el archivo.', 'error')
      downloadBlob(result.blob, result.filename)
    }
  }

  const regenerate = () => {
    setVersion((v) => v + 1)
    toast('Regenerando PDF con los últimos cambios…')
  }

  return (
    <div className="page pdf-page-view">
      <AppHeader
        title="Vista previa del PDF"
        subtitle={method?.title || ''}
        left={
          <button className="icon-btn icon-btn-light" onClick={() => navigate(`/metodo/${id}`)} aria-label="Volver al editor">
            <ArrowLeft size={24} />
          </button>
        }
      />

      <div className="pdf-toolbar">
        <div className="container pdf-toolbar-inner">
          <div className="pdf-info">
            <FileText size={20} />
            {result ? (
              <span>
                <strong>{result.filename}</strong>
                <small>
                  {result.pages} página(s) · {formatBytes(result.blob.size)}
                </small>
              </span>
            ) : (
              <span>Generando…</span>
            )}
          </div>
          <div className="pdf-actions">
            <button className="btn btn-primary" onClick={handleDownload} disabled={!result}>
              <Download size={20} /> Descargar
            </button>
            {shareSupported && (
              <button className="btn btn-navy" onClick={handleShare} disabled={!result}>
                <Share2 size={20} /> Compartir
              </button>
            )}
            <button className="btn btn-outline" onClick={regenerate} disabled={phase === 'loading'}>
              <RefreshCw size={20} /> Regenerar
            </button>
            <button className="btn btn-outline" onClick={() => navigate(`/metodo/${id}`)}>
              <Pencil size={20} /> Editar
            </button>
          </div>
        </div>
      </div>

      <main className="container pdf-main">
        {phase === 'loading' && (
          <div className="center-block">
            <div className="spinner" />
            <p>{progress}</p>
          </div>
        )}
        {phase === 'notfound' && (
          <div className="empty">
            <h3>El método no existe.</h3>
            <button className="btn btn-primary" onClick={() => navigate('/')}>
              Volver al inicio
            </button>
          </div>
        )}
        {phase === 'error' && (
          <div className="empty">
            <h3>No se pudo generar el PDF.</h3>
            <p>Compruebe las fotografías del método e inténtelo de nuevo.</p>
            <button className="btn btn-primary" onClick={regenerate}>
              <RefreshCw size={18} /> Reintentar
            </button>
          </div>
        )}
        {phase === 'ready' && rendering && <p className="muted center-text">Cargando vista previa…</p>}
        {phase === 'ready' && fallback && objectUrl && (
          <div className="pdf-fallback">
            <iframe src={objectUrl} title="Vista previa del PDF" />
            <a className="btn btn-outline" href={objectUrl} target="_blank" rel="noopener">
              <ExternalLink size={18} /> Abrir PDF en una pestaña nueva
            </a>
          </div>
        )}
        <div ref={pagesRef} className="pdf-pages" hidden={phase !== 'ready' || fallback} />
      </main>
    </div>
  )
}
