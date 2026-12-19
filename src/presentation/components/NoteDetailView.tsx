import { useState, type ReactNode } from 'react'
import { Button, Chip } from '@mui/material'
import { Mic, Tag } from 'lucide-react'
import { safeImportLinks, SUMMARY_SOURCE_TAG, type JournalEntry, type JournalHistoryEntry } from '../../domain/entities/JournalEntry'
import type { EntryInsightStage } from '../../application/hooks/useJournal'
import type { LinkHealth } from '../../domain/ports/ILinkHealth'
import ActionBar from './ActionBar'
import DetailHeader from './DetailHeader'
import { ActionItemsDisplay, EditableSection, EditableTitle } from './EditableContent'
import StatusBanner from './StatusBanner'
import { DetailTabs, SurfaceCard } from './Surface'
import { truncateSubject, type ToastKind } from './Toast'

export type NoteDetailTab = 'note' | 'summary' | 'actions'

/**
 * Emits the staged background notifications for note / meeting insight generation.
 */
export function notifyNoteInsightProgress(
  notify: (variant: ToastKind, text: string, opts?: { actionLabel?: string; onAction?: () => void }) => void,
  stage: EntryInsightStage,
  entry: JournalEntry | undefined,
  onView?: (entry: JournalEntry) => void,
) {
  if (stage === 'title') {
    notify('info', 'Generating Title of notes done')
  } else if (stage === 'summary') {
    notify('info', 'Generating Summary of notes')
  } else if (stage === 'actions') {
    notify('info', 'Action Items')
  } else if (stage === 'done') {
    const title = truncateSubject(entry?.title || 'Note')
    notify('created', `Notes "${title}" is ready`, entry && onView ? {
      actionLabel: 'View',
      onAction: () => onView(entry),
    } : undefined)
  }
}

/**
 * Renders compact source/category tag pills for saved notes (e.g. `from Nano Summary`).
 */
export function NoteTagChips({ tags }: { tags?: readonly string[] }) {
  if (!tags?.length) return null
  return (
    <div className="ui-tag-row" aria-label="Note tags">
      {tags.map((tag) => {
        const isSummary = tag === SUMMARY_SOURCE_TAG || /summary/i.test(tag)
        const Icon = isSummary ? Mic : Tag
        return (
          <Chip
            key={tag}
            size="small"
            variant="outlined"
            icon={<Icon size={12} aria-hidden="true" />}
            label={tag}
          />
        )
      })}
    </div>
  )
}

interface NoteDetailViewProps {
  entry: JournalEntry
  backLabel: string
  onBack: () => void
  pager?: {
    index: number
    total: number
    itemLabel: string
    onPrev: () => void
    onNext: () => void
  }
  headingRef?: React.Ref<HTMLHeadingElement>
  headingTabIndex?: number
  subtitle: ReactNode
  noteTabLabel?: string
  noteFieldLabel?: string
  noteFieldId?: string
  titleInputId?: string
  generating?: boolean
  updating?: boolean
  updateFlash?: string | null
  alerts?: ReactNode
  onSaveTitle: (nextTitle: string) => Promise<boolean | void> | boolean | void
  onSaveNote: (nextContent: string) => Promise<boolean | void> | boolean | void
  onCopy: (text: string) => boolean | Promise<boolean> | void
  // FEAT-031 — optional so surfaces without links (saved recordings)
  // render no check affordance; only the notebook passes it.
  onCheckLink?: (url: string) => Promise<LinkHealth>
  /** FEAT-032 — restore a previous-version snapshot (content+summary). */
  onRestoreVersion?: (snapshot: JournalHistoryEntry) => void
  actions?: ReactNode
}

/**
 * Shared read-first detail view used by both Nano NoteBook and Nano Summary:
 * title and note/transcript are editable; summary and action items are view-only
 * with Copy icon buttons.
 */
export default function NoteDetailView({
  entry,
  backLabel,
  onBack,
  pager,
  headingRef,
  headingTabIndex,
  subtitle,
  noteTabLabel = 'note',
  noteFieldLabel = 'your note',
  noteFieldId = 'note-detail',
  titleInputId = 'note-title-edit',
  generating = false,
  updating = false,
  updateFlash,
  alerts,
  onSaveTitle,
  onSaveNote,
  onCopy,
  onCheckLink,
  onRestoreVersion,
  actions,
}: NoteDetailViewProps) {
  const [detailTab, setDetailTab] = useState<NoteDetailTab>('note')
  const [showHistory, setShowHistory] = useState(false)
  // FEAT-031 — per-link check state, keyed by entry so pager navigation
  // never shows another note's result. Checks run only on button press.
  const [linkStatus, setLinkStatus] = useState<Record<string, 'checking' | LinkHealth>>({})
  const runLinkCheck = async (url: string) => {
    if (!onCheckLink) return
    const key = `${entry.id}\0${url}`
    setLinkStatus((s) => ({ ...s, [key]: 'checking' }))
    const result = await onCheckLink(url)
    setLinkStatus((s) => ({ ...s, [key]: result }))
  }
  const linkStatusText = (status: 'checking' | LinkHealth) =>
    status === 'checking' ? 'checking…' : status === 'ok' ? 'link ok' : status === 'moved' ? 'link moved' : "couldn't reach"

  return (
    <SurfaceCard className="bo-panel" key={entry.id}>
      <DetailHeader
        backLabel={backLabel}
        onBack={onBack}
        pager={pager}
      />

      {alerts}

      <EditableTitle
        title={entry.title}
        headingRef={headingRef}
        headingTabIndex={headingTabIndex}
        inputId={titleInputId}
        saving={updating}
        onSave={onSaveTitle}
        subtitle={(
          <>
            <span>{subtitle}</span>
            <NoteTagChips tags={entry.tags} />
          </>
        )}
      />

      {generating && (
        <p className="tiny muted" role="status" style={{ marginBottom: 10 }}>
          <span className="typing-dots" aria-hidden="true"><span /><span /><span /></span> getting ready — title, summary &amp; action items are being prepared…
        </p>
      )}

      <DetailTabs
        ariaLabel="Note sections"
        value={detailTab}
        onChange={setDetailTab}
        tabs={[
          { id: 'note', label: noteTabLabel },
          { id: 'summary', label: 'summary' },
          { id: 'actions', label: 'action items' },
        ]}
      />

      {detailTab === 'note' && (
        <div role="tabpanel" aria-label={noteTabLabel}>
          <EditableSection
            label={noteFieldLabel}
            value={entry.content}
            fieldId={noteFieldId}
            emptyText="nothing written yet."
            rows={8}
            requireNonEmpty
            saving={updating}
            hint="links update from the note text when you save, and summary & action items refresh automatically."
            editAriaLabel={`Edit ${noteTabLabel}`}
            copyAriaLabel={`Copy ${noteTabLabel}`}
            onCopy={() => onCopy(entry.content)}
            onSave={onSaveNote}
            extraHeader={entry.links.length > 0 ? (
              <div className="ui-link-list">
                {entry.links.map((url) => {
                  const status = linkStatus[`${entry.id}\0${url}`]
                  // Render-side href guard (defense in depth beyond the
                  // derivation/import/load allowlists): a stored
                  // non-http(s) "link" renders as plain text, never a
                  // clickable href, and gets no link-check fetch.
                  const isSafeLink = safeImportLinks([url]).length > 0
                  return (
                    <div key={url} className="ui-link-row">
                      {isSafeLink ? (
                        <a className="g-link" href={url} target="_blank" rel="noreferrer">{url}</a>
                      ) : (
                        <span className="g-link">{url}</span>
                      )}
                      {isSafeLink && onCheckLink && (
                        <>
                          <Button
                            variant="text"
                            size="small"
                            className="bo-chip"
                            onClick={() => void runLinkCheck(url)}
                            disabled={status === 'checking'}
                            aria-label={`Check link ${url}`}
                          >
                            check
                          </Button>
                          {status && (
                            <span className="tiny muted" role="status">{linkStatusText(status)}</span>
                          )}
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : undefined}
          />
        </div>
      )}

      {detailTab === 'summary' && (
        <div role="tabpanel" aria-label="Summary">
          <EditableSection
            readOnly
            label="summary"
            value={entry.summary ?? ''}
            emptyText="no summary yet — press Regenerate, or edit your note."
            generating={generating}
            generatingText="summary is being prepared…"
            copyAriaLabel="Copy summary"
            onCopy={() => onCopy(entry.summary ?? '')}
          />
        </div>
      )}

      {detailTab === 'actions' && (
        <div role="tabpanel" aria-label="Action items">
          <EditableSection
            readOnly
            label="todo & action items"
            value={entry.actionItems ?? ''}
            emptyText="no action items yet — press Regenerate, or edit your note."
            generating={generating}
            generatingText="action items are being prepared…"
            copyAriaLabel="Copy action items"
            onCopy={() => onCopy(entry.actionItems ?? '')}
            renderDisplay={(val) => <ActionItemsDisplay value={val} />}
          />
        </div>
      )}

      {onRestoreVersion && entry.history && entry.history.length > 0 && (
        <div className="history-versions">
          <Button
            type="button"
            variant="text"
            size="small"
            className="g-btn g-btn-text g-btn-small"
            aria-expanded={showHistory}
            aria-controls="history-versions-list"
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? 'hide previous versions' : `previous versions (${entry.history.length})`}
          </Button>
          {showHistory && (
            <ul className="history-versions-list" id="history-versions-list">
              {entry.history.map((v, i) => {
                const preview = (v.content.split('\n').find((l) => l.trim()) ?? '').replace(/\s+/g, ' ').trim()
                return (
                  <li key={`${v.at}-${i}`} className="history-version-row">
                    <span className="history-version-meta" title={preview}>
                      {v.at.slice(0, 10)} — {preview.length > 60 ? `${preview.slice(0, 60)}…` : preview}
                    </span>
                    <Button
                      type="button"
                      variant="text"
                      size="small"
                      className="g-btn g-btn-text g-btn-small"
                      aria-label={`Restore version from ${v.at.slice(0, 10)}`}
                      onClick={() => onRestoreVersion(v)}
                    >
                      Restore
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {updateFlash && (
        <StatusBanner tone="success" aria-live="polite" className="ui-detail-flash">
          ✓ {updateFlash}
        </StatusBanner>
      )}

      {actions && <ActionBar>{actions}</ActionBar>}
    </SurfaceCard>
  )
}
