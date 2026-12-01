import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('can load homepage', async ({ page }) => {
    await page.goto('http://localhost:3000')
    await expect(page).toHaveTitle('University of Swat')
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('h1').first()).toContainText('Quality Education')
  })
})
