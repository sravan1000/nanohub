import { useState } from 'react'
import { MenuItem, TextField } from '@mui/material'
import { getContainer } from '../application/container'
import { savedRecordingStats } from '../domain/services/summaryHelpers'
import StatsPanel from './components/StatsPanel'
import type { AppId } from '../domain/entities/AppConfig'

type Filter = 'all' | AppId

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'all apps' },
  { id: 'notebook', label: 'notebook' },
  { id: 'chat', label: 'chat' },
  { id: 'summary', label: 'summary' },
]

function loadReports() {
  const c = getContainer()
  let entries: ReturnType<(typeof c.journalRepo)['loadEntries']> = []
  let sessions: ReturnType<(typeof c.chatService)['loadSessions']> = []
  let recordings: ReturnType<(typeof c.summaryRecordingRepo)['loadRecordings']> = []
  // CRIT-100 — a failed/corrupt load must not render as honest zeros:
  // track which collections actually loaded (plus the journal/chat
  // corrupt-primary diagnostics) and let sections say so instead.
  const failed = { notebook: false, chat: false, summary: false }
  try { entries = c.journalRepo.loadEntries() } catch { failed.notebook = true }
  try { sessions = c.chatService.loadSessions() } catch { failed.chat = true }
  try { recordings = c.summaryRecordingRepo.loadRecordings() } catch { failed.summary = true }
  try { if (c.journalRepo.getLoadMeta().corrupt) failed.notebook = true } catch { /* diagnostic only */ }
  try { if (c.chatService.getLoadMeta().corrupt) failed.chat = true } catch { /* diagnostic only */ }
  return { entries, sessions, recordings, failed }
}

/** CRIT-100 — per-section couldn't-load note (never fake zeros). */
function LoadFailedNote({ app }: { app: string }) {
  return (
    <p className="empty-sub" role="status" style={{ marginTop: 10 }}>
      couldn&apos;t load your {app} — the saved data may be damaged. open {app} to see its recovery note.
    </p>
  )
}

/**
 * CRIT-076 — one common reports page replacing the three per-app stats
 * tabs. Filter chips scope sections to a single app; every number is a
 * count or a share of that app's own total (no invented denominators,
 * retiring CRIT-072's caps). Hub home stays stats-free (§1) — reports
 * is its own page, reached from the global nav.
 */
export default function ReportsPage() {
  // CRIT-083 — filter persists via the shared uiState slot (CRIT-039
  // place-keeping), validated against the known filter ids.
  const [filter, setFilterState] = useState<Filter>(() => {
    try {
      const saved = getContainer().uiStatePrefs.loadUiState().reportsFilter
      return saved && FILTERS.some((f) => f.id === saved) ? (saved as Filter) : 'all'
    } catch { return 'all' }
  })
  const setFilter = (f: Filter) => {
    setFilterState(f)
    try { getContainer().uiStatePrefs.saveUiState({ reportsFilter: f }) } catch { /* place-keeping is best-effort */ }
  }
  const [data] = useState(loadReports)
  const { entries, sessions, recordings, failed } = data
  const show = (id: AppId) => filter === 'all' || filter === id

  const linkCount = entries.filter((e) => e.links.length > 0).length
  const starredCount = entries.filter((e) => e.starred).length
  const withSummary = entries.filter((e) => e.summary).length
  const days = new Set(entries.map((e) => e.date)).size

  const totalMessages = sessions.reduce((n, s) => n + s.messages.length, 0)
  const longest = sessions.reduce((m, s) => Math.max(m, s.messages.length), 0)

  const recStats = savedRecordingStats(recordings.map((r) => r.transcript))

  return (
    <div className="home clean-home" style={{ paddingTop: 28 }}>
      <div className="bo-pagehead">
        <div>
          <h2>reports</h2>
          <p>counts across your apps, on this device. pick an app to focus.</p>
        </div>
      </div>

      {/* CRIT-101 — one single-choice filter = one select (DateSeg
          grammar, CRIT-092), not a wrapping chip row. */}
      <div className="bo-listbar">
        <TextField
          select
          size="small"
          value={filter}
          onChange={(e) => setFilter(e.target.value as Filter)}
          style={{ width: 'auto', minWidth: 168 }}
          slotProps={{ select: { 'aria-label': 'Show reports for' } }}
        >
          {FILTERS.map((f) => (
            <MenuItem key={f.id} value={f.id}>{f.label}</MenuItem>
          ))}
        </TextField>
      </div>

      {show('notebook') && (
        <section aria-label="Notebook reports" style={{ marginTop: 18 }}>
          <div className="g-panel-head">
            <h2>notebook</h2>
          </div>
          {failed.notebook ? <LoadFailedNote app="notebook" /> : (
          <StatsPanel
            stats={[
              { label: 'notes saved', value: entries.length },
              { label: 'links', value: linkCount },
              { label: 'plain notes', value: entries.length - linkCount },
              { label: 'starred', value: starredCount },
            ]}
            bars={entries.length ? [
              { label: 'with links, of notes saved', pct: (linkCount / entries.length) * 100 },
              { label: 'summarized, of notes saved', pct: (withSummary / entries.length) * 100 },
            ] : []}
            note={`${days} day${days === 1 ? '' : 's'} of saving`}
          />
          )}
        </section>
      )}

      {show('chat') && (
        <section aria-label="Chat reports" style={{ marginTop: 26 }}>
          <div className="g-panel-head">
            <h2>chat</h2>
          </div>
          {failed.chat ? <LoadFailedNote app="chat" /> : (
          <StatsPanel
            stats={[
              { label: 'chats', value: sessions.length },
              { label: 'messages', value: totalMessages },
              { label: 'longest chat', value: longest },
              { label: 'per chat', value: sessions.length ? (totalMessages / sessions.length).toFixed(1) : 0 },
            ]}
            bars={sessions.length && totalMessages ? [
              { label: 'longest chat, of all messages', pct: (longest / totalMessages) * 100 },
            ] : []}
            note="switch anytime from the chats tab"
          />
          )}
        </section>
      )}

      {show('summary') && (
        <section aria-label="Summary reports" style={{ marginTop: 26 }}>
          <div className="g-panel-head">
            <h2>summary</h2>
          </div>
          {failed.summary ? <LoadFailedNote app="summary" /> : (
          <StatsPanel
            stats={[
              { label: 'saved recordings', value: recStats.count },
              { label: 'minutes of talk', value: `${recStats.minutes} min`, sub: 'across saved recordings' },
              { label: 'saved words', value: recStats.words, sub: 'across saved recordings' },
              { label: 'avg words', value: recStats.count ? Math.round(recStats.words / recStats.count) : 0, sub: 'per recording' },
            ]}
            note="saved recordings live in the saved tab"
          />
          )}
        </section>
      )}
    </div>
  )
}
