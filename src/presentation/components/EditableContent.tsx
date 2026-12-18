import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, TextField } from '@mui/material'
import { Check, Copy, Pencil } from 'lucide-react'
import ActionBar from './ActionBar'
import { PageHeader, SurfaceCard } from './Surface'

interface EditableTitleProps {
  title: string
  subtitle?: ReactNode
  headingRef?: React.Ref<HTMLHeadingElement>
  headingTabIndex?: number
  inputId: string
  placeholder?: string
  saving?: boolean
  onSave: (nextTitle: string) => Promise<boolean | void> | boolean | void
}

/**
 * Displays a detail title as a clean editorial heading with an Edit button;
 * only shows an input field when the user chooses to edit.
 */
export function EditableTitle({
  title,
  subtitle,
  headingRef,
  headingTabIndex,
  inputId,
  placeholder = 'title',
  saving = false,
  onSave,
}: EditableTitleProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(title)

  useEffect(() => {
    if (!editing) setDraft(title)
  }, [title, editing])

  const submit = async () => {
    const trimmed = draft.trim()
    if (!trimmed) return
    const res = await onSave(trimmed)
    if (res !== false) setEditing(false)
  }

  if (editing) {
    return (
      <div className="ui-edit-title">
        <label className="g-label" htmlFor={inputId}>title</label>
        <TextField
          id={inputId}
          fullWidth
          size="small"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit()
            if (e.key === 'Escape') {
              setDraft(title)
              setEditing(false)
            }
          }}
        />
        <ActionBar>
          <Button
            variant="contained"
            size="small"
            className="g-btn g-btn-dark g-btn-small"
            disabled={saving || !draft.trim()}
            onClick={() => void submit()}
          >
            {saving ? 'Saving…' : 'Save title'}
          </Button>
          <Button
            variant="text"
            size="small"
            className="g-btn g-btn-text g-btn-small"
            onClick={() => {
              setDraft(title)
              setEditing(false)
            }}
          >
            Cancel
          </Button>
        </ActionBar>
      </div>
    )
  }

  return (
    <PageHeader
      title={title}
      headingRef={headingRef}
      headingTabIndex={headingTabIndex}
      subtitle={subtitle}
      actions={(
        <Button
          variant="text"
          size="small"
          className="g-btn g-btn-text g-btn-small"
          onClick={() => {
            setDraft(title)
            setEditing(true)
          }}
          startIcon={<Pencil size={14} aria-hidden="true" />}
          aria-label="Edit title"
        >
          Edit
        </Button>
      )}
    />
  )
}

interface EditableSectionProps {
  label: string
  value: string
  fieldId?: string
  emptyText: string
  readOnly?: boolean
  generating?: boolean
  generatingText?: string
  rows?: number
  placeholder?: string
  hint?: string
  requireNonEmpty?: boolean
  saving?: boolean
  editAriaLabel?: string
  copyAriaLabel?: string
  /** UX-032 — return false when the clipboard write failed (no Copied flip). */
  onCopy?: () => boolean | Promise<boolean> | void
  onSave?: (nextValue: string) => Promise<boolean | void> | boolean | void
  extraHeader?: ReactNode
  renderDisplay?: (value: string) => ReactNode
}

/**
 * Shared read-first detail block: renders clean typography/lists by default,
 * provides a Copy button with icon, and switches to a TextField on Edit when editable.
 */
export function EditableSection({
  label,
  value,
  fieldId,
  emptyText,
  readOnly = false,
  generating = false,
  generatingText = 'getting ready…',
  rows = 7,
  placeholder,
  hint,
  requireNonEmpty = false,
  saving = false,
  editAriaLabel,
  copyAriaLabel,
  onCopy,
  onSave,
  extraHeader,
  renderDisplay,
}: EditableSectionProps) {
  const canEdit = !readOnly && !!onSave && !!fieldId
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [copied, setCopied] = useState(false)
  // UX-031 — long values collapse to a bounded preview instead of dumping
  // the whole transcript into the panel; Copy still copies everything.
  const [expanded, setExpanded] = useState(false)
  const collapsible = value.length > 1200
  useEffect(() => { setExpanded(false) }, [value])
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!editing || !canEdit) setDraft(value)
  }, [value, editing, canEdit])

  useEffect(() => () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
  }, [])

  const triggerCopy = async () => {
    if (!onCopy || !value.trim()) return
    // UX-032 — only claim "Copied" when the write actually landed; on
    // failure the button stays "Copy" and the host app surfaces why.
    const ok = await onCopy()
    if (ok === false) return
    setCopied(true)
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
  }

  const submit = async () => {
    if (!onSave) return
    if (requireNonEmpty && !draft.trim()) return
    const res = await onSave(draft)
    if (res !== false) setEditing(false)
  }

  return (
    <SurfaceCard inset className="ui-read-card">
      <div className="ui-read-head">
        <span className="ui-read-label">{label}</span>
        <div className="ui-read-actions">
          {!editing && onCopy && (
            <Button
              variant="text"
              size="small"
              className="g-btn g-btn-text g-btn-small"
              disabled={!value.trim()}
              onClick={triggerCopy}
              startIcon={copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              aria-label={copyAriaLabel ?? `Copy ${label}`}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          )}
          {!editing && canEdit && (
            <Button
              variant="text"
              size="small"
              className="g-btn g-btn-text g-btn-small"
              onClick={() => {
                setDraft(value)
                setEditing(true)
              }}
              startIcon={<Pencil size={14} aria-hidden="true" />}
              aria-label={editAriaLabel ?? `Edit ${label}`}
            >
              Edit
            </Button>
          )}
        </div>
      </div>

      {extraHeader}

      {editing && canEdit ? (
        <div className="ui-read-editor">
          <TextField
            id={fieldId}
            multiline
            fullWidth
            autoFocus
            rows={rows}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            slotProps={{ input: { 'aria-label': label } }}
          />
          {hint && <p className="muted tiny ui-field-hint">{hint}</p>}
          <ActionBar>
            <Button
              variant="contained"
              className="g-btn g-btn-dark"
              disabled={saving || (requireNonEmpty && !draft.trim())}
              onClick={() => void submit()}
            >
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
            <Button
              variant="text"
              className="g-btn g-btn-text"
              onClick={() => {
                setDraft(value)
                setEditing(false)
              }}
            >
              Cancel
            </Button>
          </ActionBar>
        </div>
      ) : generating && !value.trim() ? (
        <p className="muted small ui-read-empty" role="status">
          <span className="typing-dots" aria-hidden="true"><span /><span /><span /></span> {generatingText}
        </p>
      ) : !value.trim() ? (
        <p className="muted small ui-read-empty">{emptyText}</p>
      ) : renderDisplay ? (
        renderDisplay(value)
      ) : (
        <>
          <p className={collapsible && !expanded ? 'ui-prose ui-prose-collapsed' : 'ui-prose'}>{value}</p>
          {collapsible && (
            <Button
              type="button"
              variant="text"
              size="small"
              className="g-btn g-btn-text g-btn-small ui-prose-toggle"
              aria-expanded={expanded}
              aria-label={expanded ? `Show less of ${label}` : `Show full ${label}`}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? 'show less' : 'show full text'}
            </Button>
          )}
        </>
      )}
    </SurfaceCard>
  )
}

/**
 * Clean readable list renderer for bullet/line action items in read mode.
 */
export function ActionItemsDisplay({ value }: { value: string }) {
  const lines = value
    .split('\n')
    .map((l) => l.trim().replace(/^[•\-*]\s*/, ''))
    .filter(Boolean)
  if (lines.length === 0) return <p className="ui-prose">{value}</p>
  return (
    <ul className="ui-action-list">
      {lines.map((item, idx) => (
        <li key={idx}>{item}</li>
      ))}
    </ul>
  )
}
