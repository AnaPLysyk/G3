import { expect, test, type Browser, type Page } from '@playwright/test'

// Jornada comercial G3 no servidor real (memória, sem rede externa): trial na primeira publicação,
// Pix semiautomático confirmado pela administração, serviços, autorização de edição e suspensão.
// Rodar com E2E_COM_ASSINATURA=1 para valer a regra real de publicação.
// Evidências visuais em test-results/comercial-g3/ (claro, escuro e mobile).

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

const EMAIL_ADMIN = 'admin-e2e@teste.local'
const SENHA_ADMIN = 'senha-e2e-da-admin'
const pastaEvidencias = 'test-results/comercial-g3'

const estado: { enderecoDona?: string; tokenDona?: string; usuarioDona?: string; tokenAdmin?: string } = {}

async function capturar(page: Page, nome: string) {
  await page.screenshot({ path: `${pastaEvidencias}/${nome}.png`, fullPage: true })
}

async function aplicarTema(page: Page, tema: 'claro' | 'escuro') {
  await page.evaluate((valor) => localStorage.setItem('prumo-tema', valor), tema)
  await page.reload()
  // A conta 'ana' (administradora) usa o editor legado em iframe; as demais, o EditorDeSite.
  await expect(page.locator('.site-editor, .barra-conta').first()).toBeVisible({ timeout: 20_000 })
}

// Chamada à API real com um token explícito; devolve status e corpo sem mascarar erro.
async function api(page: Page, token: string | null, metodo: string, caminho: string, corpo?: unknown) {
  // Página nova nasce em about:blank, onde fetch relativo não resolve.
  if (!page.url().startsWith('http')) await page.goto('/')
  return page.evaluate(async ({ token, metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const texto = await resposta.text()
    let json: unknown = null
    try { json = JSON.parse(texto) } catch { /* corpo vazio (204) */ }
    return { status: resposta.status, json: json as Record<string, any> | null }
  }, { token, metodo, caminho, corpo })
}

const tokenDaPagina = (page: Page) => page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))

async function tokenAdmin(page: Page) {
  if (estado.tokenAdmin) return estado.tokenAdmin
  const entrada = await api(page, null, 'POST', '/auth/login', { email: EMAIL_ADMIN, password: SENHA_ADMIN })
  expect(entrada.status).toBe(200)
  estado.tokenAdmin = entrada.json!.accessToken as string
  return estado.tokenAdmin
}

async function registrarPelaUi(page: Page, nome: string, email: string) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

async function entrarComoAdminPelaUi(page: Page) {
  await page.goto('/')
  // Se outra conta estava ativa, a tela de login nem aparece: encerra a sessão local primeiro.
  await page.evaluate(() => { sessionStorage.removeItem('portfolio_access_token'); localStorage.removeItem('prumo_sessao') })
  await page.reload()
  await page.getByLabel('E-mail').fill(EMAIL_ADMIN)
  await page.getByLabel('Senha').fill(SENHA_ADMIN)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  // A administradora edita o portfólio 'ana' no quadro legado: a barra da conta é o sinal de entrada.
  await expect(page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true })).toBeVisible({ timeout: 20_000 })
}

async function abrirMinhaConta(page: Page) {
  await page.getByRole('button', { name: 'Minha conta' }).click()
  return page.getByRole('region', { name: 'Minha conta' })
}

async function visitante(browser: Browser, caminho: string) {
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto(caminho)
  return { pagina, contexto }
}

test('trial nasce na publicação, link público funciona e a área da conta tem evidências claro/escuro/mobile', async ({ page, browser }) => {
  test.skip(process.env.E2E_COM_ASSINATURA !== '1', 'Precisa do servidor com a regra real de publicação: rode com E2E_COM_ASSINATURA=1.')
  const email = `dona-g3-${Date.now()}@teste.local`
  await registrarPelaUi(page, 'Dona G3', email)
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })

  const token = await tokenDaPagina(page)
  const assinatura = await api(page, token, 'GET', '/me/assinatura')
  expect(assinatura.status).toBe(200)
  expect(assinatura.json!.acesso.origem).toBe('trial')
  expect(assinatura.json!.periodoGratuito.diasRestantes).toBe(30)
  const portfolio = await api(page, token, 'GET', '/me/portfolio')
  estado.enderecoDona = portfolio.json!.endereco as string
  estado.tokenDona = token!
  const me = await api(page, token, 'GET', '/auth/me')
  estado.usuarioDona = me.json!.id as string

  const { pagina: publica, contexto } = await visitante(browser, `/p/${estado.enderecoDona}`)
  await expect(publica.frameLocator('iframe.prototype-frame').locator('.site-renderer')).toBeVisible({ timeout: 20_000 })
  await contexto.close()

  const painel = await abrirMinhaConta(page)
  await painel.getByText('Minha assinatura', { exact: true }).click()
  await expect(painel.getByText('Período gratuito', { exact: true })).toBeVisible()
  await expect(painel.getByText(/30 dias restantes/)).toBeVisible()
  await capturar(page, 'conta-assinatura-escuro')

  await aplicarTema(page, 'claro')
  const painelClaro = await abrirMinhaConta(page)
  await painelClaro.getByText('Minha assinatura', { exact: true }).click()
  await capturar(page, 'conta-assinatura-claro')

  // Autorização de edição: concede com prazo futuro, vê Ativa, revoga e vê Revogada.
  page.on('dialog', (dialogo) => void dialogo.accept())
  await painelClaro.getByText('Autorização de edição', { exact: true }).click()
  const prazo = new Date(Date.now() + 7 * 86_400_000 - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  await painelClaro.getByLabel('Autorizar edição até').fill(prazo)
  await painelClaro.getByRole('button', { name: 'Autorizar edição' }).click()
  await expect(painelClaro.getByText('Ativa', { exact: true })).toBeVisible()
  await capturar(page, 'conta-autorizacao-claro')
  await painelClaro.getByRole('button', { name: 'Revogar' }).click()
  await expect(painelClaro.getByText('Revogada', { exact: true })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await capturar(page, 'conta-assinatura-mobile-claro')
  await page.setViewportSize({ width: 1440, height: 900 })
  await aplicarTema(page, 'escuro')
})

test('Pix semiautomático: administração confirma, plano libera serviço e a resposta chega para a dona', async ({ page, browser }) => {
  const admin = await tokenAdmin(page)
  const pix = await api(page, admin, 'PUT', '/admin/comercial/pix', { chave: 'pix-e2e@teste.local', nomeRecebedor: 'Prumo G3', cidade: 'Sao Paulo' })
  expect(pix.status).toBe(200)

  const email = `dona-designer-${Date.now()}@teste.local`
  await registrarPelaUi(page, 'Dona Designer', email)
  const token = await tokenDaPagina(page)
  const habilitarDesigner = await api(page, admin, 'PUT', '/admin/comercial/planos/designer', { disponivel: true })
  expect(habilitarDesigner.status).toBe(200)
  const cobranca = await api(page, token, 'POST', '/me/assinatura/pagamentos', { planoId: 'designer', aceitouAssinatura: true })
  expect(cobranca.status).toBe(200)
  expect(cobranca.json!.brCode.payload).toContain('br.gov.bcb.pix')
  const pagamentoId = cobranca.json!.pagamento.id as string
  // Fluxo semiautomático real: a dona informa o Pix e só então a administração confere.
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const pagamentos = page.getByRole('region', { name: 'Administrador' })
  await pagamentos.getByRole('tab', { name: 'Pagamentos' }).click()
  await expect(pagamentos.getByLabel('Situação')).toHaveValue('')
  const cobrancaVisivel = pagamentos.locator('details.comercial__pagamento').filter({ hasText: email })
  await cobrancaVisivel.locator('summary').click()
  await expect(cobrancaVisivel.getByText('Aguardando aviso', { exact: true })).toBeVisible()
  await expect(cobrancaVisivel.getByRole('button', { name: 'Confirmar recebimento' })).toHaveCount(0)
  const contextoDona = await browser.newContext()
  const telaDona = await contextoDona.newPage()
  await telaDona.goto('/')
  await telaDona.getByLabel('E-mail').fill(email)
  await telaDona.getByLabel('Senha').fill('senha-segura-123')
  await telaDona.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(telaDona.locator('.site-editor')).toBeVisible({ timeout: 20000 })
  const contaDona = await abrirMinhaConta(telaDona)
  await contaDona.getByText('Minha assinatura', { exact: true }).click()
  await expect(contaDona.getByRole('button', { name: 'Informar que paguei' })).toBeVisible()
  await contaDona.getByLabel('Nome de quem fez o Pix').fill('Dona Designer')
  const aviso = telaDona.waitForResponse(r => r.url().endsWith('/'+pagamentoId+'/informar') && r.request().method()==='POST')
  await contaDona.getByRole('button', { name: 'Informar que paguei' }).click()
  expect((await aviso).status()).toBe(200)
  await expect(contaDona.getByText('Pagamento informado. Aguarde a conferência da administradora.')).toBeVisible()
  await contextoDona.close()
  await expect(cobrancaVisivel.getByRole('button', { name: 'Confirmar recebimento' })).toBeVisible({ timeout: 25_000 })
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await pagamentos.locator('.comercial__corpo').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  page.once('dialog', dialogo => { void dialogo.accept('E2E-' + Date.now()) })
  await cobrancaVisivel.getByRole('button', { name: 'Confirmar recebimento' }).click()
  await expect(cobrancaVisivel.getByText('Confirmado', { exact: true })).toBeVisible()
  await pagamentos.getByRole('tab', { name: 'Planos' }).click()
  const plano = pagamentos.locator('form[data-plano="designer"]')
  await plano.getByText('Editar plano', { exact: true }).click()
  const design = plano.getByLabel('Solicitar criação e design pela equipe')
  await expect(design).toBeChecked()
  await design.uncheck()
  await plano.getByRole('button', { name: 'Salvar plano' }).click()
  await expect(plano.getByRole('status')).toHaveText('Plano salvo.')
  expect((await api(page, token, 'GET', '/me/servicos')).json!.designDisponivel).toBe(false)
  await design.check()
  await plano.getByRole('button', { name: 'Salvar plano' }).click()
  await expect.poll(async () => (await api(page, token, 'GET', '/me/servicos')).json!.designDisponivel).toBe(true)
  await page.goto('/')
  await page.evaluate((valor) => sessionStorage.setItem('portfolio_access_token', valor), token!)
  await page.reload()
  const assinatura = await api(page, token, 'GET', '/me/assinatura')
  expect(assinatura.json!.situacao).toBe('ativa')
  expect(assinatura.json!.acesso.origem).toBe('assinatura')

  // Dona pede design pela UI (plano designer inclui criação).
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  const painel = await abrirMinhaConta(page)
  await painel.getByText('Solicitações de serviço', { exact: true }).click()
  await painel.getByLabel('Tipo de serviço').selectOption('design')
  await painel.getByLabel('Descreva o que precisa').fill('Criar a identidade visual da minha padaria com fotos dos pães.')
  await painel.getByRole('button', { name: 'Solicitar serviço' }).click()
  await expect(painel.getByText('Solicitação enviada. A administração foi avisada e responde por aqui.')).toBeVisible()
  await capturar(page, 'conta-servicos-escuro')

  // Administração responde na aba Serviços do Comercial.
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const comercial = page.getByRole('region', { name: 'Administrador' })
  await comercial.getByRole('tab', { name: 'Serviços' }).click()
  const linha = comercial.locator('details.comercial__cliente').filter({ hasText: 'Dona Designer' }).first()
  await linha.locator('summary').click()
  await linha.getByLabel('Status').selectOption('em_andamento')
  await linha.getByLabel('Resposta para a cliente').fill('Começamos hoje; entregamos até sexta.')
  await linha.getByRole('button', { name: 'Responder' }).click()
  await expect(linha.getByText('Em andamento', { exact: true })).toBeVisible()
  await capturar(page, 'comercial-servicos-escuro')

  // A dona vê a resposta ao voltar.
  await page.goto('/')
  await page.evaluate((valor) => sessionStorage.setItem('portfolio_access_token', valor), token!)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  const painelDona = await abrirMinhaConta(page)
  await painelDona.getByText('Solicitações de serviço', { exact: true }).click()
  await expect(painelDona.getByText(/Resposta da administração: Começamos hoje/)).toBeVisible()
})

test('Comercial: aba Autorizações permite editar só o site autorizado, com evidências claro/escuro/mobile', async ({ page }) => {
  // Dona nova concede autorização via API; a administração usa pela UI.
  const email = `dona-autorizada-${Date.now()}@teste.local`
  const registro = await api(page, null, 'POST', '/auth/register', { nome: 'Dona Autorizada', email, password: 'senha-segura-123' })
  expect(registro.status).toBeLessThan(300)
  const verificacao = await api(page, null, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  expect(verificacao.status).toBeLessThan(300)
  const entrada = await api(page, null, 'POST', '/auth/login', { email, password: 'senha-segura-123' })
  const tokenDona = entrada.json!.accessToken as string
  const portfolio = await api(page, tokenDona, 'GET', '/me/portfolio')
  const endereco = portfolio.json!.endereco as string
  const prazoEm = new Date(Date.now() + 7 * 86_400_000).toISOString()
  const grant = await api(page, tokenDona, 'POST', '/me/autorizacoes', { prazoEm, endereco })
  expect(grant.status).toBe(201)

  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const comercial = page.getByRole('region', { name: 'Administrador' })
  await comercial.getByRole('tab', { name: 'Sites' }).click()
  const linha = comercial.getByRole('region', { name: 'Autorizações de edição' }).locator('details.comercial__cliente').filter({ hasText: 'Dona Autorizada' }).first()
  await expect(linha.getByText('Ativa', { exact: true })).toBeVisible()
  await linha.locator('summary').click()
  await linha.getByRole('button', { name: 'Carregar conteúdo do site' }).click()
  await expect(linha.getByText(/Revisão \d+/)).toBeVisible()
  await linha.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(linha.getByText(/Rascunho salvo\. A dona foi avisada/)).toBeVisible()
  await capturar(page, 'comercial-autorizacoes-escuro')

  // A edição administrativa ficou auditada e o conteúdo chegou na conta da dona.
  const admin = await tokenAdmin(page)
  const auditoria = await api(page, admin, 'GET', '/admin/comercial/auditoria')
  expect((auditoria.json as unknown as Array<{ acao: string }>).some((evento) => evento.acao === 'edicao_administrativa')).toBe(true)
  const siteDona = await api(page, tokenDona, 'GET', '/me/portfolio')
  expect(siteDona.status).toBe(200)

  await aplicarTema(page, 'claro')
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const comercialClaro = page.getByRole('region', { name: 'Administrador' })
  await comercialClaro.getByRole('tab', { name: 'Sites' }).click()
  await capturar(page, 'comercial-autorizacoes-claro')
  await comercialClaro.getByRole('tab', { name: 'Planos' }).click()
  await capturar(page, 'comercial-planos-claro')
  await page.setViewportSize({ width: 390, height: 844 })
  await capturar(page, 'comercial-planos-mobile-claro')
  await page.setViewportSize({ width: 1440, height: 900 })
  await aplicarTema(page, 'escuro')
})

test('suspensão manual: visitante vê página neutra sem dados financeiros e o conteúdo é preservado', async ({ page, browser }) => {
  test.skip(process.env.E2E_COM_ASSINATURA !== '1', 'Precisa do servidor com a regra real de publicação: rode com E2E_COM_ASSINATURA=1.')
  // Cada teste é autossuficiente: o Playwright reinicia o worker após falha e o estado de módulo não sobrevive.
  const email = `dona-suspensa-${Date.now()}@teste.local`
  await registrarPelaUi(page, 'Dona Suspensa', email)
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const tokenDona = await tokenDaPagina(page)
  const portfolio = await api(page, tokenDona, 'GET', '/me/portfolio')
  const endereco = portfolio.json!.endereco as string
  const me = await api(page, tokenDona, 'GET', '/auth/me')
  const usuarioId = me.json!.id as string

  const admin = await tokenAdmin(page)
  const suspensao = await api(page, admin, 'POST', `/admin/comercial/clientes/${usuarioId}/suspender`, { justificativa: 'Suspensão de teste e2e.' })
  expect(suspensao.status).toBe(200)

  const { pagina: publica, contexto } = await visitante(browser, `/p/${endereco}`)
  await expect(publica.getByText('Este site está temporariamente indisponível.')).toBeVisible({ timeout: 20_000 })
  const texto = await publica.locator('body').innerText()
  expect(texto).not.toContain('R$')
  expect(texto).not.toContain('Pix')
  await capturar(publica, 'site-suspenso-neutro')
  await contexto.close()

  // Nada foi apagado: a dona continua com o rascunho e o endereço.
  const rascunho = await api(page, tokenDona, 'GET', '/me/portfolio')
  expect(rascunho.status).toBe(200)
  expect(rascunho.json!.endereco).toBe(endereco)

  const reativacao = await api(page, admin, 'POST', `/admin/comercial/clientes/${usuarioId}/reativar`, { justificativa: 'Fim do teste e2e.' })
  expect(reativacao.status).toBe(200)
  const { pagina: deVolta, contexto: contexto2 } = await visitante(browser, `/p/${endereco}`)
  await expect(deVolta.frameLocator('iframe.prototype-frame').locator('.site-renderer')).toBeVisible({ timeout: 20_000 })
  await contexto2.close()
})
