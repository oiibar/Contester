import {
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
  useState,
} from 'react'

interface FieldShellProps {
  id: string
  label: string
  hideLabel?: boolean
  error?: string
  hint?: ReactNode
  children: (describedBy: string | undefined) => ReactNode
  className?: string
}

function FieldShell({ id, label, hideLabel, error, hint, children, className }: FieldShellProps) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined
  return (
    <div className={`field ${error ? 'field--invalid' : ''} ${className ?? ''}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'field__label'}>
        {label}
      </label>
      {children(describedBy)}
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
    </div>
  )
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: string
  hideLabel?: boolean
  error?: string
  hint?: ReactNode
  fieldClassName?: string
}

export function TextField({ label, hideLabel, error, hint, fieldClassName, ...rest }: InputProps) {
  const id = useId()
  return (
    <FieldShell
      id={id}
      label={label}
      hideLabel={hideLabel}
      error={error}
      hint={hint}
      className={fieldClassName}
    >
      {(describedBy) => (
        <input
          id={id}
          className="input"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...rest}
        />
      )}
    </FieldShell>
  )
}

export function PasswordField(props: Omit<InputProps, 'type'>) {
  const [visible, setVisible] = useState(false)
  const id = useId()
  const { label, hideLabel, error, hint, fieldClassName, ...rest } = props
  return (
    <FieldShell
      id={id}
      label={label}
      hideLabel={hideLabel}
      error={error}
      hint={hint}
      className={fieldClassName}
    >
      {(describedBy) => (
        <div className="input-group">
          <input
            id={id}
            type={visible ? 'text' : 'password'}
            className="input"
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            {...rest}
          />
          <button
            type="button"
            className="input-group__toggle"
            aria-pressed={visible}
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        </div>
      )}
    </FieldShell>
  )
}

type AreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string
  hideLabel?: boolean
  error?: string
  hint?: ReactNode
  fieldClassName?: string
  mono?: boolean
}

export function TextArea({
  label,
  hideLabel,
  error,
  hint,
  fieldClassName,
  mono,
  ...rest
}: AreaProps) {
  const id = useId()
  return (
    <FieldShell
      id={id}
      label={label}
      hideLabel={hideLabel}
      error={error}
      hint={hint}
      className={fieldClassName}
    >
      {(describedBy) => (
        <textarea
          id={id}
          className={`input textarea ${mono ? 'textarea--mono' : ''}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...rest}
        />
      )}
    </FieldShell>
  )
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: string
  hideLabel?: boolean
  error?: string
  hint?: ReactNode
  options: { value: string; label: string }[]
  placeholder?: string
  fieldClassName?: string
}

export function SelectField({
  label,
  hideLabel,
  error,
  hint,
  options,
  placeholder,
  fieldClassName,
  ...rest
}: SelectProps) {
  const id = useId()
  return (
    <FieldShell
      id={id}
      label={label}
      hideLabel={hideLabel}
      error={error}
      hint={hint}
      className={fieldClassName}
    >
      {(describedBy) => (
        <select
          id={id}
          className="input select"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...rest}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  )
}

export function Checkbox({
  label,
  description,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> & {
  label: string
  description?: string
}) {
  const id = useId()
  return (
    <div className="checkbox">
      <input
        id={id}
        type="checkbox"
        {...rest}
        aria-describedby={description ? `${id}-d` : undefined}
      />
      <label htmlFor={id}>
        <span className="checkbox__label">{label}</span>
        {description && (
          <span id={`${id}-d`} className="checkbox__description">
            {description}
          </span>
        )}
      </label>
    </div>
  )
}
