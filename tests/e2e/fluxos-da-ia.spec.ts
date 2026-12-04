import { expect, test, type FrameLocator, type Page } from '@playwright/test'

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

// O personagem se escolhe pelo carrossel: passa até o personagem aparecer e clica em "Usar este personagem".
async function usarPersonagem(ia: FrameLocator, nome: string) {
  for (let i = 0; i < 13 && (await ia.locator('#aiCarrosselNomeV163').getAttribute('data-personagem')) !== nome; i++) await ia.locator('#aiCarrosselProximoV163').click()
  await ia.locator('#aiCarrosselUsarV163').click()
}
const personagemEmUso = (ia: FrameLocator, url: string) => ia.locator(`[data-avatar-url="${url}"]`)

async function abrirAbaIA(page: Page) {
  await page.goto('/')
  const email = `fluxos.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@teste.local`
  await api(page, 'POST', '/auth/register', { nome: 'Dona dos Fluxos', email, password: 'senha-segura-123' })
  const verificada = await api(page, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  await page.evaluate((token) => sessionStorage.setItem('portfolio_access_token', token), verificada.json!.accessToken as string)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Assistente', exact: true }).click()
  return page.frameLocator('iframe[title="Configurações do Assistente do site"]')
}

test('a aba Assistente é legível/ e cria 3 fluxos que continuam depois de recarregar', async ({ page }) => {
  const ia = await abrirAbaIA(page)
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible({ timeout: 20_000 })

  // Sem foto personalizada, o robô Sannsa continua sendo o avatar padrão.
  await expect(ia.locator('#aiIconPreviewV163 img')).toHaveAttribute('src', '/portfolio-social.png')
  await usarPersonagem(ia, 'Androide')
  await expect(personagemEmUso(ia, '/compartilhado/assistente/avatar-ia-androide.png')).toHaveAttribute('aria-pressed', 'true')
  await expect(ia.locator('#aiCarrosselUsarV163')).toHaveText('Em uso')
  await usarPersonagem(ia, 'Prumo')
  await expect(ia.locator('#aiIconPreviewV163 .prumo-orbita-v163')).toBeVisible()
  await expect(ia.locator('#aiIconPreviewV163 .prumo-orbita-v163 img')).toHaveCSS('animation-name', 'ai-prumo-flutua-v163')
  await usarPersonagem(ia, 'QA Geral')
  await expect(personagemEmUso(ia, 'prumo-3d:0')).toHaveAttribute('aria-pressed', 'true')
  await expect(ia.locator('#aiIconPreviewV163 canvas')).toBeVisible()
  await usarPersonagem(ia, 'Sannsa')
  await expect(personagemEmUso(ia, '/portfolio-social.png')).toHaveAttribute('aria-pressed', 'true')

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
  for (const texto of ['Usar informações do portfólio']) {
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
  await page.getByRole('button', { name: 'Assistente', exact: true }).click()
  const depois = page.frameLocator('iframe[title="Configurações do Assistente do site"]')
  for (const nome of nomes) await expect(depois.getByRole('button', { name: `Abrir fluxo ${nome}` })).toBeVisible({ timeout: 20_000 })
})

test('renomeia e exclui um fluxo em janelas integradas ao editor', async ({ page }) => {
  const ia = await abrirAbaIA(page)
  await ia.getByRole('button', { name: 'Novo fluxo' }).click()
  await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()

  await ia.getByRole('button', { name: 'Renomear fluxo Novo fluxo' }).click()
  const janelaRenomear = ia.getByRole('dialog', { name: 'Renomear fluxo' })
  await expect(janelaRenomear).toBeVisible()
  await page.screenshot({ path: `${pasta}/modal-renomear-fluxo.png` })
  await janelaRenomear.getByLabel('Título do fluxo').fill('   ')
  await janelaRenomear.getByRole('button', { name: 'Salvar' }).click()
  await expect(janelaRenomear.getByRole('alert')).toHaveText('Informe um título para continuar.')
  await janelaRenomear.getByLabel('Título do fluxo').fill('Horários')
  await janelaRenomear.getByRole('button', { name: 'Salvar' }).click()
  await expect(ia.getByRole('button', { name: 'Abrir fluxo Horários' })).toBeVisible()

  await ia.getByRole('button', { name: 'Excluir fluxo Horários' }).click()
  const janelaExcluir = ia.getByRole('dialog', { name: 'Excluir fluxo' })
  await expect(janelaExcluir).toContainText('Essa ação não pode ser desfeita.')
  await page.screenshot({ path: `${pasta}/modal-excluir-fluxo.png` })
  await janelaExcluir.getByRole('button', { name: 'Cancelar' }).click()
  await expect(ia.getByRole('button', { name: 'Abrir fluxo Horários' })).toBeVisible()

  await ia.getByRole('button', { name: 'Excluir fluxo Horários' }).click()
  await ia.getByRole('dialog', { name: 'Excluir fluxo' }).getByRole('button', { name: 'Excluir' }).click()
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible()
})

test('a dona configura ícone, personalidade e posição, publica 3 fluxos e o visitante conversa no site', async ({ page, browser }) => {
  const ia = await abrirAbaIA(page)
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible({ timeout: 20_000 })

  // Conta nova começa com o assistente desligado: ligar o ícone de liga/desliga ao lado de Publicar o mostra no site.
  await expect(ia.locator('#aiEnabledV163')).not.toBeChecked()
  await ia.locator('#aiEnabledV163').check({ force: true })

  // Aparência do assistente: nome, personalidade acolhedora, posição e ícone (imagem pequena).
  await ia.getByLabel('Nome do assistente').fill('Duda')
  await ia.getByLabel('Nome do assistente').blur()
  await ia.getByLabel('Personalidade').selectOption('acolhedor')
  const pngMinimo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  await ia.getByLabel('Enviar foto, GIF ou vídeo do assistente').setInputFiles({ name: 'icone.png', mimeType: 'image/png', buffer: pngMinimo })
  await expect(ia.locator('#aiIconPreviewV163 img')).toBeVisible()
  await usarPersonagem(ia, 'Playwright')
  await expect(ia.locator('#aiIconPreviewV163 canvas')).toBeVisible()
  const areaPosicao = (await ia.locator('#aiPositionEditorV163').boundingBox())!
  const roboPosicao = (await ia.locator('#aiPositionAvatarV163').boundingBox())!
  await page.mouse.move(roboPosicao.x + roboPosicao.width / 2, roboPosicao.y + roboPosicao.height / 2)
  await page.mouse.down()
  await page.mouse.move(areaPosicao.x + areaPosicao.width * .25, areaPosicao.y + areaPosicao.height * .7, { steps: 6 })
  await page.mouse.up()
  await expect.poll(() => ia.locator('#aiPositionAvatarV163').evaluate((elemento) => parseFloat((elemento as HTMLElement).style.left))).toBeCloseTo(25, 0)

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
  await expect(icone.locator('canvas')).toBeVisible()
  const caixa = (await icone.boundingBox())!
  expect(caixa.x).toBeGreaterThan(220)
  expect(caixa.x).toBeLessThan(380)
  expect(caixa.y).toBeGreaterThan(480)
  await icone.click()
  await site.getByLabel('Sua pergunta').fill('Quais formas de pagamento vocês têm?')
  await site.getByRole('button', { name: 'Enviar' }).click()
  await expect(site.getByText('Claro! Aceitamos Pix e cartão de crédito.')).toBeVisible({ timeout: 15_000 })
  await publica.screenshot({ path: `${pasta}/site-publico-com-assistente.png` })
  await visitante.close()
})
