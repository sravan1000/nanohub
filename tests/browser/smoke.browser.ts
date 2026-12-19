import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Seed the always-available model so app surfaces open in every engine;
  // the pick→test→select flow itself is covered by model-gate.spec.ts.
  await page.addInitScript(() => {
    localStorage.setItem('nano-hub:model:v1', 'offline-basics')
  })
})

test('home renders and explore lists the apps', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('your private memory that quietly grows with you.')).toBeVisible()
  await page.getByRole('button', { name: /explore apps/i }).first().click()
  await expect(page).toHaveURL(/#\/apps$/)
  await expect(page.getByText('Nano NoteBook')).toBeVisible()
  await expect(page.getByText('Nano Chat')).toBeVisible()
  await expect(page.getByText('Nano Summary')).toBeVisible()
})

test('notebook: create → search → delete → undo through the real UI', async ({ page }) => {
  await page.goto('/#/notebook')
  await page.locator('button[aria-label="Create a new note"]').click()
  await expect(page.locator('#notebook-unified')).toBeVisible()
  await page
    .locator('#notebook-unified')
    .fill('https://example.com\nship the launch checklist today')
  await page.locator('.bo-save-btn', { hasText: 'Create note' }).click()
  await expect(page.locator('.g-row').first()).toBeVisible()

  const search = page.locator('input[placeholder="filter saved notes…"]')
  await search.fill('example')
  await expect(page.locator('.g-row').first()).toBeVisible()
  await search.fill('zzzznomatch')
  await expect(page.getByText('nothing saved yet')).toBeVisible()
  await search.fill('')

  await page.locator('button[aria-label^="Delete "]').first().click()
  const deleteToast = page.locator('.toast', { hasText: 'deleted' }).last()
  await expect(deleteToast).toBeVisible()
  await expect(page.locator('.g-row')).toHaveCount(0)
  await deleteToast.getByRole('button', { name: /undo/i }).click()
  await expect(page.locator('.g-row').first()).toBeVisible()
})
