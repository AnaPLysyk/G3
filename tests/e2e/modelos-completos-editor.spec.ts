import { expect, test, type Page } from '@playwright/test'

test.setTimeout(90_000)

test('configured cascade uses the same renderer while editing and previewing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await criarConta(page)
  await page.getByRole('region', { name: 'Modelos completos' }).getByRole('button', { name: /A.a. da Tha.s/ }).click()
  const renderer = page.locator('.site-editor__moldura .site-renderer')
  const canvas = renderer.locator('canvas.site-fluxo-cascata')
  await expect(canvas).toBeVisible()
  await expect(renderer.locator('.site-componente--fluxo.site-midia-vazia')).toHaveCount(0)
  await expect.poll(() => canvas.evaluate(el => Math.round(el.getBoundingClientRect().width))).toBe(await renderer.evaluate(el => el.clientWidth))
  await page.getByRole('button', { name: /Ver pr.via da publica..o/ }).click()
  await expect(canvas).toBeVisible()
  await expect(renderer.locator('.site-componente--fluxo.site-midia-vazia')).toHaveCount(0)
})

async function criarConta(page: Page) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Conta Modelos Completos')
  await page.getByLabel('E-mail').fill(`modelos-${Date.now()}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

test('os três sites completos estão disponíveis no editor e o portfólio funciona em desktop e celular', async ({ page }) => {
  await criarConta(page)
  const modelos = page.getByRole('region', { name: 'Modelos completos' })
  await expect(modelos.getByRole('button', { name: /Portfólio profissional/ })).toBeVisible()
  await expect(modelos.getByRole('button', { name: /G3 Institucional/ })).toBeVisible()
  await expect(modelos.getByRole('button', { name: /Açaí da Thaís/ })).toBeVisible()

  await modelos.getByRole('button', { name: /Portfólio profissional/ }).click()
  const previa = page.locator('.site-editor__moldura .site-renderer')
  await expect(previa).toHaveAttribute('data-estrutura', 'portfolio-profissional')
  for (const acabamento of ['abertura-de-portfolio', 'grade-de-competencias', 'lista-de-projetos', 'trajetoria-profissional', 'contato-de-portfolio']) {
    await expect(previa.locator(`[data-apresentacao='${acabamento}']`)).toHaveCount(1)
  }

  await page.getByRole('button', { name: /Aparência/ }).click()
  const estrutura = page.locator('.aparencia-trilho').filter({ has: page.getByRole('button', { name: 'Portfólio profissional', exact: true }) })
  await expect(estrutura).toBeVisible()
  await expect(estrutura.getByRole('button', { name: 'Portfólio profissional' })).toHaveAttribute('aria-pressed', 'true')

  await page.setViewportSize({ width: 1440, height: 900 })
  for (const tela of [{ nome: 'desktop', botao: 'Computador' }, { nome: 'celular', botao: 'Celular' }]) {
    const botao = page.getByRole('button', { name: tela.botao })
    await botao.click()
    await expect(botao).toHaveAttribute('aria-pressed', 'true')
    const renderer = tela.nome === 'celular' ? page.frameLocator('iframe[title="Prévia responsiva do site"]').locator('.site-renderer') : previa
    await expect(renderer).toBeVisible()
    // Nada pode vazar para o lado: nem o renderer, nem o título da abertura dentro da moldura.
    expect(await renderer.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    const titulo = renderer.locator("[data-apresentacao='abertura-de-portfolio'] .site-componente--titulo")
    expect(await titulo.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `test-results/evidencias/portfolio-profissional-${tela.nome}.png`, fullPage: true })
  }
})
