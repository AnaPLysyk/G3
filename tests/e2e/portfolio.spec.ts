import { expect, test } from '@playwright/test'

// O portfólio roda dentro de um iframe (src/App.tsx).
const portfolio = (page: import('@playwright/test').Page) => page.frameLocator('iframe.prototype-frame')

test('visitante vê o portfólio público sem pedir login', async ({ page }) => {
  await page.goto('/')
  await expect(portfolio(page).locator('body')).toContainText('Ana Paula')
  await expect(portfolio(page).locator('#editorLogin')).toBeHidden()
})

test('senha inválida no login do editor mostra erro e não abre o editor', async ({ page }) => {
  await page.goto('/')
  await portfolio(page).locator('#portfolioLock').click()
  await portfolio(page).locator('#editorUser').fill('admin-e2e@teste.local')
  await portfolio(page).locator('#editorPassword').fill('senha-errada')
  await portfolio(page).locator('#editorLoginForm button[type="submit"]').click()

  await expect(portfolio(page).locator('#editorLoginError')).toBeVisible()
  await expect(portfolio(page).locator('#editorStudio')).toBeHidden()
})

test('credenciais corretas abrem o editor', async ({ page }) => {
  await page.goto('/')
  await portfolio(page).locator('#portfolioLock').click()
  await portfolio(page).locator('#editorUser').fill('admin-e2e@teste.local')
  await portfolio(page).locator('#editorPassword').fill('senha-e2e-da-admin')
  await portfolio(page).locator('#editorLoginForm button[type="submit"]').click()

  await expect(portfolio(page).locator('#editorStudio')).toBeVisible()
})
