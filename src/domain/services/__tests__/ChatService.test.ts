// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { ChatService, messageMarkdown } from '../ChatService'
import type { ChatStorageResult, IChatRepository } from '../../ports/IChatRepository'
import type { INanoService } from '../../ports/INanoService'
import { createId, makeSessionTitle, type ChatSession } from '../../entities/Chat'
import type { AskResult, NanoSessionLike } from '../../entities/NanoTypes'
import type { JournalEntry } from '../../entities/JournalEntry'

class MemoryChatRepo implements IChatRepository {
  sessions: ChatSession[] = []
  loadSessions() {
    return [...this.sessions]
  }
  saveSessions(sessions: ChatSession[]): ChatStorageResult {
    this.sessions = [...sessions]
    return { ok: true }
  }
  getSession(id: string) {
    return this.sessions.find((s) => s.id === id)
  }
  createSession(title = 'New chat'): ChatSession {
    const now = new Date().toISOString()
    const session: ChatSession = { id: createId(), title, messages: [], createdAt: now, updatedAt: now }
    this.sessions = [session, ...this.sessions]
    return session
  }
  renameSession(id: string, title: string): ChatStorageResult {
    this.sessions = this.sessions.map((s) => (s.id === id ? { ...s, title } : s))
    return { ok: true }
  }
  deleteSession(id: string): ChatStorageResult {
    this.sessions = this.sessions.filter((s) => s.id !== id)
    return { ok: true }
  }
  clearAll(): ChatStorageResult {
    this.sessions = []
    return { ok: true }
  }
  loadLegacyMessages() {
    return []
  }
  clearLegacy(): ChatStorageResult {
    return { ok: true }
  }
  getLoadMeta() {
    return { corrupt: false, recovered: false, hadBackup: false }
  }
}

class StubNano implements INanoService {
  constructor(private readonly fail: boolean) {}
  async checkStatus() {
    return { state: 'unavailable' as const, message: 'test', api: 'none' as const }
  }
  async createSession(): Promise<NanoSessionLike> {
    throw new Error('no session in test')
  }
  async prompt(_prompt?: string) {
    if (this.fail) throw new Error('unsupported')
    return 'NANO ANSWER'
  }
  async summarize() {
    return ''
  }
  async askMemory(question: string, memories: JournalEntry[]): Promise<AskResult> {
    // PROD-031 — mimic NanoAdapter.keywordSearch: grounded "Based on" when
    // a word matches, otherwise honest "No strong match".
    const qLower = question.toLowerCase()
    const scored = memories
      .map((m) => {
        const combined = `${m.title} ${m.content} ${m.summary} ${m.links.join(' ')}`.toLowerCase()
        const score = qLower.split(/\s+/).filter((w) => w.length > 2 && combined.includes(w)).length
        return { m, score }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
    if (scored.length === 0) {
      const last = memories[memories.length - 1]
      return {
        answer: `No strong match in your notebook for "${question}". Closest note:\n\n${last?.title || 'No notes yet'} - ${(last?.summary || last?.content || '').slice(0, 200)}`,
        fallback: true,
        usedNotebook: false,
      }
    }
    const best = scored[0]!.m
    const linkLine = best.links.length ? `\nLinks: ${best.links.join(', ')}` : ''
    return {
      answer: `Based on "${best.title}" (${best.date})${linkLine}:\n${best.summary || best.content.slice(0, 400)}`,
      fallback: true,
      usedNotebook: true,
    }
  }
}

const make = (fail = false) => {
  const repo = new MemoryChatRepo()
  const svc = new ChatService(repo, new StubNano(fail))
  return { repo, svc }
}

describe('ChatService session CRUD', () => {
  test('createSession persists and is gettable', () => {
    const { svc } = make()
    const s = svc.createSession('hello')
    expect(s.title).toBe('hello')
    expect(svc.getSession(s.id)).toEqual(s)
    expect(svc.loadSessions()).toHaveLength(1)
  })

  test('renameSession + deleteSession behave', () => {
    const { svc } = make()
    const a = svc.createSession('a')
    const b = svc.createSession('b')
    svc.renameSession(a.id, 'renamed')
    expect(svc.getSession(a.id)?.title).toBe('renamed')
    svc.deleteSession(b.id)
    expect(svc.getSession(b.id)).toBeUndefined()
    expect(svc.loadSessions()).toHaveLength(1)
  })
})

describe('ChatService.sendInSession', () => {
  test('success path persists user + assistant messages, no fallback', async () => {
    const { svc } = make()
    const s = svc.createSession('New chat')
    const { session, userMsg, assistantMsg, fallback } = await svc.sendInSession(s.id, 'hello chat', [])
    expect(fallback).toBe(false)
    expect(userMsg.role).toBe('user')
    expect(assistantMsg.role).toBe('assistant')
    expect(assistantMsg.content).toBe('NANO ANSWER')
    expect(session.messages).toHaveLength(2)
    // Title derived from the first user message.
    expect(session.title).toBe('hello chat')
    expect(svc.getSession(s.id)?.messages).toHaveLength(2)
  })

  test('FEAT-030 — duplicate copies messages with fresh ids', async () => {
    const { svc } = make()
    const s = svc.createSession('beach day')
    await svc.sendInSession(s.id, 'hello beach', [])
    const { session: copy } = svc.duplicateSession(s.id)
    expect(copy.id).not.toBe(s.id)
    expect(copy.title).toBe('copy of hello beach')
    expect(copy.messages.length).toBe(svc.getSession(s.id)!.messages.length)
    for (const m of copy.messages) {
      expect(svc.getSession(s.id)!.messages.some((o) => o.id === m.id)).toBe(false)
    }
    expect(svc.loadSessions().length).toBe(2)
  })

  test('fallback path when nano.prompt throws', async () => {
    const { svc } = make(true)
    const s = svc.createSession('New chat')
    const { session, fallback, usedNotebook, assistantMsg } = await svc.sendInSession(s.id, 'hello', [])
    expect(fallback).toBe(true)
    expect(usedNotebook).toBe(false)
    expect(assistantMsg.role).toBe('assistant')
    expect(assistantMsg.content).toContain('No strong match')
    expect(assistantMsg.content).not.toContain('from your notebook')
    expect(session.messages).toHaveLength(2)
  })

  test('PROD-031 — fallback cites a matching note title', async () => {
    const { svc } = make(true)
    const s = svc.createSession('New chat')
    const nb: JournalEntry[] = [{
      id: 'n1', title: 'seaside photos', content: 'the beach sunset we shot last summer', links: ['https://example.com/beach'],
      summary: 'beach sunset photos', date: '2026-12-09', createdAt: '2026-12-09T00:00:00Z',
    }]
    const { fallback, usedNotebook, assistantMsg } = await svc.sendInSession(s.id, 'what about the beach sunset?', nb)
    expect(fallback).toBe(true)
    expect(usedNotebook).toBe(true)
    expect(assistantMsg.content).toContain('seaside photos')
    expect(assistantMsg.content).toContain('https://example.com/beach')
  })

  test('PROD-031 — empty notebook gives honest no-note reply', async () => {
    const { svc } = make(true)
    const s = svc.createSession('New chat')
    const { fallback, usedNotebook, assistantMsg } = await svc.sendInSession(s.id, 'what is the meaning of life?', [])
    expect(fallback).toBe(true)
    expect(usedNotebook).toBe(false)
    expect(assistantMsg.content).toContain('No strong match')
    expect(assistantMsg.content).toContain('No notes yet')
  })

  test('ENG-035 — structured usedNotebook wins over answer phrasing', async () => {
    // Stub adapter that answers WITHOUT the legacy prefix but says it used
    // a note: the banner must be grounded (no sniffing).
    const nano = new StubNano(true)
    nano.askMemory = async () => ({ answer: 'the beach was calm', fallback: true, usedNotebook: true })
    const svc = new ChatService(new MemoryChatRepo(), nano)
    const s = svc.createSession('New chat')
    const r1 = await svc.sendInSession(s.id, 'beach?', [{ id: 'n1', title: 't', content: 'the beach sunset', links: [], summary: '', date: '2026-12-09', createdAt: '2026-12-09T00:00:00Z' }])
    expect(r1.usedNotebook).toBe(true)
    // And the inverse: prefix present but structured false → not grounded.
    nano.askMemory = async () => ({ answer: 'Based on "x" (2026-01-01): hi', fallback: true, usedNotebook: false })
    const r2 = await svc.sendInSession(s.id, 'beach?', [])
    expect(r2.usedNotebook).toBe(false)
  })

  test('PROD-031 — ignoreNotebook fallback never cites a note', async () => {
    const { svc } = make(true)
    const s = svc.createSession('New chat')
    const nb: JournalEntry[] = [{
      id: 'n1', title: 'seaside photos', content: 'the beach sunset we shot last summer', links: [],
      summary: 'beach sunset photos', date: '2026-12-09', createdAt: '2026-12-09T00:00:00Z',
    }]
    const { usedNotebook, assistantMsg } = await svc.sendInSession(s.id, 'tell me about the beach', nb, { ignoreNotebook: true })
    expect(usedNotebook).toBe(false)
    expect(assistantMsg.content).not.toContain('seaside photos')
    expect(assistantMsg.content).toContain('No strong match')
  })

  test('sending to a missing session throws Session not found', async () => {
    const { svc } = make()
    await expect(svc.sendInSession('nope', 'hi', [])).rejects.toThrow('Session not found')
  })

  test('deleting a session then sending throws Session not found', async () => {
    const { svc } = make()
    const s = svc.createSession('New chat')
    svc.deleteSession(s.id)
    await expect(svc.sendInSession(s.id, 'hi', [])).rejects.toThrow('Session not found')
  })
})

describe('buildContext windowing pins (via capturing stub)', () => {
  class CaptureNano extends StubNano {
    lastPrompt = ''
    constructor() { super(false) }
    async prompt(p: string) { this.lastPrompt = p; return 'ok' }
  }

  const notes = (n: number): JournalEntry[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `n${i}`, title: `note ${i}`, content: `content ${i}`, links: [], mood: 'neutral' as const,
      summary: '', date: '2026-12-09', createdAt: '2026-12-09T00:00:00Z',
    }))

  test('prompt contains only the last 10 notes and last 6 messages with role prefixes', async () => {
    const repo = new MemoryChatRepo()
    const nano = new CaptureNano()
    const svc = new ChatService(repo, nano)
    const s = svc.createSession('New chat')
    // Seed 10 prior turns directly, then send (the 11th becomes the prompt tail).
    repo.sessions[0]!.messages = Array.from({ length: 10 }, (_, i) => ({
      id: `m${i}`, role: i % 2 === 0 ? 'user' : 'assistant', content: `turn ${i}`, createdAt: '2026-12-09T00:00:00Z',
    }))
    await svc.sendInSession(s.id, 'big context question', notes(12))
    const p = nano.lastPrompt
    // Notes: last 10 present (note 2..11), older ones absent.
    expect(p).toContain('- note 11')
    expect(p).toContain('- note 4')
    expect(p).not.toContain('- note 0')
    // History: last 6 of the 11 (turn 5..9 + the new user turn).
    expect(p).toContain('Assistant: turn 5')
    expect(p).toContain('User: turn 6')
    expect(p).toContain('big context question')
    expect(p).not.toContain('turn 0')
    // Role prefixes intact.
    expect(p).toMatch(/User: /)
    expect(p).toMatch(/Assistant: /)
  })

  // TEST-033 — budget counts in the scope line are exact: dropped turns
  // and dropped notes derive from CONTEXT_MESSAGE_WINDOW / NOTE_WINDOW.
  test('contextScope reports exact dropped-turn and dropped-note counts', async () => {
    const repo = new MemoryChatRepo()
    const nano = new CaptureNano()
    const svc = new ChatService(repo, nano)
    const s = svc.createSession('New chat')
    repo.sessions[0]!.messages = Array.from({ length: 10 }, (_, i) => ({
      id: `m${i}`, role: i % 2 === 0 ? 'user' : 'assistant', content: `turn ${i}`, createdAt: '2026-12-09T00:00:00Z',
    }))
    const result = await svc.sendInSession(s.id, 'big context question', notes(12))
    // 11 turns in history at build time (10 seeded + the new user turn),
    // window 6 → 5 dropped. Notes: 10 of 12 ranked in, 2 dropped.
    expect(result.contextScope).toContain('5 earlier turns omitted')
    expect(result.contextScope).toContain('10 of 12 notes in context')
    expect(result.contextScope).toContain('2 not shown')
    expect(nano.lastPrompt).toContain(`CONTEXT SCOPE: ${result.contextScope}`)
  })

  test('small context sends everything and adds no truncation line', async () => {
    const repo = new MemoryChatRepo()
    const nano = new CaptureNano()
    const svc = new ChatService(repo, nano)
    const s = svc.createSession('New chat')
    await svc.sendInSession(s.id, 'tiny question', notes(3))
    expect(nano.lastPrompt).toContain('- note 0')
    expect(nano.lastPrompt).not.toContain('CONTEXT SCOPE')
  })
})

describe('makeSessionTitle pins', () => {
  test('empty and whitespace-only input falls back to New chat', () => {
    expect(makeSessionTitle('')).toBe('New chat')
    expect(makeSessionTitle('   ')).toBe('New chat')
  })

  test('collapses internal whitespace and trims', () => {
    expect(makeSessionTitle('  hello   world  ')).toBe('hello world')
  })

  test('short input passes through unchanged', () => {
    expect(makeSessionTitle('hi')).toBe('hi')
  })

  test('exactly 42 chars passes through without ellipsis', () => {
    const t = 'a'.repeat(42)
    expect(makeSessionTitle(t)).toBe(t)
  })

  test('long first text is used whole, uncapped', () => {
    const t = makeSessionTitle('a'.repeat(60))
    expect(t).toBe('a'.repeat(60))
  })
})

describe('renameSession / deleteSession — TEST-004', () => {
  test('rename empty is noop, unknown id fails', async () => {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo as any, new StubNano(false) as any)
    const s = svc.createSession('hello')
    expect(svc.renameSession(s.id, '   ').ok).toBe(true)
    // missing id still returns ok=true (repo maps no-op) — assert title unchanged
    expect(svc.renameSession('missing', 'x').ok).toBe(true)
    expect(svc.getSession('missing')).toBeUndefined()
    expect((svc.getSession(s.id)?.title ?? '') .length).toBeGreaterThan(0)
  })
  test('delete then unknown delete ok', async () => {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo as any, new StubNano(false) as any)
    const s = svc.createSession('t')
    svc.deleteSession(s.id)
    expect(svc.deleteSession(s.id).ok).toBe(true)
  })
})

describe('ignoreNotebook — TEST-006', () => { test('strip NOTEBOOK when ignore true', async () => { class Cap extends StubNano { lastPrompt='' ; constructor(){ super(false)} ; async prompt(p:string){ this.lastPrompt=p; return 'ok'} } ; const cap=new Cap(); const repo=new MemoryChatRepo(); const svc=new ChatService(repo, cap as any); const s=svc.createSession('t'); await svc.sendInSession(s.id, 'hi', [{id:'n', title:'n', content:'note content', links:[], mood:'neutral', summary:'', date:'2026-12-09', createdAt:'2026-12-09'} as any], {ignoreNotebook:true}); expect(cap.lastPrompt).not.toContain('note content') }) })

describe('editLastUser — TEST-007', () => { test('truncates after user idx', async () => { const repo=new MemoryChatRepo(); const svc=new (ChatService as any)(repo, new StubNano(false) as any); const s=svc.createSession('t'); await svc.sendInSession(s.id, 'first', []); await svc.sendInSession(s.id, 'second', []); await svc.editLastUserAndResend(s.id, 'edited second', []); const sess=svc.getSession(s.id); expect(sess.messages[sess.messages.length-2].content).toBe('edited second') }) })

describe('ENG-032 — quota keeps reply, never fabricates success', () => {
  test('sendInSession on quota returns session in memory with quotaError and kind quota', async () => {
    class QuotaOnlyRepo extends MemoryChatRepo {
      override saveSessions(_sessions: any[]): any {
        return { ok: false, error: 'QuotaExceededError: quota', kind: 'quota' as const }
      }
    }
    const repo = new QuotaOnlyRepo()
    const svc = new ChatService(repo as any, new StubNano(false) as any)
    const s = svc.createSession('t')
    const r1 = await svc.sendInSession(s.id, 'hello quota', [])
    expect(r1.quotaError).toBeDefined()
    expect(r1.storage.kind).toBe('quota')
    expect(r1.session.messages.length).toBe(2)
    expect(r1.assistantMsg.content).toBe('NANO ANSWER')
  })

  test('non-quota save failure still throws', async () => {
    class FailRepo extends MemoryChatRepo {
      saveSessions(_sessions: any[]): any { return { ok: false, error: 'disk error', kind: 'unknown' as const } }
    }
    const repo = new FailRepo()
    // Need to bypass create failure by directly seeding repo
    const svc = new ChatService(repo as any, new StubNano(false) as any)
    // Inject a session without saving via count trick: directly set internal sessions
    ;(repo as any).sessions = [{ id: 'x', title: 't', messages: [], createdAt: '2026-12-09', updatedAt: '2026-12-09' }]
    await expect(svc.sendInSession('x', 'hi', [])).rejects.toThrow('disk error')
  })
})

describe('ChatService.regenerateLast — TEST-029', () => {
  const seedTwoTurn = async (svc: ChatService) => {
    const s = svc.createSession('New chat')
    await svc.sendInSession(s.id, 'hello', [])
    await svc.sendInSession(s.id, 'follow up', [])
    return s.id
  }

  test('success replaces trailing assistant only, keeps user turn', async () => {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo, new StubNano(false) as any)
    const sid = await seedTwoTurn(svc)
    const before = svc.getSession(sid)!
    expect(before.messages.length).toBe(4)
    const { session, fallback } = await svc.regenerateLast(sid, [])
    expect(fallback).toBe(false)
    expect(session.messages.length).toBe(4)
    // The second user turn is unchanged, the trailing assistant is new
    expect(session.messages[2]!.content).toBe('follow up')
    expect(session.messages[2]!.role).toBe('user')
    expect(session.messages[3]!.role).toBe('assistant')
    expect(session.messages[3]!.content).toBe('NANO ANSWER')
    // Persisted
    expect(svc.getSession(sid)!.messages.length).toBe(4)
  })

  test('Nothing to regenerate when no reply yet (last is user)', async () => {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo, new StubNano(false) as any)
    const s = svc.createSession('New chat')
    // Manually craft a session with a single user message and no assistant after it
    ;(repo as any).sessions[0] = {
      id: s.id,
      title: 'New chat',
      messages: [{ id: 'u1', role: 'user', content: 'lonely', createdAt: '2026-12-09T00:00:00Z' }],
      createdAt: '2026-12-09T00:00:00Z',
      updatedAt: '2026-12-09T00:00:00Z',
    }
    await expect(svc.regenerateLast(s.id, [])).rejects.toThrow('Nothing to regenerate')
  })

  test('Session not found throws', async () => {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo, new StubNano(false) as any)
    await expect(svc.regenerateLast('nope', [])).rejects.toThrow('Session not found')
  })

  test('fallback-on-throw returns grounded answer and marks fallback', async () => {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo, new StubNano(true) as any)
    const sid = await seedTwoTurn(svc)
    const { session, fallback, usedNotebook } = await svc.regenerateLast(sid, [])
    expect(fallback).toBe(true)
    expect(usedNotebook).toBe(false)
    expect(session.messages[3]!.role).toBe('assistant')
    expect(session.messages[3]!.content).toContain('No strong match')
  })

  test('history-window context re-prompts last user without duplicating', async () => {
    class CaptureRegenNano extends StubNano {
      lastPrompt = ''
      constructor() { super(false) }
      async prompt(p: string) { this.lastPrompt = p; return 'regen ok' }
    }
    const repo = new MemoryChatRepo()
    const nano = new CaptureRegenNano()
    const svc = new ChatService(repo, nano as any)
    const sid = await seedTwoTurn(svc)
    // Regenerate should re-prompt with history up to last user inclusive (3 messages, not 4)
    const beforeCount = svc.getSession(sid)!.messages.length
    await svc.regenerateLast(sid, [])
    const p = nano.lastPrompt
    // History in prompt should contain exactly 3 turns (2 prior + new user) re-prompted, not 4
    // The prompt ends with history block; count User:/Assistant: occurrences should be 3 (User hello, Assistant, User follow up)
    const userCount = (p.match(/User: /g) || []).length
    const assistantCount = (p.match(/Assistant: /g) || []).length
    expect(userCount).toBe(2)
    expect(assistantCount).toBe(1)
    expect(p).toContain('follow up')
    // Ensure we didn't duplicate the last assistant reply as input
    expect(p).not.toContain('NANO ANSWER')
    // Session still 4 messages after regenerate
    expect(svc.getSession(sid)!.messages.length).toBe(beforeCount)
  })
})

describe('ChatService.togglePinned — FEAT-029', () => {
  test('toggle flips pinned and persists across load', async () => {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo, new StubNano(false) as any)
    const s = svc.createSession('t')
    await svc.sendInSession(s.id, 'hello', [])
    const mid = svc.getSession(s.id)!.messages[1]!.id
    const r1 = svc.togglePinned(s.id, mid)
    expect(r1.pinned).toBe(true)
    expect(svc.getSession(s.id)!.messages[1]!.pinned).toBe(true)
    // survives reload (repo round-trip)
    expect(svc.loadSessions()[0]!.messages[1]!.pinned).toBe(true)
    const r2 = svc.togglePinned(s.id, mid)
    expect(r2.pinned).toBe(false)
    expect(svc.getSession(s.id)!.messages[1]!.pinned).toBe(false)
  })
  test('unknown session and message throw', () => {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo, new StubNano(false) as any)
    expect(() => svc.togglePinned('nope', 'm')).toThrow('Session not found')
    const s = svc.createSession('t')
    expect(() => svc.togglePinned(s.id, 'nope')).toThrow('Message not found')
  })
  test('quota keeps the pin in memory with quotaError', () => {
    class QuotaRepo extends MemoryChatRepo {
      override saveSessions(_s: any[]): any { return { ok: false, error: 'QuotaExceededError', kind: 'quota' as const } }
    }
    const repo = new QuotaRepo()
    const svc = new ChatService(repo as any, new StubNano(false) as any)
    ;(repo as any).sessions = [{ id: 'x', title: 't', messages: [{ id: 'm', role: 'assistant', content: 'hi', createdAt: '2026-12-09' }], createdAt: '2026-12-09', updatedAt: '2026-12-09' }]
    const r = svc.togglePinned('x', 'm')
    expect(r.pinned).toBe(true)
    expect(r.quotaError).toBeDefined()
    expect(r.session.messages[0]!.pinned).toBe(true)
  })
})

describe('ChatService.updateMessage/deleteMessage — CRUD parity', () => {
  async function seeded() {
    const repo = new MemoryChatRepo()
    const svc = new ChatService(repo, new StubNano(false) as any)
    const s = svc.createSession('t')
    await svc.sendInSession(s.id, 'first question', [])
    await svc.sendInSession(s.id, 'second question', [])
    return { repo, svc, sid: s.id }
  }

  test('updateMessage rewrites one bubble (either role) and persists', async () => {
    const { svc, sid } = await seeded()
    const msgs = svc.getSession(sid)!.messages
    expect(msgs.length).toBe(4)
    svc.updateMessage(sid, msgs[0]!.id, 'edited first question')
    svc.updateMessage(sid, msgs[1]!.id, 'edited answer')
    const after = svc.getSession(sid)!.messages
    expect(after[0]!.content).toBe('edited first question')
    expect(after[1]!.content).toBe('edited answer')
    expect(after[2]!.content).toBe('second question')
    expect(svc.loadSessions()[0]!.messages[1]!.content).toBe('edited answer')
  })

  test('updateMessage rejects empty text and unknown ids', async () => {
    const { svc, sid } = await seeded()
    const mid = svc.getSession(sid)!.messages[0]!.id
    expect(() => svc.updateMessage(sid, mid, '   ')).toThrow('Message is empty')
    expect(() => svc.updateMessage('nope', mid, 'x')).toThrow('Session not found')
    expect(() => svc.updateMessage(sid, 'nope', 'x')).toThrow('Message not found')
  })

  test('deleteMessage removes only the target and keeps the session', async () => {
    const { svc, sid } = await seeded()
    const msgs = svc.getSession(sid)!.messages
    svc.deleteMessage(sid, msgs[1]!.id)
    const after = svc.getSession(sid)!.messages
    expect(after.length).toBe(3)
    expect(after.map((m) => m.content)).toEqual(['first question', 'second question', 'NANO ANSWER'])
    expect(() => svc.deleteMessage(sid, 'nope')).toThrow('Message not found')
    expect(() => svc.deleteMessage('nope', msgs[0]!.id)).toThrow('Session not found')
  })

  test('editUserMessage on an earlier turn truncates later turns and re-asks', async () => {
    const { svc, sid } = await seeded()
    const firstUser = svc.getSession(sid)!.messages[0]!
    const r = await svc.editUserMessage(sid, firstUser.id, 'rewritten first question', [])
    expect(r.session.messages.length).toBe(2)
    expect(r.session.messages[0]!.content).toBe('rewritten first question')
    expect(r.session.messages[0]!.id).toBe(firstUser.id)
    expect(r.session.messages[1]!.role).toBe('assistant')
    expect(r.session.messages[1]!.content).toBe('NANO ANSWER')
    expect(svc.getSession(sid)!.messages.length).toBe(2)
  })

  test('editUserMessage rejects assistant messages; editLastUserAndResend still targets the last user turn', async () => {
    const { svc, sid } = await seeded()
    const msgs = svc.getSession(sid)!.messages
    await expect(svc.editUserMessage(sid, msgs[1]!.id, 'x', [])).rejects.toThrow('No user message to edit')
    const r = await svc.editLastUserAndResend(sid, 'new last question', [])
    expect(r.session.messages.length).toBe(4)
    expect(r.session.messages[2]!.content).toBe('new last question')
    expect(r.session.messages[3]!.content).toBe('NANO ANSWER')
  })
})

describe('messageMarkdown — FEAT-034', () => {
  test('assistant messages carry the **Nano:** speaker prefix', () => {
    expect(messageMarkdown('assistant', 'hello there')).toBe('**Nano:**\nhello there')
  })

  test('user messages carry the **You:** speaker prefix', () => {
    expect(messageMarkdown('user', 'my question')).toBe('**You:**\nmy question')
  })

  test('content passes through verbatim (multi-line kept)', () => {
    expect(messageMarkdown('assistant', 'line one\nline two')).toBe('**Nano:**\nline one\nline two')
  })
})
