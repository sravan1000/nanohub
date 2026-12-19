import { useState } from 'react'
import { MenuItem, TextField } from '@mui/material'
import { getContainer } from '../application/container'
import { isSummaryNote } from '../domain/entities/JournalEntry'
import { savedRecordingStats } from '../domain/services/summaryHelpers'
import StatsPanel from './components/StatsPanel'
import StatusBanner from './components/StatusBanner'
import { PageContainer, PageHeader, SectionHeader, SurfaceCard } from './components/Surface'
import type { AppId } from '../domain/entities/AppConfig'

type Filter = 'all' | AppId

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'all apps' },
  { id: 'notebook', label: 'notebook' },
  { id: 'chat', label: 'chat' },
  { id: 'summary', label: 'summary' },
  { id: 'export', label: 'export' },
]

function loadReports() {
  const c = getContainer()
  let entries: ReturnType<(typeof c.journalRepo)['loadEntries']> = []
  let sessions: ReturnType<(typeof c.chatService)['loadSessions']> = []
  let videos: ReturnType<(typeof c.videoService)['loadVideos']> = []
  const failed = { notebook: false, chat: false, summary: false, export: false }
  try { entries = c.journalRepo.loadEntries() } catch { failed.notebook = true; failed.summary = true }
  try { sessions = c.chatService.loadSessions() } catch { failed.chat = true }
  try { videos = c.videoService.loadVideos() } catch { failed.export = true }
  try { if (c.journalRepo.getLoadMeta().corrupt) failed.notebook = true } catch { /* diagnostic only */ }
  try { if (c.chatService.getLoadMeta().corrupt) failed.chat = true } catch { /* diagnostic only */ }
  return { entries, sessions, videos, failed }
}

/** CRIT-100 — per-section couldn't-load note (never fake zeros). */
function LoadFailedNote({ app }: { app: string }) {
  return (
    <StatusBanner tone="warning">
      couldn&apos;t load your {app} — the saved data may be damaged. open {app} to see its recovery note.
    </StatusBanner>
  )
}

/**
 * CRIT-076 — one common reports page using shared PageContainer, PageHeader,
 * SurfaceCard, SectionHeader, and StatsPanel so it matches every app screen.
 */
export default function ReportsPage() {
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
  const { entries, sessions, videos, failed } = data
  const show = (id: AppId) => filter === 'all' || filter === id

  const summaryNotes = entries.filter(isSummaryNote)
  const linkCount = entries.filter((e) => e.links.length > 0).length
  const starredCount = entries.filter((e) => e.starred).length
  const withSummary = entries.filter((e) => e.summary).length
  const days = new Set(entries.map((e) => e.date)).size

  const totalMessages = sessions.reduce((n, s) => n + s.messages.length, 0)
  const longest = sessions.reduce((m, s) => Math.max(m, s.messages.length), 0)

  const recStats = savedRecordingStats(summaryNotes.map((r) => r.content))

  const readyExports = videos.filter((x) => x.status === 'ready').length
  const workingExports = videos.filter((x) => x.status === 'processing' || x.status === 'awaiting-approval').length
  const notesTurnedExports = videos.reduce((sum, x) => sum + x.noteIds.length, 0)

  return (
    <PageContainer>
      <PageHeader
        headingAs="h1"
        kicker="overview"
        title="reports"
        subtitle="counts across your apps, on this device. pick an app to focus."
        actions={(
          <TextField
            select
            size="small"
            className="reports-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
            style={{ width: 'auto', minWidth: 168 }}
            slotProps={{ select: { 'aria-label': 'Show reports for' } }}
          >
            {FILTERS.map((f) => (
              <MenuItem key={f.id} value={f.id}>{f.label}</MenuItem>
            ))}
          </TextField>
        )}
      />

      <div className="ui-stack">
        {show('notebook') && (
          <SurfaceCard as="section" aria-label="Notebook reports">
            <SectionHeader title="notebook" meta={`${entries.length} total`} />
            {failed.notebook ? (
              <LoadFailedNote app="notebook" />
            ) : (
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
          </SurfaceCard>
        )}

        {show('chat') && (
          <SurfaceCard as="section" aria-label="Chat reports">
            <SectionHeader title="chat" meta={`${sessions.length} total`} />
            {failed.chat ? (
              <LoadFailedNote app="chat" />
            ) : (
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
          </SurfaceCard>
        )}

        {show('summary') && (
          <SurfaceCard as="section" aria-label="Summary reports">
            <SectionHeader title="summary" meta={`${recStats.count} total`} />
            {failed.summary ? (
              <LoadFailedNote app="summary" />
            ) : (
              <StatsPanel
                stats={[
                  { label: 'saved recordings', value: recStats.count },
                  { label: 'minutes of talk', value: `${recStats.minutes} min`, sub: 'across saved recordings' },
                  { label: 'saved words', value: recStats.words, sub: 'across saved recordings' },
                  { label: 'avg words', value: recStats.count ? Math.round(recStats.words / recStats.count) : 0, sub: 'per recording' },
                ]}
                note="recorded meetings live in your notes with the Summary tag"
              />
            )}
          </SurfaceCard>
        )}

        {show('export') && (
          <SurfaceCard as="section" aria-label="Export reports">
            <SectionHeader title="export" meta={`${videos.length} total`} />
            {failed.export ? (
              <LoadFailedNote app="export" />
            ) : (
              <StatsPanel
                stats={[
                  { label: 'exports on the board', value: videos.length },
                  { label: 'ready to download', value: readyExports },
                  { label: 'in scripting or approval', value: workingExports },
                  { label: 'notes turned into exports', value: notesTurnedExports, sub: 'across all exports' },
                ]}
                note="videos, slide decks and podcast episodes are made from your notebook notes, right here in the export app"
              />
            )}
          </SurfaceCard>
        )}
      </div>
    </PageContainer>
  )
}
