import type { ReactNode } from 'react'

interface Props {
  title: string
  subtitle?: string
  left?: ReactNode
  right?: ReactNode
}

export function AppHeader({ title, subtitle, left, right }: Props) {
  return (
    <header className="app-header">
      <div className="app-header-inner">
        {left ?? <img src="./logo.svg" alt="" className="app-logo" width={40} height={40} />}
        <div className="app-header-text">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="app-header-right">{right}</div>
      </div>
      <div className="hazard-stripe" aria-hidden="true" />
    </header>
  )
}
