import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../../domain/entities/Chat'
import { getContainer } from '../container'

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try { return getContainer().chatService.loadMessages() } catch { return [] }
  })
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fallbackNote, setFallbackNote] = useState(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const send = useCallback(async () => {
    const text = input.trim()
    if (!text || loading) return
    setError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      const { messages: next, fallback } = await chatService.send(text, notebook)
      setMessages(next)
      setInput('')
      setFallbackNote(fallback)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [input, loading])

  const clear = useCallback(() => {
    if (!confirm('Clear chat history?')) return
    const { chatService } = getContainer()
    chatService.clear()
    setMessages([])
  }, [])

  return { messages, input, setInput, loading, error, fallbackNote, send, clear, bottomRef }
}
