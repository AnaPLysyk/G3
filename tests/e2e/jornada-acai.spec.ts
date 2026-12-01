import { expect, test, type Browser, type Page } from '@playwright/test'

// Jornada de usuário novo: site de açaí editado e publicado, fluxos de venda/suporte
// no assistente e reajuste de tudo (site e fluxos) com o visitante vendo cada versão.
test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(180_000)

const quadro = (page: Page) => page.frameLocator('iframe.prototype-frame')

async function criarContaPelaTela(page: Page, nome: string, email: string, senha: string) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Criar conta e começar' }).click()
}

async function abrirComoVisitante(browser: Browser, caminho: string) {
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto(caminho)
  return pagina
}

async function linkPublicado(page: Page) {
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const aviso = page.getByRole('status')
  await expect(aviso).toContainText('http')
  return ((await aviso.innerText()).match(/https?:\/\/\S+/) ?? [''])[0]
}

const bloco = (editor: ReturnType<typeof quadro>, indice: number) =>
  editor.locator('#aiFlowBoardV163 > [data-block-id]').nth(indice)

async function perguntarNoChat(visitante: Page, pergunta: string) {
  const pagina = quadro(visitante)
  await pagina.locator('#chatInput').fill(pergunta)
  await pagina.locator('#chatForm button[type="submit"]').click()
  return pagina.locator('#chatMessages > *').last()
}

test('usuário novo publica um site de açaí e ajusta site e fluxos do assistente', async ({ page, browser }) => {
  const email = `acai-${Date.now()}@teste.local`
  const senha = 'senha-segura-123'
  await criarContaPelaTela(page, 'Açaí do Porto', email, senha)

  const editor = quadro(page)
  await expect(editor.locator('#editorStudio')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Seu portfólio')).toContainText('Rascunho')

  // O site nasce como açaí: identidade, contato e texto da página editáveis.
  // O canvas começa vazio; o bloco de contato precisa ser adicionado antes.
  await editor.locator('#editorIdentityNameV86').fill('Açaí do Porto')
  await editor.locator('#editorEmailV90').fill('contato@acaidoporto.teste')
  await editor.locator('#editorWhatsappV90').fill('51 99999-0000')
  await editor.locator('.editor-module-visibility[aria-label="Exibir Contato"]').click()
  await editor.locator('#editorTextToggleV82').click()
  await editor.locator('#contato h2[contenteditable="true"]').fill('Açaí cremoso, direto do porto.')
  await editor.locator('#editorSaveV82').click()
  await editor.locator('#editorConfirmSaveV146').click()
  const endereco = new URL(await linkPublicado(page)).pathname
  expect(endereco).toMatch(/\/p\/acai-do-porto-/)
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')

  const visitante = await abrirComoVisitante(browser, endereco)
  await expect(quadro(visitante).locator('body')).toContainText('Açaí do Porto', { timeout: 20_000 })
  await expect(quadro(visitante).locator('main')).toContainText('Açaí cremoso, direto do porto.')
  await expect(quadro(visitante).locator('body')).not.toContainText('Ana Paula')

  // Salvar fecha o estúdio; a sessão ativa reabre o editor ao recarregar a página.
  await page.reload()
  await expect(editor.locator('#editorStudio')).toBeVisible({ timeout: 20_000 })

  // Fluxo de suporte: pergunta → condição → respostas Sim e Não.
  await editor.getByText('03 IA').click()
  await expect(editor.locator('#assistantManagerV163')).toBeVisible()
  await editor.locator('#aiNewFlowV163').click()
  await expect(editor.locator('#aiFlowOverlayV163')).toBeVisible()
  await editor.locator('#aiFlowNameV163').fill('Suporte e entrega')
  await bloco(editor, 0).click()
  await editor.locator('#aiBlockTitleV163').fill('Entrega e retirada')
  await editor.locator('#aiBlockQuestionsV163').fill('tem entrega\nentrega grátis\ndelivery')
  await bloco(editor, 1).click()
  await editor.locator('#aiBlockTitleV163').fill('Entrega grátis')
  await editor.locator('#aiBlockContentV163').fill('Entrega grátis para o centro de Porto Alegre.')
  await editor.locator('.ai-flow-palette-v163 [data-block-type="condicao"]').click()
  await editor.locator('#aiBlockTitleV163').fill('Entrega grátis?')
  await editor.locator('#aiBlockContentV163').fill('entrega grátis para o centro')
  await editor.locator('.ai-flow-palette-v163 [data-block-type="resposta"]').click()
  await editor.locator('#aiBlockTitleV163').fill('Retirada no balcão')
  await editor.locator('#aiBlockContentV163').fill('Retirada no balcão da Rua do Porto 100.')
  await bloco(editor, 0).click()
  await editor.locator('#aiBlockNextV163').selectOption({ label: 'Entrega grátis?' })
  await bloco(editor, 2).click()
  await editor.locator('#aiBlockNextSimV163').selectOption({ label: 'Entrega grátis' })
  await editor.locator('#aiBlockNextNaoV163').selectOption({ label: 'Retirada no balcão' })
  await editor.locator('#aiFlowSaveV163').click()
  await expect(editor.locator('#aiEditorStatusV163')).toContainText('Rascunho salvo')
  await editor.locator('#aiFlowBackV163').click()

  // Fluxo de venda: pergunta → resposta → ligação para o suporte.
  await editor.locator('#aiNewFlowV163').click()
  await editor.locator('#aiFlowNameV163').fill('Venda de açaí')
  await bloco(editor, 0).click()
  await editor.locator('#aiBlockTitleV163').fill('Preços do açaí')
  await editor.locator('#aiBlockQuestionsV163').fill('quanto custa o açaí\nquanto custa o açaí de 500ml\npreço do açaí')
  await bloco(editor, 1).click()
  await editor.locator('#aiBlockTitleV163').fill('Tabela de preços')
  await editor.locator('#aiBlockContentV163').fill('Açaí 300ml R$ 12, 500ml R$ 18 e 700ml R$ 24.')
  await editor.locator('.ai-flow-palette-v163 [data-block-type="ligacao"]').click()
  await editor.locator('#aiBlockTitleV163').fill('Suporte e entrega')
  await editor.locator('#aiBlockTargetFlowV163').selectOption({ label: 'Suporte e entrega' })
  await bloco(editor, 1).click()
  await editor.locator('#aiBlockNextV163').selectOption({ label: 'Suporte e entrega' })

  // O teste integrado percorre resposta, ligação e condição antes de publicar.
  await editor.locator('#aiFlowTestV163').click()
  await editor.locator('#aiTestQuestionV163').fill('quanto custa o açaí de 500ml')
  await editor.locator('#aiTestAskV163').click()
  await expect(editor.locator('#aiTestResultReplyV163')).toContainText('R$ 18')
  await expect(editor.locator('#aiTestResultReplyV163')).toContainText('Rua do Porto 100')
  await editor.locator('#aiFlowPublishV163').click()
  await expect(editor.locator('#aiEditorStatusV163')).toContainText('Assistente publicado')

  // Visitante conversa com o assistente publicado.
  await visitante.reload()
  await expect(visitante.locator('iframe.prototype-frame')).toHaveCSS('visibility', 'visible')
  await quadro(visitante).locator('#agentButton').click({ force: true })
  await expect(quadro(visitante).locator('#chatInput')).toBeVisible()
  const primeira = await perguntarNoChat(visitante, 'quanto custa o açaí de 500ml')
  await expect(primeira).toContainText('R$ 18')
  await expect(primeira).toContainText('Rua do Porto 100')

  // Tudo é ajustável: preço, perguntas, título do bloco e nome do fluxo.
  await bloco(editor, 1).click()
  await editor.locator('#aiBlockTitleV163').fill('Tabela de preços atualizada')
  await editor.locator('#aiBlockContentV163').fill('Açaí 300ml R$ 14, 500ml R$ 20 e 700ml R$ 26.')
  await bloco(editor, 0).click()
  await editor.locator('#aiBlockQuestionsV163').fill('quanto custa o açaí\nquanto custa o açaí de 500ml\npreço do açaí\nvalor do acai 500')
  await editor.locator('#aiFlowNameV163').fill('Venda de açaí e combos')
  await editor.locator('#aiFlowSaveV163').click()
  await expect(editor.locator('#aiEditorStatusV163')).toContainText('Rascunho salvo')

  // Rascunho ajustado ainda não chega ao visitante: só a versão publicada responde.
  const aindaPublicada = await perguntarNoChat(visitante, 'quanto custa o açaí de 500ml')
  await expect(aindaPublicada).toContainText('R$ 18')
  await expect(aindaPublicada).not.toContainText('R$ 20')
  await editor.locator('#aiFlowPublishV163').click()
  await expect(editor.locator('#aiEditorStatusV163')).toContainText('Assistente publicado')
  const ajustada = await perguntarNoChat(visitante, 'quanto custa o açaí de 500ml')
  await expect(ajustada).toContainText('R$ 20')

  // O ajuste sobrevive a fechar e reabrir o fluxo.
  await editor.locator('#aiFlowBackV163').click()
  await expect(editor.locator('#aiFlowListV163')).toContainText('Venda de açaí e combos')
  await editor.getByRole('button', { name: 'Abrir fluxo Venda de açaí e combos' }).click()
  await bloco(editor, 1).click()
  await expect(editor.locator('#aiBlockContentV163')).toHaveValue(/R\$ 20/)
  await expect(editor.locator('#aiBlockTitleV163')).toHaveValue('Tabela de preços atualizada')
  await editor.locator('#aiFlowBackV163').click()

  // O site também é reajustável depois de publicado.
  await editor.getByText('01 Conteúdo').click()
  const titulo = editor.locator('#contato h2')
  if ((await titulo.getAttribute('contenteditable')) !== 'true') await editor.locator('#editorTextToggleV82').click()
  await editor.locator('#contato h2[contenteditable="true"]').fill('Açaí do Porto com entrega grátis.')
  await editor.locator('#editorWhatsappV90').fill('51 98888-7777')
  await editor.locator('#editorSaveV82').click()
  await editor.locator('#editorConfirmSaveV146').click()
  await linkPublicado(page)
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')

  await visitante.reload()
  await expect(quadro(visitante).locator('main')).toContainText('Açaí do Porto com entrega grátis.', { timeout: 20_000 })
  await expect(quadro(visitante).locator('body')).toContainText('51 98888-7777')
  await expect(quadro(visitante).locator('main')).not.toContainText('Açaí cremoso, direto do porto.')
})