import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, Check, CloudUpload, Eye, FileDown, Loader2 } from 'lucide-react'
import type { SaveStatus, Step, WorkMethod } from '../../types'
import { copyImage, deleteImages, getMethod, saveMethod } from '../../storage/db'
import { createEmptyStep, validateMethod } from '../../storage/model'
import { navigate } from '../../hooks/useHashRoute'
import { releaseImageUrl } from '../../hooks/useImageUrl'
import { uid } from '../../utils/id'
import { AppHeader } from '../ui/AppHeader'
import { useUI } from '../ui/UIProvider'
import { GeneralDataForm, type SetField } from './GeneralDataForm'
import { WorkInfoForm } from './WorkInfoForm'
import { StepsEditor } from './StepsEditor'

const AUTOSAVE_DELAY = 700

export function MethodEditor({ id }: { id: string }) {
  const { toast, confirm } = useUI()
  const [method, setMethod] = useState<WorkMethod | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [showErrors, setShowErrors] = useState(false)
  const [focusStepId, setFocusStepId] = useState<string | null>(null)

  const dirty = useRef(false)
  const latest = useRef<WorkMethod | null>(null)
  const timer = useRef<number | undefined>(undefined)

  /* ------------------------------ Carga ------------------------------ */
  useEffect(() => {
    let alive = true
    getMethod(id).then((m) => {
      if (!alive) return
      if (!m) setNotFound(true)
      else {
        latest.current = m
        setMethod(m)
      }
    })
    return () => {
      alive = false
    }
  }, [id])

  // El enfoque automático de un paso nuevo solo dura un instante.
  useEffect(() => {
    if (!focusStepId) return
    const t = window.setTimeout(() => setFocusStepId(null), 1500)
    return () => window.clearTimeout(t)
  }, [focusStepId])

  /* ------------------------- Guardado automático ------------------------- */
  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    if (!dirty.current || !latest.current) return
    dirty.current = false
    setStatus('saving')
    try {
      await saveMethod(latest.current)
      setStatus(dirty.current ? 'pending' : 'saved')
    } catch (e) {
      console.error(e)
      dirty.current = true
      setStatus('error')
      timer.current = window.setTimeout(() => void flush(), 3000) // reintento
    }
  }, [])

  useEffect(() => {
    if (!method) return
    latest.current = method
    if (!dirty.current) return
    setStatus('pending')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), AUTOSAVE_DELAY)
  }, [method, flush])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    const onPageHide = () => void flush()
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        void flush()
        e.preventDefault()
        e.returnValue = ''
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('beforeunload', onBeforeUnload)
      void flush() // al salir del editor (navegación interna)
    }
  }, [flush])

  /* ---------------------------- Actualización ---------------------------- */
  const update = useCallback((fn: (m: WorkMethod) => WorkMethod) => {
    dirty.current = true
    setMethod((prev) => (prev ? fn(prev) : prev))
  }, [])

  const setField: SetField = useCallback((key, value) => update((m) => ({ ...m, [key]: value })), [update])

  const updateStep = useCallback(
    (stepId: string, fn: (s: Step) => Step) =>
      update((m) => ({ ...m, steps: m.steps.map((s) => (s.id === stepId ? fn(s) : s)) })),
    [update],
  )

  const addStep = useCallback(() => {
    const s = createEmptyStep()
    update((m) => ({ ...m, steps: [...m.steps, s] }))
    setFocusStepId(s.id)
  }, [update])

  const moveStep = useCallback(
    (stepId: string, dir: -1 | 1) =>
      update((m) => {
        const i = m.steps.findIndex((s) => s.id === stepId)
        const j = i + dir
        if (i < 0 || j < 0 || j >= m.steps.length) return m
        const steps = [...m.steps]
        ;[steps[i], steps[j]] = [steps[j], steps[i]]
        return { ...m, steps }
      }),
    [update],
  )

  const duplicateStep = useCallback(
    async (stepId: string) => {
      const m = latest.current
      const src = m?.steps.find((s) => s.id === stepId)
      if (!m || !src) return
      const photos = []
      for (const p of src.photos) {
        const nid = await copyImage(p.id, m.id)
        if (nid) photos.push({ ...p, id: nid })
      }
      const copy: Step = { ...src, id: uid(), title: src.title ? `${src.title} (copia)` : '', photos }
      update((cur) => {
        const i = cur.steps.findIndex((s) => s.id === stepId)
        const steps = [...cur.steps]
        steps.splice(i < 0 ? steps.length : i + 1, 0, copy)
        return { ...cur, steps }
      })
      setFocusStepId(copy.id)
      toast('Paso duplicado', 'success')
    },
    [update, toast],
  )

  const deleteStep = useCallback(
    async (stepId: string) => {
      const m = latest.current
      const idx = m?.steps.findIndex((s) => s.id === stepId) ?? -1
      if (!m || idx < 0) return
      const s = m.steps[idx]
      const ok = await confirm({
        title: `¿Eliminar el paso ${idx + 1}?`,
        message: (
          <p>
            Se eliminará «{s.title || 'Sin título'}»
            {s.photos.length ? ` y sus ${s.photos.length} fotografía(s)` : ''}. Los pasos siguientes se renumerarán.
          </p>
        ),
        confirmText: 'Eliminar paso',
        danger: true,
      })
      if (!ok) return
      update((cur) => ({ ...cur, steps: cur.steps.filter((x) => x.id !== stepId) }))
      const ids = s.photos.map((p) => p.id)
      await deleteImages(ids)
      ids.forEach(releaseImageUrl)
      toast('Paso eliminado', 'success')
    },
    [update, confirm, toast],
  )

  /* ------------------------------- Acciones ------------------------------- */
  const goBack = async () => {
    await flush()
    navigate('/')
  }

  const generatePdf = async () => {
    const m = latest.current
    if (!m) return
    const issues = validateMethod(m)
    if (issues.length) {
      setShowErrors(true)
      const ok = await confirm({
        title: 'Revise el método antes de generar el PDF',
        message: (
          <ul className="issue-list">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        ),
        confirmText: 'Generar igualmente',
        cancelText: 'Corregir',
      })
      if (!ok) {
        window.setTimeout(
          () => document.querySelector('.field-invalid, .step-invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
          60,
        )
        return
      }
    }
    await flush()
    navigate(`/pdf/${m.id}`)
  }

  const scrollTo = (sectionId: string) => document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  if (notFound) {
    return (
      <div className="page">
        <AppHeader title="Método no encontrado" />
        <main className="container">
          <div className="empty">
            <h3>El método solicitado no existe o ha sido eliminado.</h3>
            <button className="btn btn-primary btn-lg" onClick={() => navigate('/')}>
              Volver al inicio
            </button>
          </div>
        </main>
      </div>
    )
  }

  if (!method) {
    return (
      <div className="page center-page">
        <div className="spinner" />
      </div>
    )
  }

  return (
    <div className="page">
      <AppHeader
        title={method.title || 'Nuevo método de trabajo'}
        subtitle={[method.code, method.machine].filter(Boolean).join(' · ') || 'Editor de método de trabajo'}
        left={
          <button className="icon-btn icon-btn-light" onClick={goBack} aria-label="Volver al inicio">
            <ArrowLeft size={24} />
          </button>
        }
        right={<SaveIndicator status={status} />}
      />

      <nav className="section-nav" aria-label="Secciones">
        <button onClick={() => scrollTo('sec-general')}>Datos</button>
        <button onClick={() => scrollTo('sec-info')}>Información</button>
        <button onClick={() => scrollTo('sec-pasos')}>Pasos ({method.steps.length})</button>
        <button className="nav-pdf" onClick={() => scrollTo('sec-pdf')}>
          PDF
        </button>
      </nav>

      <main className="container editor">
        <GeneralDataForm method={method} setField={setField} showErrors={showErrors} />
        <WorkInfoForm method={method} setField={setField} />
        <StepsEditor
          methodId={method.id}
          steps={method.steps}
          focusStepId={focusStepId}
          showErrors={showErrors}
          onAdd={addStep}
          onUpdate={updateStep}
          onMove={moveStep}
          onDuplicate={duplicateStep}
          onDelete={deleteStep}
        />

        <section className="card section pdf-section" id="sec-pdf">
          <p className="muted">
            Los cambios se guardan automáticamente en este dispositivo. Cuando termine, genere el documento PDF.
          </p>
          <button className="btn btn-primary btn-xl" onClick={generatePdf}>
            <FileDown size={28} /> GENERAR PDF
          </button>
          <button className="btn btn-ghost" onClick={goBack}>
            <ArrowLeft size={18} /> Volver a mis métodos
          </button>
        </section>
      </main>

      <div className="fab-bar">
        <button className="btn btn-outline btn-fab" onClick={addStep}>
          + Paso
        </button>
        <button className="btn btn-primary btn-fab" onClick={generatePdf}>
          <Eye size={20} /> PDF
        </button>
      </div>
    </div>
  )
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  const map = {
    saved: { icon: <Check size={16} />, text: 'Guardado', cls: 'ok' },
    pending: { icon: <CloudUpload size={16} />, text: 'Cambios pendientes', cls: 'pending' },
    saving: { icon: <Loader2 size={16} className="spin" />, text: 'Guardando…', cls: 'pending' },
    error: { icon: <AlertCircle size={16} />, text: 'Error al guardar', cls: 'error' },
  } as const
  const s = map[status]
  return (
    <span className={`save-pill save-${s.cls}`} role="status" aria-live="polite">
      {s.icon}
      <span className="save-text">{s.text}</span>
    </span>
  )
}
