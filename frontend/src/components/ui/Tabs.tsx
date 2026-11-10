import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react'

export interface TabItem<K extends string> {
  key: K
  label: ReactNode
}

/**
 * In-page ARIA tabs with roving focus (arrow keys, Home, End). The caller
 * renders the active panel inside <TabPanel>.
 */
export function Tabs<K extends string>({
  tabs,
  active,
  onChange,
  label,
  idBase,
}: {
  tabs: TabItem<K>[]
  active: K
  onChange: (key: K) => void
  label: string
  idBase?: string
}) {
  const fallback = useId()
  const base = idBase ?? fallback
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(e: KeyboardEvent, index: number) {
    let next = -1
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    if (next < 0) return
    e.preventDefault()
    onChange(tabs[next].key)
    refs.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label={label} className="tabs">
      {tabs.map((t, i) => (
        <button
          key={t.key}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          role="tab"
          id={`${base}-tab-${t.key}`}
          aria-selected={t.key === active}
          aria-controls={`${base}-panel-${t.key}`}
          tabIndex={t.key === active ? 0 : -1}
          className="tabs__tab"
          onClick={() => onChange(t.key)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function TabPanel({
  idBase,
  tabKey,
  children,
}: {
  idBase: string
  tabKey: string
  children: ReactNode
}) {
  return (
    <div
      role="tabpanel"
      id={`${idBase}-panel-${tabKey}`}
      aria-labelledby={`${idBase}-tab-${tabKey}`}
    >
      {children}
    </div>
  )
}
