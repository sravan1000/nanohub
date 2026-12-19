// End-to-end functional check of every nano hub page (covers the presentation
// layer, which `bun test` does not exercise: tab switches, save flows, chat
// CRUD, summary paste→save, router fallback).
// Run: `bun run verify:e2e` (dev server must be up) or E2E_BASE=<url> bun scripts/verify-e2e.mjs
// Chrome executable: $CHROME_PATH, else the default macOS Google Chrome path
// (on Linux/CI pass e.g. CHROME_PATH=/usr/bin/google-chrome).
// Screenshots land in .context/verify/.
import puppeteer from 'puppeteer-core'

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.E2E_BASE || 'http://127.0.0.1:5173'
const OUT = new URL('../.context/verify/', import.meta.url).pathname
const { mkdirSync } = await import('node:fs')
mkdirSync(OUT, { recursive: true })

const results = []
function check(name, ok, extra = '') {
  results.push({ name, ok, extra })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1280,900', '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 1280, height: 900 },
})
const page = await browser.newPage()
await page.evaluateOnNewDocument(() => {
  // Clear once per browser session, not per navigation: sections that
  // reload the page to prove persistence (settings theme/nav, CRIT-009)
  // would otherwise have their storage wiped by this very stub.
  if (!sessionStorage.getItem('__e2e_seeded')) {
    localStorage.clear()
    sessionStorage.setItem('__e2e_seeded', '1')
  }
  // Apps are gated on a tested model (settings page). Seed the always-available
  // offline model so CRUD flows can run headless; the real pick→test→select
  // UI flow is proven by .context/tmp/verify-theme.mjs.
  localStorage.setItem('nano-hub:model:v1', 'offline-basics')
  // Stub Gemini Nano so sends create threads instead of queueing offline.
  window.LanguageModel = {
    availability: async () => 'available',
    create: async () => ({
      prompt: async (p) => {
        const text = String(p || '')
        const url = (text.match(/https?:\/\/[^\s"']+/) || [''])[0]
        return `Stub reply ${url} ${text.slice(-160)}`.trim()
      },
      destroy: () => {},
    }),
  }
  // Fake SpeechRecognition so the Summary record flow is testable headless.
  // Each start() speaks exactly one canned final result.
  let n = 0
  class FakeSR {
    start() {
      n += 1
      const line = `fresh speak ${n}`
      setTimeout(() => {
        this.onresult && this.onresult({
          results: Object.assign([{ isFinal: true, 0: { transcript: line } }], { length: 1 }),
        })
      }, 120)
    }
    stop() { this.onend && this.onend() }
  }
  window.SpeechRecognition = FakeSR
})

const pageErrors = []
page.on('pageerror', (e) => pageErrors.push(String(e)))
page.on('dialog', async (d) => { try { await d.accept() } catch {} })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const bodyText = () => page.evaluate(() => document.body.innerText)
const hash = () => page.evaluate(() => location.hash)

async function goto(h) {
  await page.goto(BASE + h, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(600)
}
async function clickByText(text, tag = 'button') {
  const ok = await page.evaluate((t, tg) => {
    const els = [...document.querySelectorAll(tg)]
    const el = els.find((e) => e.innerText && e.innerText.trim().toLowerCase().includes(t.toLowerCase()))
    if (!el) return false
    el.click()
    return true
  }, text, tag)
  if (!ok) throw new Error(`no ${tag} containing "${text}"`)
  await sleep(400)
}
async function clickId(id) {
  const ok = await page.evaluate((i) => {
    const el = document.getElementById(i)
    if (!el) return false
    el.click()
    return true
  }, id)
  if (!ok) throw new Error(`no #${id}`)
  await sleep(400)
}
async function waitText(text, timeout = 8000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    if ((await bodyText()).toLowerCase().includes(text.toLowerCase())) return true
    await sleep(250)
  }
  return false
}
// Set field value via the native setter + input event (keyboard select-all is
// unreliable headless; React controlled inputs accept this).
async function typeInto(sel, text) {
  await page.evaluate((s, t) => {
    const el = document.querySelector(s)
    if (!el) throw new Error('missing ' + s)
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    setter.call(el, t)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.focus()
  }, sel, text)
  await sleep(300)
}

try {
  // ---- 1. Home → Explore ----
  await goto('/')
  check('home shows nano hub', await waitText('nano hub'))
  await clickByText('explore apps')
  check('explore opens #/apps', (await hash()) === '#/apps', await hash())
  check('apps page lists three apps', (await waitText('Nano NoteBook')) && (await waitText('Nano Chat')) && (await waitText('Nano Summary')))

  // ---- 2. Notebook: add → summarize → save ----
  await page.evaluate(() => { location.hash = '#/notebook' })
  await sleep(600)
  // CRIT-089/090 — no ask/add tabs: Create is the create entry, Chat is the ask surface.
  await page.evaluate(() => document.querySelector('button[aria-label="Create a new note"]')?.click()); await sleep(400)
  check('notebook create surface loads', await waitText('create a note'))
  check('no false save flash on fresh load', !(await bodyText()).includes('✓ saved'))
  await typeInto('#notebook-unified', 'https://vercel.com https://react.dev\nHooks make stateful logic reusable in React components.')
  check('both links detected as chips', await waitText('link kept'))
  const hasSummarizeOnAdd = await page.evaluate(() => [...document.querySelectorAll('button')].some((e) => e.innerText?.trim().toLowerCase() === 'summarize'))
  check('create note stays simple without summarize button', !hasSummarizeOnAdd)
  // Create button (back-office primary; exclude the saved-flash jump button)
  const saved = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((e) => e.classList.contains('bo-save-btn') && e.innerText?.includes('Create note'))
    if (!b || b.disabled) return false
    b.click()
    return true
  })
  check('save button enabled and clicked', saved)
  // Current contract (AGENTS.md §4): create lands directly on the notes list
  // (no "see it in notes" flash step); the background job announces staged
  // toasts and finishes with an "is ready" notification.
  check('save lands on the notes list', await page.waitForFunction(() => document.querySelectorAll('.g-row').length >= 1, { timeout: 8000 }).then(() => true).catch(() => false))
  check('background note job emits staged and ready notifications', await waitText('is ready', 8000))
  await page.screenshot({ path: OUT + 'e2e-notebook-add.png' })

  // ---- 3. Notes list: star / search / open ----
  await sleep(400)
  const rowsBefore = await page.evaluate(() => document.querySelectorAll('.g-row').length)
  check('saved note appears in notes list', rowsBefore >= 1, `${rowsBefore} rows`)
  const starBtn = await page.evaluate(() => {
    const b = document.querySelector('[aria-label^="Star "]')
    if (!b) return false
    b.click()
    return true
  })
  check('star button found and clicked', starBtn)
  check('starred state visible', await waitText('starred'))
  await typeInto('input[placeholder="filter saved notes…"]', 'vercel')
  const rowsFiltered = await page.evaluate(() => document.querySelectorAll('.g-row').length)
  check('search filter keeps matching note', rowsFiltered >= 1, `${rowsFiltered} rows`)
  await typeInto('input[placeholder="filter saved notes…"]', 'zzzznomatch')
  check('non-matching filter shows empty state', await waitText('nothing saved yet'))
  await typeInto('input[placeholder="filter saved notes…"]', '')
  const opened = await page.evaluate(() => {
    // Scope to the row: a global `aria-label^="Open "` also matches the
    // (CSS-hidden at desktop width) "Open left navigation menu" drawer
    // trigger, which element.click() would happily toggle instead.
    const b = document.querySelector('.g-row')?.querySelector('button[aria-label^="Open "]')
    if (!b) return false
    b.click()
    return true
  })
  check('open control found', opened)
  // Detail renders cleanly in read mode (no exposed textareas) with 3 tabs: note / summary / action items.
  check('detail view shows note body', await waitText('Hooks make stateful logic'))
  check('detail view shows a link', (await bodyText()).includes('vercel.com') || (await bodyText()).includes('react.dev'))
  check('detail view hides textarea until Edit is clicked', (await page.evaluate(() => document.querySelectorAll('#note-detail, #note-summary-edit, #note-actions-edit').length)) === 0)
  await page.evaluate(() => [...document.querySelectorAll('[aria-label="Note sections"] [role="tab"]')].find((e) => e.innerText?.trim().toLowerCase() === 'summary')?.click()); await sleep(300)
  check('detail summary tab renders readable summary', await waitText('summary'))
  check('detail summary is view-only with copy icon button', await page.evaluate(() => !document.querySelector('button[aria-label="Edit summary"]') && !!document.querySelector('button[aria-label="Copy summary"] svg')))
  await page.evaluate(() => [...document.querySelectorAll('[aria-label="Note sections"] [role="tab"]')].find((e) => e.innerText?.trim().toLowerCase() === 'action items')?.click()); await sleep(300)
  check('detail action items tab renders readable tasks', await waitText('todo & action items'))
  check('detail action items is view-only with copy icon button', await page.evaluate(() => !document.querySelector('button[aria-label="Edit action items"]') && !!document.querySelector('button[aria-label="Copy action items"] svg')))
  await page.evaluate(() => [...document.querySelectorAll('[aria-label="Note sections"] [role="tab"]')].find((e) => e.innerText?.trim().toLowerCase() === 'note')?.click()); await sleep(300)
  await page.screenshot({ path: OUT + 'e2e-notebook-detail.png' })

  // ---- 3b. Notebook update (CRUD-U): click Edit → Save changes → triggers background refresh ----
  await page.evaluate(() => document.querySelector('button[aria-label="Edit note"]')?.click()); await sleep(250)
  await typeInto('#note-detail', 'https://vercel.com https://react.dev\nHooks make stateful logic reusable in React components. Need to deploy updated checklist.')
  await clickByText('Save changes')
  check('update confirms', await waitText('saved', 6000) || await waitText('is ready', 6000), 'update + background refresh')
  await clickByText('all saved')

  // ---- 3c. Notebook delete + undo (CRUD-D), export ----
  const rowsNow = await page.evaluate(() => document.querySelectorAll('.g-row').length)
  await page.evaluate(() => document.querySelector('button[aria-label^="Delete "]')?.click())
  await sleep(500)
  const rowsAfterDel = await page.evaluate(() => document.querySelectorAll('.g-row').length)
  check('delete removes the row (undo offered)', rowsAfterDel === rowsNow - 1 && (await waitText('deleted', 4000)), `${rowsNow} → ${rowsAfterDel}`)
  await page.evaluate(() => [...document.querySelectorAll('.toast button')].filter((b) => b.innerText?.trim().toLowerCase() === 'undo').at(-1)?.click())
  await sleep(600)
  check('undo restores the row', (await page.evaluate(() => document.querySelectorAll('.g-row').length)) === rowsNow)
  const cdp = await page.createCDPSession()
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT })
  const { readdirSync, unlinkSync } = await import('node:fs')
  // ⋮ sits last in the notebook listbar, after the starred filter.
  const exportIsLast = await page.evaluate(() => {
    const bar = document.querySelector('.bo-listbar')
    if (!bar) return false
    const btns = [...bar.querySelectorAll('button')]
    const exportIdx = btns.findIndex((b) => b.getAttribute('aria-label') === 'Export options' && (b.innerText || '').trim() === 'export')
    const starIdx = btns.findIndex((b) => (b.getAttribute('aria-label') || '').startsWith('Starred notes'))
    return exportIdx >= 0 && exportIdx === btns.length - 1 && (starIdx === -1 || exportIdx > starIdx)
  })
  check('export menu is the last listbar control', exportIsLast)
  await page.evaluate(() => document.querySelector('button[aria-label="Export options"]')?.click()); await sleep(400)
  const selectedHiddenBefore = await page.evaluate(() => {
    const items = [...document.querySelectorAll('[role="menuitem"]')]
    return !items.some((b) => (b.innerText || '').trim().startsWith('selected ('))
  })
  check('selected options hidden with nothing ticked', selectedHiddenBefore)
  // All-notes download runs unticked — ticked, those options leave the menu.
  const staleAll = readdirSync(OUT).find((f) => /^notebook-\d{4}-\d{2}-\d{2}\.json$/.test(f))
  if (staleAll) unlinkSync(OUT + staleAll)
  await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].find((b) => b.innerText?.trim() === 'all notes (JSON)')?.click())
  await sleep(1500)
  const jsonFile = readdirSync(OUT).find((f) => /^notebook-\d{4}-\d{2}-\d{2}\.json$/.test(f))
  check('export downloads notebook JSON', !!jsonFile, jsonFile || 'no file')
  await page.keyboard.press('Escape'); await sleep(300)
  // Tick the row: the selected export item wakes up.
  await page.evaluate(() => document.querySelector('input[aria-label^="Select note"]')?.click()); await sleep(400)
  await page.evaluate(() => document.querySelector('button[aria-label="Export options"]')?.click()); await sleep(400)
  const selectedLeadsAfter = await page.evaluate(() => {
    const items = [...document.querySelectorAll('[role="menuitem"]')]
    const texts = items.map((b) => (b.innerText || '').trim())
    const first = items[0]
    const second = items[1]
    const leads = !!first && texts[0].startsWith('selected (') && !first.classList.contains('Mui-disabled') && first.getAttribute('aria-disabled') !== 'true'
    const markdownFollows = !!second && texts[1].startsWith('selected (') && !second.classList.contains('Mui-disabled')
    const allNotesHidden = !texts.some((t) => t === 'all notes (JSON)' || t === 'all notes (markdown)')
    return leads && markdownFollows && allNotesHidden
  })
  check('selected options lead and all-notes options hide after ticking a note', selectedLeadsAfter)
  await page.keyboard.press('Escape'); await sleep(300)
  await page.evaluate(() => document.querySelector('button[aria-label="Export options"]')?.click()); await sleep(400)
  const staleSelected = readdirSync(OUT).find((f) => /^notebook-selected-\d{4}-\d{2}-\d{2}\.json$/.test(f))
  if (staleSelected) unlinkSync(OUT + staleSelected)
  await page.evaluate(() => document.querySelector('button[aria-label="Export options"]')?.click()); await sleep(400)
  await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].find((b) => (b.innerText || '').trim().startsWith('selected ('))?.click())
  await sleep(1500)
  const selectedFile = readdirSync(OUT).find((f) => /^notebook-selected-\d{4}-\d{2}-\d{2}\.json$/.test(f))
  check('export selected downloads the ticked notes', !!selectedFile, selectedFile || 'no file')
  // Unticking restores the empty selection section 6b expects.
  await page.evaluate(() => document.querySelector('input[aria-label^="Select note"]')?.click()); await sleep(300)

  // ---- 4. Ask in Chat (CRIT-089: single ask surface; keyword fallback) ----
  await page.evaluate(() => { location.hash = '#/chat' }); await sleep(700)
  await typeInto('#chat-composer-input', 'vercel link?')
  await page.evaluate(() => document.querySelector('button[aria-label="Send"]')?.click()); await sleep(400)
  check('ask answers from saved note', (await waitText('Based on')) && (await bodyText()).includes('vercel.com'), 'chat keyword fallback cites the saved note')
  // cleanup: remove the ask session so section 7 still sees a first run
  await clickId('chat-tab-chats'); await sleep(500)
  await page.evaluate(() => document.querySelector('button[aria-label^="Delete "]')?.click()); await sleep(500)

  // ---- 5. Common reports (CRIT-076; per-app stats tabs retired) ----
  await page.evaluate(() => { location.hash = '#/reports' }); await sleep(700)
  const statsText = await bodyText()
  check('stats tab renders counts', /notes?\b/i.test(statsText) && /links?\b/i.test(statsText), statsText.slice(0, 120).replace(/\n/g, ' | '))

  // ---- 6. Notebook help modal + back (return from reports first) ----
  await page.evaluate(() => { location.hash = '#/notebook' }); await sleep(700)
  await page.evaluate(() => document.querySelector('button[aria-label^="About "]')?.click())
  check('help modal opens', await waitText('About'))
  await page.evaluate(() => document.querySelector('[aria-label="Close"]')?.click())
  await sleep(300)

  // ---- 6b. Notebook select all + delete selected + undo (no clear all sources) ----
  await clickId('notebook-tab-notes').catch(() => {})
  await sleep(400)
  const hasClearAllSources = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.innerText?.trim().toLowerCase() === 'clear all sources'))
  check('clear all sources removed from notes', !hasClearAllSources)
  await page.evaluate(() => document.querySelector('input[aria-label="Select all notes"]')?.click())
  await sleep(300)
  await clickByText('delete selected')
  await sleep(400)
  await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.innerText?.trim().toLowerCase() === 'delete selected')?.click())
  await sleep(500)
  check('select all + delete selected removes every row', (await page.evaluate(() => document.querySelectorAll('.g-row').length)) === 0)
  await page.evaluate(() => [...document.querySelectorAll('.toast button')].filter((b) => b.innerText?.trim().toLowerCase() === 'undo').at(-1)?.click())
  await sleep(800)
  check('delete-selected undo restores rows', (await page.evaluate(() => document.querySelectorAll('.g-row').length)) === 1) // seeds gone (CRIT-081): exactly the one saved note exists at this point

  await page.evaluate(() => document.querySelector('[aria-label="Go to home"]')?.click())
  await sleep(500)
  check('back returns to hub home', (await hash()) === '' && (await waitText('nano hub')), await hash())

  // ---- 7. Chat: start → send → rename → delete ----
  await goto('/#/chat')
  await clickId('chat-tab-chat'); await sleep(300) // restored tab may be chats (cleanup ended there)
  check('chat thread loads (home tab retired, CRIT-075)', await waitText('how can I help?'))
  await clickByText('New chat')
  await page.waitForSelector('#chat-composer-input', { timeout: 5000 }).catch(() => {})
  check('chat composer opens without crash', await page.evaluate(() => !!document.getElementById('chat-composer-input')))
  if (!(await page.evaluate(() => !!document.getElementById('chat-composer-input')))) throw new Error('composer never appeared')
  await typeInto('#chat-composer-input', 'hello nano, what do you know?')
  await page.evaluate(() => document.querySelector('button[aria-label="Send"]')?.click())
  check('chat user message appears', await waitText('hello nano, what do you know?'))
  const replyOk = await page.waitForFunction(
    () => {
      const log = document.querySelector('[aria-label="chat messages"]')
      if (!log) return false
      const msgs = log.querySelectorAll(':scope > div')
      const text = log.innerText || ''
      return msgs.length >= 2 && text.length > 'hello nano, what do you know?'.length + 10
    },
    { timeout: 12000 },
  ).then(() => true).catch(() => false)
  check('chat assistant reply appears', replyOk, 'fallback expected headless')
  await page.screenshot({ path: OUT + 'e2e-chat.png' })
  // Save the assistant answer as a notebook entry (cross-app create)
  await page.evaluate(() => document.querySelector('button[aria-label="Save to notes"]')?.click())
  await sleep(800)
  await page.evaluate(() => { location.hash = '#/notebook' })
  await sleep(700)
  await page.evaluate(() => document.getElementById('notebook-tab-notes')?.click())
  await sleep(500)
  check('chat answer saved to notebook', (await page.evaluate(() => document.querySelectorAll('.g-row').length)) === 2)
  await page.evaluate(() => { location.hash = '#/chat' })
  await sleep(700)
  await clickId('chat-tab-chats')
  check('chats tab lists the session', await waitText('hello nano'))
  const renamed = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((e) => e.getAttribute('aria-label')?.startsWith('Rename ') || (e.innerText || '').includes('Rename'))
    if (!b) return false
    b.click()
    return true
  })
  check('rename control found', renamed)
  if (renamed) {
    await typeInto('input[aria-label="Chat title"]', 'my renamed chat')
    await clickByText('Save')
    check('renamed title shows', (await waitText('my renamed chat')))
    const deleted = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((e) => e.getAttribute('aria-label')?.startsWith('Delete ') || (e.innerText || '').includes('Delete'))
      if (!b) return false
      b.click()
      return true
    })
    await sleep(600)
    // Row delete is instant + undo (CRIT-067).
    check('delete removes the session', deleted && (await page.evaluate(() => document.querySelectorAll('.gpt-session').length)) === 0)
  }
  await page.evaluate(() => { location.hash = '#/reports' }); await sleep(700)
  check('chat stats renders', await waitText('chats'))

  // ---- 8. Summary: fresh start per listen → save as tagged note (no review/upload/template, unlimited batch save) ----
  await goto('/#/summary')
  check('summary record loads (home tab retired, CRIT-075)', await waitText('new recording'))
  check('summary review tab removed', (await page.evaluate(() => !!document.getElementById('summary-tab-review'))) === false)
  check('summary upload file removed', (await page.evaluate(() => !document.querySelector('input[aria-label="Upload transcript file"]'))))
  check('summary template pills removed', (await page.evaluate(() => !document.getElementById('summary-template-label'))))
  check('summary save button visible below transcript box', (await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.innerText?.includes('Save meeting')))))
  // Seed an old note in the live box, then prove Start listening begins fresh.
  await typeInto('#live-transcript', 'OLDNOTE old onboarding flow decision to check freshness.')
  await clickByText('Start listening')
  await sleep(900)
  const live1 = await page.evaluate(() => document.querySelector('textarea')?.value || '')
  check('new listen starts fresh (no old notes)', !live1.includes('OLDNOTE') && live1.includes('fresh speak 1'), live1.slice(0, 80))
  await clickByText('Stop & save')
  await sleep(500)
  // Stop auto-saves into notes with Summary tag: toast confirms, surface is blank again, library grew.
  check('stop auto-saves with meeting-recorded toast', await waitText('meeting recorded', 4000))
  check('stop leaves a fresh blank surface', (await page.evaluate(() => document.getElementById('live-transcript')?.value ?? null)) === '')
  check('auto-saved listen lands in saved library', (await bodyText()).includes('saved (1)'))
  // Paste a >25k char meeting transcript manually and save without truncation.
  const longPasted = 'Quarterly planning decision item and follow-up checklist. '.repeat(450)
  await typeInto('#live-transcript', longPasted)
  await clickByText('Save meeting')
  await sleep(500)
  const savedLenOk = await page.evaluate(() => {
    const raw = localStorage.getItem('nano-hub:journal:v1') || '[]'
    const items = JSON.parse(raw)
    return Array.isArray(items) && items.some((n) => typeof n.content === 'string' && n.content.length > 25000)
  })
  check('long pasted meeting saves completely without 20k limit', savedLenOk && (await bodyText()).includes('saved (2)'))
  await clickByText('Start listening')
  await sleep(900)
  const live2 = await page.evaluate(() => document.querySelector('textarea')?.value || '')
  check('second listen starts fresh again', live2.includes('fresh speak 2') && !live2.includes('fresh speak 1'), live2.slice(0, 80))
  await clickByText('Stop & save')
  await sleep(500)
  check('second stop auto-saves too', (await bodyText()).includes('saved (3)') && (await page.evaluate(() => document.getElementById('live-transcript')?.value ?? null)) === '')
  await clickId('summary-tab-saved'); await sleep(400)
  check('summary saved shows tag chip', await waitText('from Nano Summary'))
  check('summary clear all removed', (await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.innerText?.trim().toLowerCase() === 'clear all'))) === false)
  check('summary row actions are compact icon buttons', await page.evaluate(() => {
    const acts = document.querySelector('.bo-row-recs .bo-row-actions')
    if (!acts) return false
    const btns = [...acts.querySelectorAll('button')]
    return btns.length === 3 && btns.every((b) => b.querySelector('svg') && !(b.innerText || '').trim())
  }))
  await page.screenshot({ path: OUT + 'e2e-summary.png' })
  // Recorded meetings also appear in NoteBook with the Summary tag.
  await page.evaluate(() => { location.hash = '#/notebook' }); await sleep(700)
  await clickId('notebook-tab-notes'); await sleep(400)
  check('summary recordings appear in notebook with Summary tag', (await waitText('from Nano Summary')) && (await bodyText()).includes('fresh speak 1'))
  // Clear empties a typed/pasted draft on record tab (two-tap arm)
  await page.evaluate(() => { location.hash = '#/summary' }); await sleep(700)
  await clickId('summary-tab-record'); await sleep(300)
  await typeInto('#live-transcript', 'Draft to clear via two-tap Clear.')
  await clickByText('Clear')
  await sleep(300)
  await clickByText('Clear')
  await sleep(400)
  check('clear empties the note', (await page.evaluate(() => (document.getElementById('live-transcript')?.value || '').trim().length)) === 0)
  await page.evaluate(() => { location.hash = '#/reports' }); await sleep(700)
  check('summary stats renders', await waitText('words'))

  // ---- 8b. Settings page (CRIT-009): sections, theme + nav apply and persist ----
  await goto('/#/settings')
  check('settings page opens on appearance (model seeded)', await waitText('navigation bar'))
  check('settings rail shape present (.app-rail in layout)', await page.evaluate(() => !!document.querySelector('.settings-layout .app-rail') && !!document.getElementById('settings-tab-appearance')))
  await clickId('settings-tab-model')
  check('model section lists catalog with seeded selection', (await waitText('offline basics')) && (await bodyText()).includes('Selected'))
  await page.screenshot({ path: OUT + 'e2e-settings-model.png' })
  await clickId('settings-tab-appearance')
  check('appearance section returns', await waitText('navigation bar'))
  const darkRadio = await page.evaluate(() => {
    const r = [...document.querySelectorAll('[role="radio"]')].find((e) => (e.innerText || '').includes('dark'))
    if (!r) return false
    r.click()
    return true
  })
  await sleep(500)
  check('theme choice applies + persists', darkRadio && (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark' && (await page.evaluate(() => localStorage.getItem('nano-hub:theme:v1'))) === 'dark')
  const navRadio = await page.evaluate(() => {
    const r = [...document.querySelectorAll('[role="radio"]')].find((e) => (e.innerText || '').includes('right sidebar'))
    if (!r) return false
    r.click()
    return true
  })
  await sleep(500)
  check('nav position applies + persists', navRadio && (await page.evaluate(() => document.querySelector('.app-shell')?.className || '')) .includes('pos-right') && (await page.evaluate(() => localStorage.getItem('nano-hub:nav:v1'))) === 'right')
  await page.reload({ waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(700)
  check('theme + nav survive reload', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark' && (await page.evaluate(() => document.querySelector('.app-shell')?.className || '')).includes('pos-right'))
  await page.screenshot({ path: OUT + 'e2e-settings-dark-right.png' })
  // restore light + left so later sections run in the default shape
  await page.evaluate(() => {
    const light = [...document.querySelectorAll('[role="radio"]')].find((e) => (e.innerText || '').trim().startsWith('light'))
    light?.click()
    const left = [...document.querySelectorAll('[role="radio"]')].find((e) => (e.innerText || '').includes('left sidebar'))
    left?.click()
  })
  await sleep(500)

  // ---- 9. Legacy hashes ----
  // Assert the app landing (rail title), not a panel: tabs now restore the
  // last-opened tab per app (CRIT-039), so panel text varies legitimately.
  await goto('/#/day1')
  check('legacy #/day1 lands on notebook', (await waitText('Nano NoteBook')))
  await goto('/#/day2')
  check('legacy #/day2 lands on chat', (await waitText('Nano Chat')))
  await goto('/#/unknown')
  check('unknown hash fails closed to home', await waitText('nano hub'))

  // ---- 10. Console / page errors ----
  check('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
} catch (e) {
  check('harness completed without throw', false, String(e).slice(0, 200))
  try { await page.screenshot({ path: OUT + 'e2e-failure.png' }) } catch {}
} finally {
  await browser.close()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
