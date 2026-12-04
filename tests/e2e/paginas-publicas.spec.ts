import { expect, test } from '@playwright/test'

// Dado alguém sem conta, quando abre planos, termos e privacidade, então lê sem precisar entrar.

test('a página de planos mostra só planos pagos disponíveis, sem login', async ({ page, request }) => {
  const resposta = await request.get('/api/v1/planos')
  expect(resposta.status()).toBe(200)
  const planos = await resposta.json() as Array<{ valorCentavos: number; disponivel: boolean }>
  expect(planos.every((plano) => plano.disponivel && plano.valorCentavos > 0)).toBe(true)

  await page.goto('/planos')
  await expect(page.getByRole('heading', { name: 'Planos e preços' })).toBeVisible()
  await expect(page.locator('.institucional__plano')).toHaveCount(planos.length)
  await expect(page.getByRole('link', { name: 'Termos de uso' }).first()).toBeVisible()
})

test('termos e privacidade abrem sem login e ficam ligados na tela inicial', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Termos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Termos de uso' })).toBeVisible()
  await page.getByRole('link', { name: 'Política de privacidade' }).click()
  await expect(page.getByRole('heading', { name: 'Política de privacidade' })).toBeVisible()
})
