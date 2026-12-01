import { expect, test, type Browser, type Page } from '@playwright/test'

// Fluxo completo pela tela. Roda local (playwright.config.ts sobe tudo) ou em outro ambiente com BASE_URL.
const emailDaAna = process.env.ADMIN_E2E_EMAIL ?? 'admin-e2e@teste.local'
const senhaDaAna = process.env.ADMIN_E2E_PASSWORD ?? 'senha-e2e-da-admin'

// O editor foi desenhado para telas de desktop.
test.use({ viewport: { width: 1440, height: 900 } })

// O portfólio e o editor rodam dentro de um iframe (frontend/compartilhado/App.tsx).
const quadro = (page: Page) => page.frameLocator('iframe.prototype-frame')

async function criarContaPelaTela(page: Page, nome: string, email: string, senha: string) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Criar conta e começar' }).click()
}

async function entrarPelaTela(page: Page, email: string, senha: string) {
  await page.goto('/')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

// O aviso da barra mostra o link que foi copiado.
async function linkMostrado(page: Page) {
  const aviso = page.getByRole('status')
  await expect(aviso).toContainText('http')
  return ((await aviso.innerText()).match(/https?:\/\/\S+/) ?? [''])[0]
}

async function abrirComoVisitante(browser: Browser, caminho: string) {
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto(caminho)
  return pagina
}

test('quem acessa o site vê Entrar e Criar conta, não o portfólio de ninguém', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Prumo — início' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Crie. Personalize. Publique.' })).toBeVisible()
  await expect(page.getByText('Transforme suas ideias em páginas na internet, sem precisar programar.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Possibilidades de criação' })).toContainText('PortfóliosProdutosSoftwaresEmpresasProjetos')
  await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Criar conta' })).toBeVisible()
  await expect(page.locator('iframe.prototype-frame')).toHaveCount(0)
})

test('senha inválida mostra erro e continua na tela inicial', async ({ page }) => {
  await entrarPelaTela(page, emailDaAna, 'senha-errada-123')
  await expect(page.getByRole('alert')).not.toBeEmpty()
  await expect(page.locator('iframe.prototype-frame')).toHaveCount(0)
})

test('o portfólio da Ana abre pelo link público sem piscar o robô nem mostrar login', async ({ page }) => {
  let segurarCarregamento = false
  let liberarResposta!: () => void
  let avisarCargaRetida!: () => void
  const respostaLiberada = new Promise<void>((resolve) => {
    liberarResposta = resolve
  })
  const cargaRetida = new Promise<void>((resolve) => {
    avisarCargaRetida = resolve
  })

  await page.route('**/api/v1/portfolios/ana', async (route) => {
    if (
      segurarCarregamento &&
      page.url().endsWith('/p/ana') &&
      route.request().frame() !== page.mainFrame()
    ) {
      const resposta = await route.fetch()
      avisarCargaRetida()
      await respostaLiberada
      await route.fulfill({ response: resposta })
      return
    }
    await route.continue()
  })

  await page.goto('/')
  await page.getByRole('link', { name: 'Ver exemplos de sites' }).click()
  await expect(page).toHaveURL(/\/exemplos$/)
  await page.setViewportSize({ width: 1440, height: 900 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.exemplo-cartao').first().locator('.exemplo-previa iframe.pronta')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  // O site da Ana é o primeiro exemplo e abre pelo link público.
  segurarCarregamento = true
  const navegacao = page.waitForURL(/\/p\/ana$/)
  await page.locator('.exemplo-cartao').first().click()
  await navegacao
  await cargaRetida
  try {
    await expect(page.locator('iframe.prototype-frame')).toHaveCSS('visibility', 'hidden')
  } finally {
    liberarResposta()
  }
  await expect(quadro(page).locator('body')).toContainText('Ana Paula')
  await expect(quadro(page).locator('#portfolioLock')).toBeHidden()
  await expect(quadro(page).locator('#editorLogin')).toBeHidden()
  await expect(quadro(page).locator('.agent-stage')).toBeHidden()
})

test('página de exemplos funciona no desktop e mobile e leva ao cadastro', async ({ page }) => {
  await page.goto('/exemplos')
  await expect(page.locator('.exemplo-cartao').first()).toBeVisible()
  const busca = page.getByRole('searchbox', { name: 'Buscar exemplos por nome ou endereço' })
  const seletor = page.getByRole('combobox', { name: 'Filtrar exemplos por tipo' })
  await busca.fill('ana')
  await expect(page.locator('.exemplo-cartao')).toHaveCount(1)
  await busca.fill('nenhum-exemplo-com-este-nome')
  await expect(page.getByRole('status')).toHaveText('Nenhum exemplo encontrado.')
  await busca.fill('')

  if ((await seletor.locator('option').count()) > 1) {
    const tipoDisponivel = await seletor.locator('option').nth(1).getAttribute('value')
    if (tipoDisponivel) {
      await seletor.selectOption(tipoDisponivel)
      await expect(seletor).toHaveValue(tipoDisponivel)
      await expect(page.locator('.exemplo-cartao').first()).toBeVisible()
      await seletor.selectOption('todos')
    }
  }

  for (const largura of [1440, 390, 320]) {
    await page.setViewportSize({ width: largura, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura)
    if (largura === 1440) {
      const ocupacaoDosFiltros = await page.evaluate(() => {
        const filtros = document.querySelector('.exemplos-filtros')!
        const busca = filtros.querySelector('input')!
        const seletor = filtros.querySelector('select')!
        const espacamento = parseFloat(getComputedStyle(filtros).columnGap)
        return (busca.getBoundingClientRect().width + seletor.getBoundingClientRect().width + espacamento) /
          filtros.getBoundingClientRect().width
      })
      expect(ocupacaoDosFiltros).toBeGreaterThan(0.98)
    }
    if (largura === 1440 && (await page.locator('.exemplo-cartao').count()) === 1) {
      const proporcaoDoCartao = await page.evaluate(() => {
        const lista = document.querySelector('.exemplos-lista')!
        const cartao = document.querySelector('.exemplo-cartao')!
        return cartao.getBoundingClientRect().width / lista.getBoundingClientRect().width
      })
      expect(proporcaoDoCartao).toBeGreaterThan(0.55)
    }
    if (largura === 390) {
      expect(await page.evaluate(() => document.scrollingElement!.scrollHeight)).toBeGreaterThan(844)
      await page.evaluate(() => window.scrollTo(0, document.scrollingElement!.scrollHeight))
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    }
  }

  await page.getByRole('link', { name: 'Criar meu site' }).click()
  await expect(page).toHaveURL(/\/\?criar=conta$/)
  await expect(page.getByRole('tab', { name: 'Criar conta' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByLabel('Nome completo')).toBeVisible()
})

test('a Ana entra, cai no editor com o portfólio publicado e consegue compartilhar', async ({ page, request, browser }) => {
  await entrarPelaTela(page, emailDaAna, senhaDaAna)

  await expect(quadro(page).locator('#editorStudio')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')

  // O que ela edita é exatamente o que está publicado.
  const login = await request.post('/api/v1/auth/login', { data: { email: emailDaAna, password: senhaDaAna } })
  const { accessToken } = await login.json()
  const proprio = await (await request.get('/api/v1/me/portfolio', { headers: { Authorization: `Bearer ${accessToken}` } })).json()
  const publico = await (await request.get('/api/v1/portfolios/ana')).json()
  expect(proprio.endereco).toBe('ana')
  // A versão pública esconde de propósito o conhecimento privado do assistente; o resto é idêntico.
  const semPrivado = ({ assistant, prototypeState, ...resto }: Record<string, unknown>) => resto
  expect(semPrivado(proprio.conteudo)).toEqual(semPrivado(publico.conteudo))

  // Link de compartilhar: a Ana abre o próprio portfólio por ele.
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = await linkMostrado(page)
  expect(link).toMatch(/\/p\/ana$/)
  const visitante = await abrirComoVisitante(browser, new URL(link).pathname)
  await expect(quadro(visitante).locator('body')).toContainText('Ana Paula')
})

test('usuário novo cria a conta, edita o portfólio, publica e o visitante vê exatamente o que foi editado', async ({ page, browser }) => {
  const email = `maria-${Date.now()}@teste.local`
  const senha = 'senha-segura-123'
  await criarContaPelaTela(page, 'Maria da Silva', email, senha)

  // Conta nova cai direto no editor, ainda como rascunho.
  await expect(quadro(page).locator('#editorStudio')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Seu portfólio')).toContainText('Rascunho')
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  await expect(page.getByRole('status')).toContainText('Ainda não publicado')

  // Edita conteúdo, links e aparência.
  const editor = quadro(page)
  await editor.locator('#editorIdentityNameV86').fill('Maria Editada')
  await editor.locator('#editorAreaV99').selectOption({ index: 1 })
  await editor.locator('#editorLevelV91').selectOption({ index: 1 })
  await editor.locator('#editorEmailV90').fill('maria.editada@teste.local')
  await editor.locator('#editorWhatsappV90').fill('51 90000-0000')
  await editor.locator('#editorLinkGitHubV87').fill('https://github.com/maria-editada')
  await editor.getByText('02 Aparência').click()
  await editor.locator('.system-swatch-v178[data-system-color-v178="#9b8cff"]').click()

  // Edita um texto direto na página. O site nasce vazio: primeiro adiciona o
  // bloco pela biblioteca, depois edita o texto dele.
  await editor.getByText('01 Conteúdo').click()
  await editor.locator('.editor-module-visibility[aria-label="Exibir Contato"]').click()
  await editor.locator('#editorTextToggleV82').click()
  await editor.locator('#contato h2[contenteditable="true"]').fill('Título escrito pela Maria')

  // Salvar publica.
  await editor.locator('#editorSaveV82').click()
  await editor.locator('#editorConfirmSaveV146').click()
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')

  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = await linkMostrado(page)
  expect(link).toMatch(/\/p\/maria-da-silva-/)

  // Visitante anônimo abre o link: vê a edição, sem cadeado, e nada da Ana.
  const visitante = await abrirComoVisitante(browser, new URL(link).pathname)
  const pagina = quadro(visitante)
  await expect(pagina.locator('body')).toContainText('Maria Editada', { timeout: 20_000 })
  await expect(pagina.locator('body')).toContainText('maria.editada@teste.local')
  await expect(pagina.locator('main')).toContainText('Título escrito pela Maria')
  await expect(pagina.locator('body')).not.toContainText('Ana Paula')
  await expect(pagina.locator('a[href="https://github.com/maria-editada"]').first()).toBeAttached()
  await expect(pagina.locator('#portfolioLock')).toBeHidden()

  // Exemplos de sites: o site publicado aparece por padrão e sai quando a Maria desmarca a opção.
  const enderecoDaMaria = new URL(link).pathname
  const cartaoDaMaria = (pagina: Page) => pagina.locator(`.exemplo-cartao[href="${enderecoDaMaria}"]`)
  await visitante.goto('/exemplos')
  await expect(visitante.locator('.exemplo-cartao').first()).toBeVisible()
  await expect(cartaoDaMaria(visitante)).toContainText('Maria Editada')

  const emExemplos = page.getByLabel('Em exemplos')
  await expect(emExemplos).toBeChecked()
  await emExemplos.uncheck()
  await expect(page.getByRole('status')).toContainText('saiu de Exemplos')
  await visitante.reload()
  await expect(cartaoDaMaria(visitante)).toHaveCount(0)

  await emExemplos.check()
  await expect(page.getByRole('status')).toContainText('aparece em Exemplos')
  await visitante.reload()
  await expect(cartaoDaMaria(visitante)).toContainText('Maria Editada')
  await expect(visitante.locator('.exemplo-cartao').first()).toContainText('Site da equipe')

  await emExemplos.uncheck()
  await visitante.reload()
  await expect(visitante.locator('.exemplo-cartao').first()).toBeVisible()
  await expect(cartaoDaMaria(visitante)).toHaveCount(0)

  // Sair e entrar de novo: o editor devolve o que foi salvo.
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible()
  await entrarPelaTela(page, email, senha)
  await expect(quadro(page).locator('#editorIdentityNameV86')).toHaveValue('Maria Editada', { timeout: 20_000 })
  await expect(quadro(page).locator('#editorEmailV90')).toHaveValue('maria.editada@teste.local')
})

test('trocar de conta não exibe o perfil anterior enquanto o novo perfil carrega', async ({ page }) => {
  const instante = Date.now()
  const senha = 'senha-segura-123'
  await criarContaPelaTela(page, 'Conta Um', `conta-um-${instante}@teste.local`, senha)
  await expect(quadro(page).locator('#editorStudio')).toBeVisible({ timeout: 20_000 })

  const editor = quadro(page)
  await editor.locator('#editorIdentityNameV86').fill('PERFIL RESIDUAL DA CONTA UM')
  await expect(editor.locator('body')).toContainText('PERFIL RESIDUAL DA CONTA UM')

  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible()
  const chavesResiduais = await page.evaluate(() =>
    Object.keys(localStorage).filter(
      (chave) => chave.startsWith('ana_portfolio_') || chave.startsWith('ana-portfolio:'),
    ),
  )
  expect(chavesResiduais).toEqual([])

  const leiturasPublicas: string[] = []
  page.on('request', (requisicao) => {
    if (requisicao.url().includes('/api/v1/portfolios/')) leiturasPublicas.push(requisicao.url())
  })
  await page.route('**/api/v1/me/portfolio', async (rota) => {
    await new Promise((resolver) => setTimeout(resolver, 800))
    await rota.continue()
  })

  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Conta Dois')
  await page.getByLabel('E-mail').fill(`conta-dois-${instante}@teste.local`)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Criar conta e começar' }).click()

  await expect(page.locator('iframe.prototype-frame')).toBeVisible()
  await expect(quadro(page).locator('body')).not.toContainText('PERFIL RESIDUAL DA CONTA UM')
  await expect(quadro(page).locator('#editorStudio')).toBeVisible({ timeout: 20_000 })
  await expect(quadro(page).locator('#editorIdentityNameV86')).toHaveValue('')
  expect(leiturasPublicas).toEqual([])
})

const emailDaContaVazia = `conta-vazia-${Date.now()}@teste.local`
const senhaDaContaVazia = 'senha-segura-123'

// Este teste e o seguinte rodam em ordem, na mesma conta (serial), para gastar um cadastro só.
test.describe.configure({ mode: 'serial' })

test('conta nova abre o editor vazio, sem mostrar o portfólio da Ana nem oscilar', async ({ page }) => {
  await criarContaPelaTela(page, 'Conta Vazia', emailDaContaVazia, senhaDaContaVazia)

  // Amostra o quadro a cada 30 ms: sempre que ele estiver visível, não pode haver conteúdo da Ana.
  const momentosComConteudoDaAna = await page.evaluate(async () => {
    const encontrados: string[] = []
    const inicio = Date.now()
    while (Date.now() - inicio < 6000) {
      const quadro = document.querySelector<HTMLIFrameElement>('iframe.prototype-frame')
      const visivel = !!quadro && getComputedStyle(quadro).visibility === 'visible'
      const texto = quadro?.contentDocument?.body?.innerText ?? ''
      if (visivel && /Ana Paula|Lysyk/i.test(texto)) encontrados.push(`${Date.now() - inicio}ms`)
      await new Promise((resolver) => setTimeout(resolver, 30))
    }
    return encontrados
  })

  expect(momentosComConteudoDaAna).toEqual([])
  await expect(quadro(page).locator('#editorStudio')).toBeVisible()
  await expect(quadro(page).locator('#editorIdentityNameV86')).toHaveValue('')
  await expect(quadro(page).locator('body')).toContainText('Seu site começa vazio')

  // O painel mostra título e campos sem escolha, nunca os valores da Ana.
  await expect(quadro(page).locator('#editorOwnerNameV86')).toHaveText('Seu site')
  for (const campo of ['#editorAreaV99', '#editorProfessionV91', '#editorLevelV91']) {
    await expect(quadro(page).locator(campo)).toHaveValue('')
  }
  await expect(quadro(page).locator('#editorEmailV90')).toHaveValue('')
  await expect(quadro(page).locator('#editorWhatsappV90')).toHaveValue('')
})

test('escolher um modelo já monta o site com as seções dele, sem precisar ativar bloco por bloco', async ({ page }) => {
  // Entra na conta criada no teste anterior, porque o cadastro é limitado a 5 por IP.
  await entrarPelaTela(page, emailDaContaVazia, senhaDaContaVazia)
  const editor = quadro(page)
  await expect(editor.locator('#editorStudio')).toBeVisible({ timeout: 20_000 })
  await expect(editor.locator('#canvasEmptyStateV201')).toBeVisible()

  await editor.locator('#escolhaModeloV200 button[data-modelo="cardapio"]').click()

  await expect(editor.locator('#canvasEmptyStateV201')).toBeHidden()
  await expect(editor.locator('#escolhaModeloV200')).toBeHidden()
  // As seções do Cardápio aparecem no menu do site, e nenhuma é do portfólio.
  const menu = editor.locator('.nav-links')
  await expect(menu).toContainText('Itens do cardápio')
  await expect(menu).toContainText('Categorias')
  await expect(menu).not.toContainText('Competências')
})

test('site de modelo publicado: sem dados da Ana, sem placeholders e com a ordem preservada', async ({ page, browser }) => {
  // Entra na conta já criada (o cadastro é limitado por IP), escolhe o Cardápio e publica.
  await entrarPelaTela(page, emailDaContaVazia, senhaDaContaVazia)
  const editor = quadro(page)
  await expect(editor.locator('#editorStudio')).toBeVisible({ timeout: 20_000 })
  await editor.locator('#escolhaModeloV200 button[data-modelo="cardapio"]').click()
  await editor.locator('#editorIdentityNameV86').fill('Café Grão de Ouro')
  await editor.locator('#editorSaveV82').click()
  await editor.locator('#editorConfirmSaveV146').click()
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = await linkMostrado(page)

  const ordemDasSecoes = (quadroDaPagina: ReturnType<typeof quadro>) =>
    quadroDaPagina.locator('main').evaluate((main) =>
      [...main.children].filter((filho) => filho.matches('section[id]')).map((secao) => secao.id),
    )
  const salva = await ordemDasSecoes(editor)
  expect(salva[0]).toBe('inicio')

  // Sair e entrar de novo: a ordem é a mesma, a Capa continua primeiro.
  await page.getByRole('button', { name: 'Sair' }).click()
  await entrarPelaTela(page, emailDaContaVazia, senhaDaContaVazia)
  await expect(quadro(page).locator('#editorStudio')).toBeVisible({ timeout: 20_000 })
  await expect(quadro(page).locator('#editorIdentityNameV86')).toHaveValue('Café Grão de Ouro')
  expect(await ordemDasSecoes(quadro(page))).toEqual(salva)

  // O visitante vê o mesmo nome e a mesma ordem, e nada da Ana nem texto de preenchimento.
  const visitante = await abrirComoVisitante(browser, new URL(link).pathname)
  const pagina = quadro(visitante)
  await expect(pagina.locator('body')).toContainText('Café Grão de Ouro', { timeout: 20_000 })
  expect(await ordemDasSecoes(pagina)).toEqual(salva)
  const textoDoVisitante = (await pagina.locator('body').innerText()).toLowerCase()
  for (const proibido of [
    'analista de testes', 'qa web', 'prototipo.html', 'adicione seu conteúdo', 'adicionar link',
    'sobre mim', 'no meu dia a dia', 'portfólio profissional',
  ]) {
    expect(textoDoVisitante, `o visitante não deve ver "${proibido}"`).not.toContain(proibido)
  }
})

test('endereço que não existe mostra portfólio não encontrado', async ({ page }) => {
  await page.goto('/p/nao-existe-mesmo')
  await expect(page.getByRole('heading', { name: 'Portfólio não encontrado' })).toBeVisible()
})
