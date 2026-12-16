import { useEffect, useState } from 'react'
import { getImage } from '../storage/db'

/** Caché de object URLs para no recrear miniaturas en cada render. */
const cache = new Map<string, string>()

export function releaseImageUrl(id: string): void {
  const url = cache.get(id)
  if (url) {
    URL.revokeObjectURL(url)
    cache.delete(id)
  }
}

/** Devuelve la URL de la imagen, null si no existe, o undefined mientras carga. */
export function useImageUrl(id: string): string | null | undefined {
  const [url, setUrl] = useState<string | null | undefined>(() => cache.get(id))
  useEffect(() => {
    let alive = true
    const cached = cache.get(id)
    if (cached) {
      setUrl(cached)
      return
    }
    setUrl(undefined)
    getImage(id)
      .then((img) => {
        if (!alive) return
        if (!img) {
          setUrl(null)
          return
        }
        const u = cache.get(id) ?? URL.createObjectURL(img.blob)
        cache.set(id, u)
        setUrl(u)
      })
      .catch(() => alive && setUrl(null))
    return () => {
      alive = false
    }
  }, [id])
  return url
}
