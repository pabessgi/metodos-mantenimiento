import type { StoredImage, WorkMethod } from '../types'
import { getAllImages, getDB, listMethods, settle } from './db'
import { todayISO } from '../utils/format'

const BACKUP_FORMAT = 'metodos-mantenimiento-backup'
const BACKUP_VERSION = 1

interface BackupImage {
  id: string
  methodId: string
  width: number
  height: number
  createdAt: number
  data: string // data URL base64
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  methods: WorkMethod[]
  images: BackupImage[]
}

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

function dataURLToBlob(dataUrl: string): Blob {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl)
  if (!m) throw new Error('Imagen corrupta en la copia de seguridad')
  const mime = m[1] || 'image/jpeg'
  const bin = atob(m[3])
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export async function exportBackup(): Promise<{ blob: Blob; filename: string; methods: number; images: number }> {
  const methods = await listMethods()
  const images: BackupImage[] = []
  for (const img of await getAllImages()) {
    images.push({
      id: img.id,
      methodId: img.methodId,
      width: img.width,
      height: img.height,
      createdAt: img.createdAt,
      data: await blobToDataURL(img.blob),
    })
  }
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    methods,
    images,
  }
  const blob = new Blob([JSON.stringify(file)], { type: 'application/json' })
  return { blob, filename: `copia-metodos-mantenimiento-${todayISO()}.json`, methods: methods.length, images: images.length }
}

export async function readBackup(file: File): Promise<BackupFile> {
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('El archivo no es una copia de seguridad válida (JSON incorrecto).')
  }
  const b = parsed as Partial<BackupFile>
  if (!b || b.format !== BACKUP_FORMAT || !Array.isArray(b.methods) || !Array.isArray(b.images)) {
    throw new Error('El archivo no es una copia de seguridad de esta aplicación.')
  }
  if ((b.version ?? 0) > BACKUP_VERSION) {
    throw new Error('La copia fue creada con una versión más reciente de la aplicación.')
  }
  for (const m of b.methods) {
    if (!m || typeof m.id !== 'string' || !Array.isArray(m.steps)) throw new Error('La copia contiene métodos dañados.')
  }
  return b as BackupFile
}

/** Escribe la copia en IndexedDB. Los métodos con el mismo id se sustituyen. */
export async function applyBackup(backup: BackupFile): Promise<void> {
  await settle()
  const db = await getDB()
  // Convertir primero (fuera de la transacción, para que no se cierre).
  const images: StoredImage[] = backup.images.map((i) => ({
    id: i.id,
    methodId: i.methodId,
    width: i.width,
    height: i.height,
    createdAt: i.createdAt || Date.now(),
    blob: dataURLToBlob(i.data),
  }))
  const tx = db.transaction(['methods', 'images'], 'readwrite')
  const imgStore = tx.objectStore('images')
  const methodStore = tx.objectStore('methods')
  const ops: Promise<unknown>[] = []
  for (const m of backup.methods) {
    // Quitar imágenes antiguas del método que se va a sustituir.
    ops.push(
      imgStore
        .index('by-method')
        .getAllKeys(m.id)
        .then((keys) => Promise.all(keys.map((k) => imgStore.delete(k)))),
    )
  }
  await Promise.all(ops)
  await Promise.all([
    ...images.map((img) => imgStore.put(img)),
    ...backup.methods.map((m) =>
      methodStore.put({
        ...m,
        steps: m.steps.map((s) => ({
          id: s.id,
          title: s.title ?? '',
          description: s.description ?? '',
          observations: s.observations ?? '',
          photos: Array.isArray(s.photos) ? s.photos : [],
        })),
      }),
    ),
  ])
  await tx.done
}
