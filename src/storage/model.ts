import type { Step, WorkMethod } from '../types'
import { uid } from '../utils/id'
import { todayISO } from '../utils/format'

export function createEmptyStep(): Step {
  return { id: uid(), title: '', description: '', observations: '', photos: [] }
}

export function createEmptyMethod(): WorkMethod {
  const now = Date.now()
  return {
    id: uid(),
    createdAt: now,
    updatedAt: now,
    title: '',
    code: '',
    department: 'Mantenimiento',
    machine: '',
    location: '',
    responsible: '',
    date: todayISO(),
    revision: '00',
    objective: '',
    description: '',
    materials: '',
    tools: '',
    ppe: '',
    risks: '',
    preventiveMeasures: '',
    steps: [createEmptyStep()],
  }
}

/** Campos obligatorios de los datos generales. */
export const REQUIRED_FIELDS = ['title', 'machine', 'responsible', 'date'] as const
export type RequiredField = (typeof REQUIRED_FIELDS)[number]

const FIELD_MESSAGES: Record<RequiredField, string> = {
  title: 'Falta el título del procedimiento.',
  machine: 'Falta indicar la máquina o instalación.',
  responsible: 'Falta indicar el responsable.',
  date: 'Falta la fecha de elaboración.',
}

/** Devuelve la lista de problemas detectados (vacía si todo es correcto). */
export function validateMethod(m: WorkMethod): string[] {
  const issues: string[] = []
  for (const f of REQUIRED_FIELDS) {
    if (!String(m[f] ?? '').trim()) issues.push(FIELD_MESSAGES[f])
  }
  if (m.steps.length === 0) issues.push('El procedimiento no tiene ningún paso.')
  m.steps.forEach((s, i) => {
    if (!s.title.trim()) issues.push(`El paso ${i + 1} no tiene título.`)
    if (!s.description.trim() && s.photos.length === 0) issues.push(`El paso ${i + 1} no tiene descripción ni fotografías.`)
  })
  return issues
}

export function countPhotos(m: WorkMethod): number {
  return m.steps.reduce((n, s) => n + s.photos.length, 0)
}
