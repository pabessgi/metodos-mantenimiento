/** Referencia a una fotografía almacenada en IndexedDB (store "images"). */
export interface PhotoRef {
  id: string
  caption: string
}

export interface Step {
  id: string
  title: string
  description: string
  observations: string
  photos: PhotoRef[]
}

export interface WorkMethod {
  id: string
  createdAt: number
  updatedAt: number
  // Datos generales
  title: string
  code: string
  department: string
  machine: string
  location: string
  responsible: string
  date: string // YYYY-MM-DD
  revision: string
  // Información del trabajo
  objective: string
  description: string
  materials: string
  tools: string
  ppe: string
  risks: string
  preventiveMeasures: string
  // Procedimiento
  steps: Step[]
}

export interface StoredImage {
  id: string
  methodId: string
  blob: Blob
  width: number
  height: number
  createdAt: number
}

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error'
