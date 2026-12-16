import { useCallback, useState } from 'react'
import { ChevronsDownUp, ChevronsUpDown, ListOrdered, Plus } from 'lucide-react'
import type { Step } from '../../types'
import { StepCard, type StepUpdater } from './StepCard'

interface Props {
  methodId: string
  steps: Step[]
  focusStepId: string | null
  showErrors: boolean
  onAdd(): void
  onUpdate: StepUpdater
  onMove(stepId: string, dir: -1 | 1): void
  onDuplicate(stepId: string): void
  onDelete(stepId: string): void
}

export function StepsEditor({ methodId, steps, focusStepId, showErrors, onAdd, onUpdate, onMove, onDuplicate, onDelete }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const toggle = useCallback(
    (id: string) =>
      setCollapsed((prev) => {
        const next = new Set(prev)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      }),
    [],
  )
  const allCollapsed = steps.length > 0 && steps.every((s) => collapsed.has(s.id))

  return (
    <section className="section steps-section" id="sec-pasos">
      <div className="steps-head">
        <h2 className="section-title">
          <ListOrdered size={22} /> Desarrollo del procedimiento <span className="count-badge">{steps.length}</span>
        </h2>
        {steps.length > 1 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(steps.map((s) => s.id)))}
          >
            {allCollapsed ? <ChevronsUpDown size={18} /> : <ChevronsDownUp size={18} />}
            {allCollapsed ? 'Expandir todos' : 'Contraer todos'}
          </button>
        )}
      </div>

      {steps.length === 0 && <p className="muted">El procedimiento aún no tiene pasos.</p>}

      <div className="steps-list">
        {steps.map((s, i) => (
          <StepCard
            key={s.id}
            step={s}
            index={i}
            total={steps.length}
            methodId={methodId}
            autoFocus={focusStepId === s.id}
            showErrors={showErrors}
            collapsed={collapsed.has(s.id) && focusStepId !== s.id}
            onToggle={toggle}
            onUpdate={onUpdate}
            onMove={onMove}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        ))}
      </div>

      <button type="button" className="add-step" onClick={onAdd}>
        <Plus size={26} strokeWidth={3} /> AÑADIR NUEVO PASO
      </button>
    </section>
  )
}
