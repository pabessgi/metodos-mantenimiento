import { useEffect, useState } from 'react'

export type Route = { name: 'home' } | { name: 'edit'; id: string } | { name: 'pdf'; id: string }

function parse(): Route {
  const [section, id] = window.location.hash.replace(/^#\/?/, '').split('/')
  if (section === 'metodo' && id) return { name: 'edit', id: decodeURIComponent(id) }
  if (section === 'pdf' && id) return { name: 'pdf', id: decodeURIComponent(id) }
  return { name: 'home' }
}

export function navigate(path: string): void {
  window.location.hash = path
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(parse)
  useEffect(() => {
    const onChange = () => {
      setRoute(parse())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
