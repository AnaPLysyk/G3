import { expect, test, type Page } from '@playwright/test'

// Aba "03 IA" do editor: legível sobre o fundo branco, cria 3 fluxos, salva e mantém depois de recarregar.
// Evidência em test-results/fluxos-da-ia/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)
const pasta = 'test-results/fluxos-da-ia'
const nomes = ['Horários de atendimento', 'Formas de pagamento', 'Como pedir orçamento']

async function api(page: Page, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, { metodo, caminho, corpo })
}

async function abrirAbaIA(page: Page) {
  await page.goto('/')
  const email = `fluxos.${Date.now()}@teste.local`
  await api(page, 'POST', '/auth/register', { nome: 'Dona dos Fluxos', email, password: 'senha-segura-123' })
  const verificada = await api(page, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  await page.evaluate((token) => sessionStorage.setItem('portfolio_access_token', token), verificada.json!.accessToken as string)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: /IA/ }).click()
  return page.frameLocator('iframe[title="Configurações de IA do site"]')
}

test('a aba IA é legível e cria 3 fluxos que continuam depois de recarregar', async ({ page }) => {
  const ia = await abrirAbaIA(page)
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible({ timeout: 20_000 })

  // Contraste: título e rótulos escuros sobre o fundo branco, campo de busca claro.
  const cor = (texto: string) => ia.getByText(texto, { exact: true }).evaluate((el) => getComputedStyle(el).color)
  expect(await cor('Ativada')).toBe('rgb(39, 48, 45)')
  expect(await cor('Usar informações do portfólio')).toBe('rgb(39, 48, 45)')
  expect(await ia.getByRole('heading', { name: 'IA' }).evaluate((el) => getComputedStyle(el).color)).toBe('rgb(39, 48, 45)')
  expect(await ia.getByRole('searchbox').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)')
  await page.screenshot({ path: `${pasta}/ia-vazia.png` })

  // Cria 3 fluxos: cada "Novo fluxo" abre o editor do fluxo; dá o nome, salva e volta para a lista.
  for (const nome of nomes) {
    await ia.getByRole('button', { name: 'Novo fluxo' }).click()
    const titulo = ia.getByRole('textbox', { name: 'Título do fluxo' })
    await expect(titulo).toBeVisible()
    await titulo.fill(nome)
    await ia.getByRole('button', { name: 'Salvar', exact: true }).click()
    await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()
    await expect(ia.getByRole('button', { name: `Abrir fluxo ${nome}` })).toBeVisible()
  }
  await expect(ia.getByRole('listitem')).toHaveCount(3)
  await expect(ia.locator('#aiFlowSummaryV163')).toContainText('3')
  await page.screenshot({ path: `${pasta}/ia-com-3-fluxos.png` })

  // Persistência: depois de recarregar, os 3 fluxos continuam na lista.
  await page.reload()
  await page.getByRole('button', { name: /IA/ }).click()
  const depois = page.frameLocator('iframe[title="Configurações de IA do site"]')
  for (const nome of nomes) await expect(depois.getByRole('button', { name: `Abrir fluxo ${nome}` })).toBeVisible({ timeout: 20_000 })
})
