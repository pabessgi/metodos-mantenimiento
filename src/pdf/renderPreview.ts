/**
 * Renderiza un PDF en <canvas> con pdf.js. Así la vista previa funciona igual en
 * Android, iOS y escritorio (los móviles no muestran PDF dentro de un iframe).
 */
export async function renderPdfPages(
  blob: Blob,
  container: HTMLElement,
  isCancelled: () => boolean,
): Promise<number> {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerSrc } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

  const data = new Uint8Array(await blob.arrayBuffer())
  const task = pdfjs.getDocument({ data })
  const pdf = await task.promise
  try {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    for (let n = 1; n <= pdf.numPages; n++) {
      if (isCancelled()) break
      const page = await pdf.getPage(n)
      const base = page.getViewport({ scale: 1 })
      const cssWidth = Math.min(container.clientWidth || 800, 900)
      const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr })
      const wrapper = document.createElement('div')
      wrapper.className = 'pdf-page'
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      canvas.setAttribute('aria-label', `Página ${n}`)
      wrapper.appendChild(canvas)
      const label = document.createElement('span')
      label.className = 'pdf-page-label'
      label.textContent = `${n} / ${pdf.numPages}`
      wrapper.appendChild(label)
      container.appendChild(wrapper)
      await page.render({ canvas, viewport }).promise
      page.cleanup()
    }
    return pdf.numPages
  } finally {
    await task.destroy()
  }
}
