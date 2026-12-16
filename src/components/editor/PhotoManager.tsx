import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Camera, ChevronLeft, ChevronRight, ImagePlus, ImageOff, Trash2, X, ZoomIn } from 'lucide-react'
import type { PhotoRef } from '../../types'
import { deleteImages, putImage } from '../../storage/db'
import { processImage } from '../../utils/image'
import { uid } from '../../utils/id'
import { releaseImageUrl, useImageUrl } from '../../hooks/useImageUrl'
import { useUI } from '../ui/UIProvider'

interface Props {
  methodId: string
  stepNumber: number
  photos: PhotoRef[]
  onChange: (fn: (prev: PhotoRef[]) => PhotoRef[]) => void
}

export function PhotoManager({ methodId, stepNumber, photos, onChange }: Props) {
  const { toast, confirm } = useUI()
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [viewer, setViewer] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const addFiles = useCallback(
    async (files: File[]) => {
      const images = files.filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(f.name))
      if (!images.length) return
      setProgress({ done: 0, total: images.length })
      let failed = 0
      // Procesado secuencial para no agotar la memoria con fotos grandes.
      for (let i = 0; i < images.length; i++) {
        try {
          const { blob, width, height } = await processImage(images[i])
          const id = uid()
          await putImage({ id, methodId, blob, width, height, createdAt: Date.now() })
          onChange((prev) => [...prev, { id, caption: '' }])
        } catch (e) {
          console.error(e)
          failed++
        }
        setProgress({ done: i + 1, total: images.length })
      }
      setProgress(null)
      if (failed) toast(`${failed} imagen(es) no se pudieron procesar (formato no compatible).`, 'error')
      else toast(`${images.length} fotografía(s) añadida(s)`, 'success')
    },
    [methodId, onChange, toast],
  )

  const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    void addFiles(files)
  }

  const move = (index: number, dir: -1 | 1) =>
    onChange((prev) => {
      const j = index + dir
      if (j < 0 || j >= prev.length) return prev
      const next = [...prev]
      ;[next[index], next[j]] = [next[j], next[index]]
      return next
    })

  const setCaption = (id: string, caption: string) => onChange((prev) => prev.map((p) => (p.id === id ? { ...p, caption } : p)))

  const remove = async (photo: PhotoRef, index: number) => {
    const ok = await confirm({
      title: `¿Eliminar la foto ${stepNumber}.${index + 1}?`,
      message: 'La fotografía se eliminará de este paso.',
      confirmText: 'Eliminar foto',
      danger: true,
    })
    if (!ok) return
    onChange((prev) => prev.filter((p) => p.id !== photo.id))
    setViewer(null)
    await deleteImages([photo.id])
    releaseImageUrl(photo.id)
  }

  return (
    <div
      className={`photos ${dragOver ? 'photos-drag' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDragOver(true)
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        void addFiles(Array.from(e.dataTransfer.files))
      }}
    >
      <div className="photos-head">
        <span className="field-label">Fotografías ({photos.length})</span>
        <div className="photos-buttons">
          <button type="button" className="btn btn-navy" onClick={() => cameraRef.current?.click()} disabled={!!progress}>
            <Camera size={20} /> Hacer foto
          </button>
          <button type="button" className="btn btn-outline" onClick={() => galleryRef.current?.click()} disabled={!!progress}>
            <ImagePlus size={20} /> Subir fotos
          </button>
        </div>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onInput} />
        <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={onInput} />
      </div>

      {progress && (
        <div className="progress">
          <div className="progress-bar" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
          <span>
            Procesando fotografías {progress.done}/{progress.total}…
          </span>
        </div>
      )}

      {photos.length === 0 && !progress ? (
        <p className="photos-empty">Sin fotografías. Use la cámara o suba imágenes del dispositivo{' '}
          <span className="desktop-only">(también puede arrastrarlas aquí)</span>.</p>
      ) : (
        <div className="photo-grid">
          {photos.map((p, i) => (
            <PhotoThumb
              key={p.id}
              photo={p}
              label={`${stepNumber}.${i + 1}`}
              isFirst={i === 0}
              isLast={i === photos.length - 1}
              onOpen={() => setViewer(i)}
              onMove={(dir) => move(i, dir)}
              onRemove={() => remove(p, i)}
              onCaption={(c) => setCaption(p.id, c)}
            />
          ))}
        </div>
      )}

      {viewer !== null && photos[viewer] && (
        <Lightbox
          photos={photos}
          index={viewer}
          stepNumber={stepNumber}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  )
}

interface ThumbProps {
  photo: PhotoRef
  label: string
  isFirst: boolean
  isLast: boolean
  onOpen(): void
  onMove(dir: -1 | 1): void
  onRemove(): void
  onCaption(c: string): void
}

function PhotoThumb({ photo, label, isFirst, isLast, onOpen, onMove, onRemove, onCaption }: ThumbProps) {
  const url = useImageUrl(photo.id)
  return (
    <figure className="photo">
      <button type="button" className="photo-img" onClick={onOpen} aria-label={`Ampliar foto ${label}`}>
        {url ? (
          <img src={url} alt={photo.caption || `Foto ${label}`} loading="lazy" decoding="async" />
        ) : url === null ? (
          <span className="photo-missing">
            <ImageOff size={28} /> No disponible
          </span>
        ) : (
          <span className="spinner small" />
        )}
        <span className="photo-badge">{label}</span>
        <span className="photo-zoom">
          <ZoomIn size={18} />
        </span>
      </button>
      <input
        className="input photo-caption"
        value={photo.caption}
        onChange={(e) => onCaption(e.target.value)}
        placeholder="Pie de foto / comentario"
        aria-label={`Pie de foto ${label}`}
      />
      <div className="photo-tools">
        <button type="button" className="icon-btn" onClick={() => onMove(-1)} disabled={isFirst} aria-label="Mover a la izquierda" title="Mover antes">
          <ArrowLeft size={18} />
        </button>
        <button type="button" className="icon-btn" onClick={() => onMove(1)} disabled={isLast} aria-label="Mover a la derecha" title="Mover después">
          <ArrowRight size={18} />
        </button>
        <button type="button" className="icon-btn icon-danger" onClick={onRemove} aria-label="Eliminar foto" title="Eliminar foto">
          <Trash2 size={18} />
        </button>
      </div>
    </figure>
  )
}

function Lightbox({
  photos,
  index,
  stepNumber,
  onIndex,
  onClose,
}: {
  photos: PhotoRef[]
  index: number
  stepNumber: number
  onIndex(i: number): void
  onClose(): void
}) {
  const photo = photos[index]
  const url = useImageUrl(photo.id)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
      if (e.key === 'ArrowRight' && index < photos.length - 1) onIndex(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, photos.length, onIndex, onClose])
  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-modal="true">
      <button className="lightbox-close" onClick={onClose} aria-label="Cerrar">
        <X size={28} />
      </button>
      {index > 0 && (
        <button className="lightbox-nav prev" onClick={(e) => (e.stopPropagation(), onIndex(index - 1))} aria-label="Anterior">
          <ChevronLeft size={34} />
        </button>
      )}
      {url && <img src={url} alt={photo.caption} onClick={(e) => e.stopPropagation()} />}
      {index < photos.length - 1 && (
        <button className="lightbox-nav next" onClick={(e) => (e.stopPropagation(), onIndex(index + 1))} aria-label="Siguiente">
          <ChevronRight size={34} />
        </button>
      )}
      <p className="lightbox-caption">
        <strong>
          Foto {stepNumber}.{index + 1}
        </strong>
        {photo.caption ? ` – ${photo.caption}` : ''}
      </p>
    </div>
  )
}
