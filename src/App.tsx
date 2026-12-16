import { useHashRoute } from './hooks/useHashRoute'
import { UIProvider } from './components/ui/UIProvider'
import { Home } from './components/home/Home'
import { MethodEditor } from './components/editor/MethodEditor'
import { PdfPreview } from './components/pdf/PdfPreview'
import { PwaUpdater } from './pwa/PwaUpdater'

export default function App() {
  const route = useHashRoute()
  return (
    <UIProvider>
      <PwaUpdater />
      {route.name === 'home' && <Home />}
      {route.name === 'edit' && <MethodEditor key={route.id} id={route.id} />}
      {route.name === 'pdf' && <PdfPreview key={route.id} id={route.id} />}
    </UIProvider>
  )
}
