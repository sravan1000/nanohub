import { expect, test, type Page } from '@playwright/test'

const MODEL_STORAGE_KEY = 'nano-hub:model:v1'

const CATALOG_TITLES = [
  'gemini nano',
  'phi-4-mini (edge)',
  'firefox built-in ai',
  'smollm2 mini',
  'qwen mini',
  'qwen',
  'offline basics',
] as const

async function gotoModelSection(page: Page) {
  await page.goto('/#/settings')
  await page.locator('#settings-tab-model').click()
  await expect(page.locator('#settings-panel-model')).toBeVisible()
}

function selectedModelId(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), MODEL_STORAGE_KEY)
}

/** Same stub shape as scripts/verify-e2e.mjs: availability → create → prompt. */
async function stubLanguageModel(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>
    w['LanguageModel'] = {
      availability: async () => 'available',
      create: async () => ({
        prompt: async () => 'stub reply from the fake on-device model',
        destroy: () => {},
      }),
    }
  })
}

test.describe('model gate, per browser engine', () => {
  test('settings lists the full model catalog', async ({ page }) => {
    await gotoModelSection(page)
    for (const title of CATALOG_TITLES) {
      await expect(page.getByText(title, { exact: true }).first()).toBeVisible()
    }
    await expect(page.locator('.model-card')).toHaveCount(CATALOG_TITLES.length)
  })

  test('browser recommendation note matches this engine', async ({ page }, testInfo) => {
    await gotoModelSection(page)
    const note = page.locator('.model-browser-note')
    switch (testInfo.project.name) {
      case 'chromium':
        await expect(note).toContainText('chrome desktop')
        break
      case 'chromium-mobile':
        await expect(note).toContainText('chrome mobile')
        await expect(note).toContainText('not available on mobile chrome')
        break
      case 'firefox':
        await expect(note).toContainText('mozilla firefox')
        break
      case 'webkit':
        await expect(note).toContainText('safari')
        break
      default:
        throw new Error(`unhandled project ${testInfo.project.name}`)
    }
  })

  test('gemini nano probe fails honestly where the Prompt API is absent, and selects nothing', async (
    { page },
    testInfo,
  ) => {
    test.skip(
      testInfo.project.name === 'chromium',
      'chromium project covers the stubbed-Prompt-API path in the next test',
    )
    await gotoModelSection(page)
    await page.getByRole('button', { name: 'Select gemini nano' }).click()
    await expect(page.locator('.model-result.fail').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'gemini nano selected' })).toHaveCount(0)
    expect(await selectedModelId(page)).toBeNull()
  })

  test('gemini nano probe passes with a stubbed Prompt API, selects, and persists (chromium)', async (
    { page },
    testInfo,
  ) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'the stubbed built-in Prompt API path is exercised on chromium only',
    )
    await stubLanguageModel(page)
    await gotoModelSection(page)
    await page.getByRole('button', { name: 'Select gemini nano' }).click()
    await expect(page.getByRole('button', { name: 'gemini nano selected' })).toBeVisible()
    await expect(page.locator('.model-ready')).toContainText('is your model')
    expect(await selectedModelId(page)).toBe('gemini-nano')
  })

  test('offline basics probe passes in every engine and lifts the model gate', async ({ page }) => {
    await gotoModelSection(page)
    await page.getByRole('button', { name: 'Select offline basics' }).click()
    await expect(page.getByRole('button', { name: 'offline basics selected' })).toBeVisible()
    expect(await selectedModelId(page)).toBe('offline-basics')

    await page.goto('/#/notebook')
    await expect(page.getByText(/choose your model/i)).toHaveCount(0)
    await expect(page.locator('button[aria-label="Create a new note"]')).toBeVisible()
  })
})
