export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** ¿Permite el dispositivo compartir archivos con la hoja nativa? */
export function canShareFiles(): boolean {
  try {
    if (typeof navigator === 'undefined' || !navigator.canShare || !navigator.share) return false
    const probe = new File(['x'], 'prueba.pdf', { type: 'application/pdf' })
    return navigator.canShare({ files: [probe] })
  } catch {
    return false
  }
}

/** Devuelve true si se compartió, false si el usuario canceló. Lanza error si no es posible. */
export async function shareFile(blob: Blob, filename: string, title: string): Promise<boolean> {
  const file = new File([blob], filename, { type: blob.type || 'application/pdf' })
  if (!navigator.canShare?.({ files: [file] })) throw new Error('Compartir no disponible en este dispositivo')
  try {
    await navigator.share({ files: [file], title, text: title })
    return true
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return false
    throw err
  }
}
