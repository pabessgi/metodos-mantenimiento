/**
 * Procesa una fotografía (posiblemente muy grande) antes de guardarla:
 * - Respeta la orientación EXIF.
 * - Reduce a un lado máximo de 1920 px (nítida en A4 y ligera en IndexedDB).
 * - Convierte a JPEG (formato que jsPDF incrusta sin recomprimir).
 */
export interface ProcessedImage {
  blob: Blob
  width: number
  height: number
}

const MAX_DIMENSION = 1920
const JPEG_QUALITY = 0.86

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen'))
    }
    img.src = url
  })
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() }
    } catch {
      /* se intenta con <img> */
    }
  }
  const img = await loadImageElement(file)
  return { source: img, width: img.naturalWidth, height: img.naturalHeight }
}

export async function processImage(file: Blob): Promise<ProcessedImage> {
  const { source, width, height, close } = await decode(file)
  if (!width || !height) throw new Error('Imagen vacía')
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height))
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas no disponible')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, w, h)
  close?.()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
  // Liberar memoria del canvas (importante en iOS).
  canvas.width = 0
  canvas.height = 0
  if (!blob) throw new Error('No se pudo comprimir la imagen')
  return { blob, width: w, height: h }
}
