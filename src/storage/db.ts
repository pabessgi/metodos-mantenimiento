import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { StoredImage, WorkMethod } from '../types'
import { uid } from '../utils/id'

interface MtoDB extends DBSchema {
  methods: { key: string; value: WorkMethod; indexes: { 'by-updated': number } }
  images: { key: string; value: StoredImage; indexes: { 'by-method': string } }
}

const DB_NAME = 'metodos-mantenimiento-db'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<MtoDB>> | null = null

export function getDB(): Promise<IDBPDatabase<MtoDB>> {
  if (!dbPromise) {
    dbPromise = openDB<MtoDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('methods')) {
          const s = db.createObjectStore('methods', { keyPath: 'id' })
          s.createIndex('by-updated', 'updatedAt')
        }
        if (!db.objectStoreNames.contains('images')) {
          const s = db.createObjectStore('images', { keyPath: 'id' })
          s.createIndex('by-method', 'methodId')
        }
      },
    })
  }
  return dbPromise
}

/**
 * Cola de escrituras: garantiza el orden de los guardados automáticos y permite
 * que las lecturas esperen a que termine cualquier guardado pendiente.
 */
let writeChain: Promise<unknown> = Promise.resolve()
function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const p = writeChain.then(fn, fn)
  writeChain = p.catch(() => undefined)
  return p
}
export async function settle(): Promise<void> {
  await writeChain
}

/* ----------------------------- Métodos ----------------------------- */

export async function listMethods(): Promise<WorkMethod[]> {
  await settle()
  const all = await (await getDB()).getAll('methods')
  return all.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getMethod(id: string): Promise<WorkMethod | undefined> {
  await settle()
  return (await getDB()).get('methods', id)
}

export function saveMethod(method: WorkMethod): Promise<WorkMethod> {
  return enqueue(async () => {
    const record: WorkMethod = { ...method, updatedAt: Date.now() }
    await (await getDB()).put('methods', record)
    return record
  })
}

/** Elimina el método y todas sus fotografías. Devuelve los ids de imagen eliminados. */
export function deleteMethod(id: string): Promise<string[]> {
  return enqueue(async () => {
    const db = await getDB()
    const tx = db.transaction(['methods', 'images'], 'readwrite')
    await tx.objectStore('methods').delete(id)
    const keys = await tx.objectStore('images').index('by-method').getAllKeys(id)
    await Promise.all(keys.map((k) => tx.objectStore('images').delete(k)))
    await tx.done
    return keys
  })
}

/** Duplica un método completo (copiando también las fotografías). */
export async function duplicateMethod(id: string): Promise<WorkMethod> {
  const src = await getMethod(id)
  if (!src) throw new Error('Método no encontrado')
  const newId = uid()
  const now = Date.now()
  const steps = []
  for (const step of src.steps) {
    const photos = []
    for (const p of step.photos) {
      const nid = await copyImage(p.id, newId)
      if (nid) photos.push({ ...p, id: nid })
    }
    steps.push({ ...step, id: uid(), photos })
  }
  const copy: WorkMethod = {
    ...src,
    id: newId,
    title: `${src.title || 'Sin título'} (copia)`,
    steps,
    createdAt: now,
    updatedAt: now,
  }
  return saveMethod(copy)
}

/* ----------------------------- Imágenes ----------------------------- */

export async function putImage(img: StoredImage): Promise<void> {
  await (await getDB()).put('images', img)
}

export async function getImage(id: string): Promise<StoredImage | undefined> {
  return (await getDB()).get('images', id)
}

export async function deleteImages(ids: string[]): Promise<void> {
  if (!ids.length) return
  const db = await getDB()
  const tx = db.transaction('images', 'readwrite')
  await Promise.all(ids.map((id) => tx.store.delete(id)))
  await tx.done
}

export async function copyImage(id: string, methodId: string): Promise<string | null> {
  const img = await getImage(id)
  if (!img) return null
  const newId = uid()
  await putImage({ ...img, id: newId, methodId, createdAt: Date.now() })
  return newId
}

export async function getAllImages(): Promise<StoredImage[]> {
  return (await getDB()).getAll('images')
}

/** Borra imágenes que ya no están referenciadas por ningún método. */
export async function cleanupOrphanImages(): Promise<string[]> {
  await settle()
  const db = await getDB()
  const methods = await db.getAll('methods')
  const used = new Set<string>()
  for (const m of methods) for (const s of m.steps) for (const p of s.photos) used.add(p.id)
  const keys = await db.getAllKeys('images')
  const orphans = keys.filter((k) => !used.has(k))
  await deleteImages(orphans)
  return orphans
}
