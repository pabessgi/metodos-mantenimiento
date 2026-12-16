import { ClipboardList } from 'lucide-react'
import type { WorkMethod } from '../../types'
import { Field, TextInput } from '../ui/Field'

export type SetField = <K extends keyof WorkMethod>(key: K, value: WorkMethod[K]) => void

interface Props {
  method: WorkMethod
  setField: SetField
  showErrors: boolean
}

export function GeneralDataForm({ method: m, setField, showErrors }: Props) {
  const err = (v: string, msg: string) => showErrors && !v.trim() && msg
  return (
    <section className="card section" id="sec-general">
      <h2 className="section-title">
        <ClipboardList size={22} /> Datos generales
      </h2>
      <div className="grid-form">
        <Field label="Título del procedimiento" required error={err(m.title, 'Indique el título')} className="span-2" htmlFor="f-title">
          <TextInput
            id="f-title"
            value={m.title}
            onChange={(e) => setField('title', e.target.value)}
            placeholder="Ej.: Sustitución de rodamientos del motor principal"
          />
        </Field>
        <Field label="Código del documento" htmlFor="f-code">
          <TextInput id="f-code" value={m.code} onChange={(e) => setField('code', e.target.value)} placeholder="Ej.: MT-MEC-012" />
        </Field>
        <Field label="Revisión del documento" htmlFor="f-rev">
          <TextInput id="f-rev" value={m.revision} onChange={(e) => setField('revision', e.target.value)} placeholder="00" />
        </Field>
        <Field label="Departamento" htmlFor="f-dep">
          <TextInput id="f-dep" value={m.department} onChange={(e) => setField('department', e.target.value)} placeholder="Mantenimiento mecánico" />
        </Field>
        <Field label="Máquina o instalación" required error={err(m.machine, 'Indique la máquina o instalación')} htmlFor="f-machine">
          <TextInput id="f-machine" value={m.machine} onChange={(e) => setField('machine', e.target.value)} placeholder="Ej.: Compresor C-02" />
        </Field>
        <Field label="Ubicación" htmlFor="f-loc">
          <TextInput id="f-loc" value={m.location} onChange={(e) => setField('location', e.target.value)} placeholder="Ej.: Nave 2 – Sala de compresores" />
        </Field>
        <Field label="Responsable" required error={err(m.responsible, 'Indique el responsable')} htmlFor="f-resp">
          <TextInput id="f-resp" value={m.responsible} onChange={(e) => setField('responsible', e.target.value)} placeholder="Nombre y apellidos" />
        </Field>
        <Field label="Fecha" required error={err(m.date, 'Indique la fecha')} htmlFor="f-date">
          <TextInput id="f-date" type="date" value={m.date} onChange={(e) => setField('date', e.target.value)} />
        </Field>
      </div>
    </section>
  )
}
