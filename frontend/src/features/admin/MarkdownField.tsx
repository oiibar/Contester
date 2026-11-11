import { useState } from 'react'
import { TextArea } from '@/components/ui/Field'
import { Markdown } from '@/components/ui/Markdown'

/** Markdown textarea with a Write / Preview toggle. */
export function MarkdownField({
  label,
  value,
  onChange,
  error,
  max,
  rows = 8,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
  max: number
  rows?: number
}) {
  const [preview, setPreview] = useState(false)
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="link-button"
          aria-pressed={preview}
          onClick={() => setPreview((v) => !v)}
        >
          {preview ? `Edit ${label.toLowerCase()}` : `Preview ${label.toLowerCase()}`}
        </button>
      </div>
      {preview ? (
        <div className="field">
          <span className="field__label">{label} (preview)</span>
          <div className="preview">
            {value.trim() ? (
              <Markdown>{value}</Markdown>
            ) : (
              <span className="muted">Nothing to preview.</span>
            )}
          </div>
        </div>
      ) : (
        <TextArea
          label={label}
          mono
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          error={error}
          hint={`Markdown · ${value.length.toLocaleString()}/${max.toLocaleString()} characters`}
        />
      )}
    </div>
  )
}
