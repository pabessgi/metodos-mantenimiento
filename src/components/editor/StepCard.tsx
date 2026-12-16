import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Copy, Image as ImageIcon, Trash2 } from 'lucide-react'
import type { PhotoRef, Step } from '../../types'
import { AutoTextarea, Field, TextInput } from '../ui/Field'
import { PhotoManager } from './PhotoManager'

export type StepUpdater = (stepId: string, fn: (s: Step) => Step) => void

interface Props {
  step: Step
  index: number
  total: number
  methodId: string
  autoFocus: boolean
  showErrors: boolean
  collapsed: boolean
  onToggle(stepId: string): void
  onUpdate: StepUpdater
  onMove(stepId: string, dir: -1 | 1): void
  onDuplicate(stepId: string): void
  onDelete(stepId: string): void
}

export const StepCard = memo(function StepCard({
  step,
  index,
  total,
  methodId,
  autoFocus,
  showErrors,
  collapsed,
  onToggle,
  onUpdate,
  onMove,
  onDuplicate,
  onDelete,
}: Props) {
  const rootRef = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const [flash, setFlash] = useState(false)
  const number = index + 1

  useEffect(() => {
    if (!autoFocus) return
    rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setFlash(true)
    const t1 = window.setTimeout(() => titleRef.current?.focus({ preventScroll: true }), 350)
    const t2 = window.setTimeout(() => setFlash(false), 1200)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [autoFocus])

  const set = (patch: Partial<Step>) => onUpdate(step.id, (s) => ({ ...s, ...patch }))
  const setPhotos = useCallback(
    (fn: (prev: PhotoRef[]) => PhotoRef[]) => onUpdate(step.id, (s) => ({ ...s, photos: fn(s.photos) })),
    [onUpdate, step.id],
  )

  const titleError = showErrors && !step.title.trim()
  return (
    <article ref={rootRef} className={`step-card ${flash ? 'step-flash' : ''} ${titleError ? 'step-invalid' : ''}`} id={`step-${step.id}`}>
      <header className="step-head">
        <button type="button" className="step-head-main" onClick={() => onToggle(step.id)} aria-expanded={!collapsed}>
          <span className="step-num">
            PASO <strong>{number}</strong>
          </span>
          <span className="step-head-title">
            {step.title || <em>Sin título</em>}
            {step.photos.length > 0 && (
              <small>
                <ImageIcon size={14} /> {step.photos.length}
              </small>
            )}
          </span>
          {collapsed ? <ChevronDown size={22} /> : <ChevronUp size={22} />}
        </button>
        <div className="step-tools">
          <button type="button" className="icon-btn" onClick={() => onMove(step.id, -1)} disabled={index === 0} aria-label="Subir paso" title="Subir paso">
            <ArrowUp size={20} />
          </button>
          <button type="button" className="icon-btn" onClick={() => onMove(step.id, 1)} disabled={index === total - 1} aria-label="Bajar paso" title="Bajar paso">
            <ArrowDown size={20} />
          </button>
          <button type="button" className="icon-btn" onClick={() => onDuplicate(step.id)} aria-label="Duplicar paso" title="Duplicar paso">
            <Copy size={20} />
          </button>
          <button type="button" className="icon-btn icon-danger" onClick={() => onDelete(step.id)} aria-label="Eliminar paso" title="Eliminar paso">
            <Trash2 size={20} />
          </button>
        </div>
      </header>

      {!collapsed && (
        <div className="step-body">
          <Field label="Título del paso" required error={titleError && 'Indique el título del paso'} htmlFor={`st-${step.id}`}>
            <TextInput
              ref={titleRef}
              id={`st-${step.id}`}
              value={step.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder="Ej.: Desconexión y consignación del equipo"
            />
          </Field>
          <Field label="Descripción detallada del trabajo" htmlFor={`sd-${step.id}`}>
            <AutoTextarea
              id={`sd-${step.id}`}
              value={step.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="Explique qué debe hacer el operario en este paso…"
            />
          </Field>
          <Field label="Observaciones" htmlFor={`so-${step.id}`}>
            <AutoTextarea
              id={`so-${step.id}`}
              minRows={2}
              value={step.observations}
              onChange={(e) => set({ observations: e.target.value })}
              placeholder="Advertencias, valores de referencia, pares de apriete…"
            />
          </Field>
          <PhotoManager methodId={methodId} stepNumber={number} photos={step.photos} onChange={setPhotos} />
        </div>
      )}
    </article>
  )
})
