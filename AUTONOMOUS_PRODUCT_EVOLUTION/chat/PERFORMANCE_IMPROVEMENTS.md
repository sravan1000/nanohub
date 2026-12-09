# Chat — Performance Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [ ] PERF-001: Every message row animates with `motion.div` enter + the container re-renders on *any* `input` keystroke.
  - Problem: `NanoChat.tsx` wraps each `chat-row` in `motion.div`; typing in the composer re-renders the whole message list.
  - Solution: memoize the message list (`React.memo` row) so input keystrokes don't re-animate bubbles.
  - User impact: Medium. Priority: Medium.
  - Validation: typing with 200 messages shows no bubble re-animation in the profiler.
  - Status: Identified.

- [ ] PERF-002: `useChat` bottom-scroll effect fires `scrollIntoView({smooth})` on every `messages`/`loading` change, even when the user scrolled up to read history.
  - Problem: `useChat.ts` `bottomRef.current?.scrollIntoView` is unconditional; it yanks the viewport mid-read.
  - Solution: only auto-scroll when the last message is near the bottom (or when `loading` just finished).
  - User impact: Medium. Priority: High.
  - Validation: scroll up mid-chat, send a message, viewport stays put.
  - Status: Identified.

- [ ] PERF-003: `totalMessages` and `longest` recompute over every session on every render with `reduce`.
  - Problem: `NanoChat.tsx` recomputes aggregates from full message arrays each render.
  - Solution: `useMemo` on `[c.sessions]`.
  - User impact: Low. Priority: Low.
  - Validation: keystroke renders don't walk all messages; output identical.
  - Status: Identified.

- [ ] PERF-004: Session previews slice the last message on every render for every session.
  - Problem: `s.messages[s.messages.length - 1]?.content?.slice(0, 64)` runs per session per render.
  - Solution: memoize previews on `[c.sessions]`.
  - User impact: Low. Priority: Low.
  - Validation: identical previews; no array walk per keystroke.
  - Status: Identified.

- [ ] PERF-005: `saveAsNote` and `copyMessage` both use raw `setTimeout` — stacked timeouts from rapid clicks aren't cleared.
  - Problem: `NanoChat.tsx` timers never clear on unmount, so state updates can land on unmounted components.
  - Solution: guard with a mounted ref, or store/clear timeout ids.
  - User impact: Low. Priority: Medium.
  - Validation: unmount mid-flash logs no set-state-on-unmounted warning.
  - Status: Identified.
