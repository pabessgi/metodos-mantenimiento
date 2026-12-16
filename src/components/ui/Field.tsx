import { useLayoutEffect, useRef, type ComponentProps, type TextareaHTMLAttributes } from 'react'

interface FieldProps {
  label: string
  required?: boolean
  error?: string | false
  hint?: string
  className?: string
  children: React.ReactNode
  htmlFor?: string
}

export function Field({ label, required, error, hint, className = '', children, htmlFor }: FieldProps) {
  return (
    <div className={`field ${error ? 'field-invalid' : ''} ${className}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {required && <span className="req"> *</span>}
      </label>
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  )
}

export function TextInput(props: ComponentProps<'input'>) {
  return <input className="input" {...props} />
}

/** Textarea que crece automáticamente con el contenido (cómodo en móvil). */
export function AutoTextarea({ minRows = 3, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { minRows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [props.value])
  return <textarea ref={ref} rows={minRows} className="input textarea" {...props} />
}

/** Chips para añadir/quitar rápidamente elementos de una lista (una línea por elemento). */
export function QuickChips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  const lines = value.split('\n').map((l) => l.trim())
  const has = (o: string) => lines.some((l) => l.toLowerCase() === o.toLowerCase())
  const toggle = (o: string) => {
    if (has(o)) {
      onChange(
        value
          .split('\n')
          .filter((l) => l.trim().toLowerCase() !== o.toLowerCase())
          .join('\n'),
      )
    } else {
      const base = value.replace(/\s+$/, '')
      onChange(base ? `${base}\n${o}` : o)
    }
  }
  return (
    <div className="chips">
      {options.map((o) => (
        <button type="button" key={o} className={`chip ${has(o) ? 'chip-on' : ''}`} onClick={() => toggle(o)} aria-pressed={has(o)}>
          {has(o) ? '✓ ' : '+ '}
          {o}
        </button>
      ))}
    </div>
  )
}
