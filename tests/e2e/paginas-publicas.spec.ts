import { expect, test } from '@playwright/test'

// Dado alguém sem conta, quando abre documentação, planos, termos e privacidade, então lê sem precisar entrar.

test('documentação pública explica a ferramenta e fica acessível pelo login', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Entender como funciona' }).click()
  await expect(page).toHaveURL(/\/documentacao$/)
  await expect(page.getByRole('heading', { name: 'Entenda o Prumo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Do cadastro ao site publicado' })).toBeVisible()
  await expect(page.getByText('Rascunho e publicação são separados')).toBeVisible()
  await expect(page.getByText(/token|JWT_SECRET|DATABASE_URL/i)).toHaveCount(0)
})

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
