import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw } from 'lucide-react'
import { useUI } from '../components/ui/UIProvider'

/** Registra el Service Worker y avisa de nuevas versiones / modo sin conexión listo. */
export function PwaUpdater() {
  const { toast } = useUI()
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error('Error registrando el Service Worker', error)
    },
  })

  useEffect(() => {
    if (offlineReady) {
      toast('Aplicación lista para trabajar sin conexión', 'success')
      setOfflineReady(false)
    }
  }, [offlineReady, setOfflineReady, toast])

  if (!needRefresh) return null
  return (
    <div className="update-banner" role="status">
      <RefreshCw size={20} />
      <span>Hay una nueva versión disponible.</span>
      <button className="btn btn-primary btn-sm" onClick={() => updateServiceWorker(true)}>
        Actualizar
      </button>
      <button className="btn btn-ghost-light btn-sm" onClick={() => setNeedRefresh(false)}>
        Más tarde
      </button>
    </div>
  )
}
