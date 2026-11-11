import Editor, { type OnMount } from '@monaco-editor/react'
import { useEffect, useRef } from 'react'
import { usePrefersDark } from '@/lib/hooks'
import { Spinner } from '@/components/ui/Feedback'
import { monaco } from './monaco'

export interface CodeEditorProps {
  value: string
  onChange: (value: string) => void
  /** Monaco language id from /languages (python, javascript, java, cpp). */
  language: string
  label: string
  onRun?: () => void
  onSubmit?: () => void
}

/** Monaco code editor. Loaded lazily, so it lives in its own chunk. */
export default function CodeEditor({
  value,
  onChange,
  language,
  label,
  onRun,
  onSubmit,
}: CodeEditorProps) {
  const dark = usePrefersDark()
  // Commands are registered once on mount; refs keep the handlers current.
  const handlers = useRef({ onRun, onSubmit })
  useEffect(() => {
    handlers.current = { onRun, onSubmit }
  }, [onRun, onSubmit])

  const onMount: OnMount = (editor) => {
    const { KeyMod, KeyCode } = monaco
    editor.addCommand(KeyMod.CtrlCmd | KeyCode.Enter, () => handlers.current.onRun?.())
    editor.addCommand(KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.Enter, () =>
      handlers.current.onSubmit?.(),
    )
  }

  return (
    <Editor
      value={value}
      language={language}
      theme={dark ? 'vs-dark' : 'vs'}
      onChange={(v) => onChange(v ?? '')}
      onMount={onMount}
      loading={<Spinner label="Loading editor" />}
      options={{
        ariaLabel: label,
        automaticLayout: true,
        fontSize: 14,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        tabSize: 4,
        renderLineHighlight: 'line',
        padding: { top: 12 },
      }}
    />
  )
}
