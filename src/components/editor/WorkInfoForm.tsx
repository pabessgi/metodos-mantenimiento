import { HardHat, ShieldAlert, Wrench, FileText } from 'lucide-react'
import type { WorkMethod } from '../../types'
import { AutoTextarea, Field, QuickChips } from '../ui/Field'
import type { SetField } from './GeneralDataForm'

const PPE_OPTIONS = [
  'Casco de seguridad',
  'Gafas de protección',
  'Pantalla facial',
  'Guantes de protección mecánica',
  'Guantes dieléctricos',
  'Calzado de seguridad',
  'Protección auditiva',
  'Ropa de trabajo',
  'Chaleco de alta visibilidad',
  'Arnés anticaídas',
  'Mascarilla FFP2',
  'Ropa ignífuga',
]

const RISK_OPTIONS = [
  'Atrapamiento por elementos móviles',
  'Contacto eléctrico',
  'Caída a distinto nivel',
  'Caída de objetos',
  'Cortes y golpes',
  'Quemaduras / contactos térmicos',
  'Proyección de partículas',
  'Sobreesfuerzos',
  'Exposición a ruido',
  'Exposición a productos químicos',
  'Energía residual (presión, resortes)',
]

const MEASURE_OPTIONS = [
  'Consignación del equipo (bloqueo y etiquetado LOTO)',
  'Verificar ausencia de tensión',
  'Purgar presiones y energías residuales',
  'Señalizar y delimitar la zona de trabajo',
  'Uso obligatorio de los EPI indicados',
  'Permiso de trabajo autorizado',
  'Utilizar herramientas en buen estado',
  'Mantener orden y limpieza',
]

const LIST_HINT = 'Escriba un elemento por línea.'

interface Props {
  method: WorkMethod
  setField: SetField
}

export function WorkInfoForm({ method: m, setField }: Props) {
  return (
    <section className="card section" id="sec-info">
      <h2 className="section-title">
        <FileText size={22} /> Información del trabajo
      </h2>
      <div className="grid-form">
        <Field label="Objetivo del mantenimiento" className="span-2" htmlFor="f-obj">
          <AutoTextarea
            id="f-obj"
            minRows={2}
            value={m.objective}
            onChange={(e) => setField('objective', e.target.value)}
            placeholder="¿Qué se pretende conseguir con este trabajo?"
          />
        </Field>
        <Field label="Descripción general" className="span-2" htmlFor="f-desc">
          <AutoTextarea
            id="f-desc"
            value={m.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="Descripción general del mantenimiento, alcance, frecuencia…"
          />
        </Field>
      </div>

      <h3 className="subsection-title">
        <Wrench size={19} /> Materiales y herramientas
      </h3>
      <div className="grid-form">
        <Field label="Materiales necesarios" hint={LIST_HINT} htmlFor="f-mat">
          <AutoTextarea
            id="f-mat"
            value={m.materials}
            onChange={(e) => setField('materials', e.target.value)}
            placeholder={'Rodamiento 6205-2RS (x2)\nGrasa de litio'}
          />
        </Field>
        <Field label="Herramientas necesarias" hint={LIST_HINT} htmlFor="f-tools">
          <AutoTextarea
            id="f-tools"
            value={m.tools}
            onChange={(e) => setField('tools', e.target.value)}
            placeholder={'Extractor de rodamientos\nLlave dinamométrica'}
          />
        </Field>
      </div>

      <h3 className="subsection-title">
        <HardHat size={19} /> Equipos de protección individual (EPI)
      </h3>
      <QuickChips options={PPE_OPTIONS} value={m.ppe} onChange={(v) => setField('ppe', v)} />
      <Field label="EPI necesarios" hint={LIST_HINT} htmlFor="f-ppe">
        <AutoTextarea id="f-ppe" value={m.ppe} onChange={(e) => setField('ppe', e.target.value)} placeholder="Pulse las opciones o escriba" />
      </Field>

      <h3 className="subsection-title">
        <ShieldAlert size={19} /> Riesgos y medidas preventivas
      </h3>
      <div className="grid-form">
        <div>
          <QuickChips options={RISK_OPTIONS} value={m.risks} onChange={(v) => setField('risks', v)} />
          <Field label="Riesgos identificados" hint={LIST_HINT} htmlFor="f-risks">
            <AutoTextarea id="f-risks" value={m.risks} onChange={(e) => setField('risks', e.target.value)} />
          </Field>
        </div>
        <div>
          <QuickChips options={MEASURE_OPTIONS} value={m.preventiveMeasures} onChange={(v) => setField('preventiveMeasures', v)} />
          <Field label="Medidas preventivas" hint={LIST_HINT} htmlFor="f-measures">
            <AutoTextarea
              id="f-measures"
              value={m.preventiveMeasures}
              onChange={(e) => setField('preventiveMeasures', e.target.value)}
            />
          </Field>
        </div>
      </div>
    </section>
  )
}
