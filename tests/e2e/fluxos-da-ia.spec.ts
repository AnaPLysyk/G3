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
  const email = `fluxos.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@teste.local`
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

  // Sem rolagem num notebook comum (1366x740): título, interruptores, aparência e lista cabem na tela.
  await page.setViewportSize({ width: 1366, height: 740 })
  const painel = ia.locator('#assistantManagerV163')
  const medidas = await painel.evaluate((el) => ({ conteudo: el.scrollHeight, visivel: el.clientHeight }))
  expect(medidas.conteudo).toBeLessThanOrEqual(medidas.visivel + 1)
  await page.screenshot({ path: `${pasta}/ia-notebook-1366.png` })

  // Contraste: título e rótulos escuros sobre o fundo branco, campo de busca claro.
  // As cores vêm do sistema de design: o texto precisa contrastar com o fundo do painel nos dois temas.
  const brilho = (rgb: string) => (rgb.match(/\d+/g) ?? []).slice(0, 3).map(Number).reduce((soma, parte) => soma + parte, 0)
  const fundo = brilho(await ia.locator('#editorStudio').evaluate((el) => getComputedStyle(el).backgroundColor))
  for (const texto of ['Ativada', 'Usar informações do portfólio']) {
    const cor = brilho(await ia.getByText(texto, { exact: true }).evaluate((el) => getComputedStyle(el).color))
    expect(Math.abs(cor - fundo)).toBeGreaterThan(300)
  }
  const titulo = brilho(await ia.getByRole('heading', { name: 'Assistente: Fluxos' }).evaluate((el) => getComputedStyle(el).color))
  expect(Math.abs(titulo - fundo)).toBeGreaterThan(300)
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

test('a dona configura ícone, personalidade e posição, publica 3 fluxos e o visitante conversa no site', async ({ page, browser }) => {
  const ia = await abrirAbaIA(page)
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible({ timeout: 20_000 })

  // Conta nova começa com o assistente desligado: ligar o interruptor "Ativada" o mostra no site.
  await expect(ia.getByRole('switch', { name: /Ativada/ })).not.toBeChecked()
  await ia.getByRole('switch', { name: /Ativada/ }).check()

  // Aparência do assistente: nome, personalidade acolhedora, posição e ícone (imagem pequena).
  await ia.getByLabel('Nome do assistente').fill('Duda')
  await ia.getByLabel('Nome do assistente').blur()
  await ia.getByLabel('Personalidade').selectOption('acolhedor')
  await ia.getByLabel('Posição no site').selectOption('inferior-esquerda')
  const pngMinimo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  await ia.getByLabel('Trocar ícone do assistente').setInputFiles({ name: 'icone.png', mimeType: 'image/png', buffer: pngMinimo })
  await expect(ia.locator('#aiIconPreviewV163 img')).toBeVisible()

  // 3 fluxos com pergunta e resposta de verdade.
  const respostas = [
    ['Horários', 'qual o horário de atendimento', 'Atendemos de segunda a sexta, das 9h às 18h.'],
    ['Pagamento', 'quais formas de pagamento', 'Aceitamos Pix e cartão de crédito.'],
    ['Orçamento', 'como pedir orçamento', 'Chame no WhatsApp e respondemos no mesmo dia.'],
  ]
  for (const [nome, pergunta, resposta] of respostas) {
    await ia.getByRole('button', { name: 'Novo fluxo' }).click()
    await ia.getByRole('textbox', { name: 'Título do fluxo' }).fill(nome)
    await ia.locator('#aiBlockQuestionsV163').fill(pergunta)
    await ia.locator('[aria-label^="Resposta:"]').first().click()
    await ia.locator('#aiBlockContentV163').fill(resposta)
    await ia.getByRole('button', { name: 'Salvar', exact: true }).click()
    await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()
  }
  await expect(ia.getByRole('listitem')).toHaveCount(3)
  await page.screenshot({ path: `${pasta}/ia-configurada.png` })

  // Publica o assistente e depois o site (o botão Publicar do editor fica na aba Conteúdo).
  await ia.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(ia.getByText('Assistente publicado para os visitantes.')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /Conteúdo/ }).click()
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const endereco = await page.evaluate(async () => {
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch('/api/v1/me/portfolio', { headers: { Authorization: `Bearer ${token}` } })
    return (await resposta.json()).endereco as string
  })

  // Visitante (sem sessão): vê o ícone no canto escolhido e recebe a resposta no tom acolhedor.
  const visitante = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const publica = await visitante.newPage()
  await publica.goto(`/p/${endereco}`)
  // O site publicado roda dentro do quadro da página pública.
  const site = publica.frameLocator('iframe.prototype-frame')
  const icone = site.getByRole('button', { name: 'Abrir Duda' })
  await expect(icone).toBeVisible({ timeout: 20_000 })
  const caixa = (await icone.boundingBox())!
  expect(caixa.x).toBeLessThan(100)
  expect(caixa.y).toBeGreaterThan(600)
  await icone.click()
  await site.getByLabel('Sua pergunta').fill('Quais formas de pagamento vocês têm?')
  await site.getByRole('button', { name: 'Enviar' }).click()
  await expect(site.getByText('Claro! Aceitamos Pix e cartão de crédito.')).toBeVisible({ timeout: 15_000 })
  await publica.screenshot({ path: `${pasta}/site-publico-com-assistente.png` })
  await visitante.close()
})
