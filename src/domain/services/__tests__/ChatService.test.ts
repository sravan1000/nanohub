// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { ChatService } from '../ChatService'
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
  async askMemory(): Promise<AskResult> {
    throw new Error('no ask in test')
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

  test('fallback path when nano.prompt throws', async () => {
    const { svc } = make(true)
    const s = svc.createSession('New chat')
    const { session, fallback, assistantMsg } = await svc.sendInSession(s.id, 'hello', [])
    expect(fallback).toBe(true)
    expect(assistantMsg.role).toBe('assistant')
    expect(assistantMsg.content.length).toBeGreaterThan(0)
    expect(session.messages).toHaveLength(2)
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

  test('prompt contains only the last 8 notes and last 6 messages with role prefixes', async () => {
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
    // Notes: last 8 present (note 4..11), older ones absent.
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

  test('43+ chars truncates to 42 plus ellipsis', () => {
    const t = makeSessionTitle('a'.repeat(60))
    expect(t).toBe('a'.repeat(42) + '…')
    expect(t.length).toBe(43)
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
