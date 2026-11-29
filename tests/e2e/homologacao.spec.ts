import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

// Roda só com BASE_URL apontando para a homologação: BASE_URL=https://... npm run test:e2e
// PRODUCAO_URL é o portfólio da Ana que está no ar hoje e serve de referência: nada pode mudar para ela.
const producao = process.env.PRODUCAO_URL ?? 'https://ana-portifolio-0ie8.onrender.com'

const textoDoPortfolio = async (page: Page, url: string) => {
  await page.goto(url)
  const corpo = page.frameLocator('iframe.prototype-frame').locator('body')
  await expect(corpo).toContainText('Ana Paula')
  await page.waitForTimeout(1500)
  // O balão "Fale comigo" aparece com atraso por animação; não faz parte do conteúdo.
  return (await corpo.innerText()).replace('Fale comigo', '').replace(/\s+/g, ' ').trim()
}

const cadastrarUsuario = async (request: APIRequestContext) => {
  const email = `e2e-${Date.now()}@teste.local`
  const password = 'senha-e2e-segura-123'
  const cadastro = await request.post('/api/v1/auth/register', {
    data: { nome: 'Usuária de Homologação', email, password },
  })
  expect(cadastro.status()).toBe(201)
  const { endereco } = await cadastro.json()
  const login = await request.post('/api/v1/auth/login', { data: { email, password } })
  expect(login.status()).toBe(200)
  const { accessToken } = await login.json()
  return { endereco, cabecalho: { Authorization: `Bearer ${accessToken}` } }
}

test('portfólio da Ana na homologação é idêntico ao da produção', async ({ page, baseURL }) => {
  const emProducao = await textoDoPortfolio(page, producao)
  const emHomologacao = await textoDoPortfolio(page, baseURL!)
  expect(emHomologacao).toBe(emProducao)
})

test('nenhum arquivo do portfólio falha ao carregar', async ({ page, baseURL }) => {
  const falhas: string[] = []
  page.on('response', (resposta) => {
    if (resposta.url().startsWith(baseURL!) && resposta.status() >= 400 && !resposta.url().includes('/api/')) {
      falhas.push(`${resposta.status()} ${resposta.url()}`)
    }
  })
  await textoDoPortfolio(page, baseURL!)
  expect(falhas).toEqual([])
})

test('a API da homologação publica o portfólio da Ana', async ({ request }) => {
  const resposta = await request.get('/api/v1/portfolios/ana')
  expect(resposta.status()).toBe(200)
  const portfolio = await resposta.json()
  expect(portfolio.publicado).toBe(true)
})

test('usuário novo entra sem página publicada, publica, despublica e a Ana não muda', async ({ page, request, baseURL }) => {
  const antes = await textoDoPortfolio(page, baseURL!)
  const { endereco, cabecalho } = await cadastrarUsuario(request)

  // Conta nova: tem editor, mas nada público ainda.
  const proprio = await request.get('/api/v1/me/portfolio', { headers: cabecalho })
  expect(proprio.status()).toBe(200)
  const portfolio = await proprio.json()
  expect(portfolio.publicado).toBe(false)
  expect((await request.get(`/api/v1/portfolios/${endereco}`)).status()).toBe(404)

  // Publicar: a página pública passa a existir com exatamente o que foi enviado.
  const titulo = `Título editado ${Date.now()}`
  const conteudo = { ...portfolio.conteudo, profile: { ...portfolio.conteudo.profile, role: titulo } }
  const publicacao = await request.put('/api/v1/me/portfolio', {
    headers: cabecalho,
    data: { revisaoEsperada: portfolio.revisao, conteudo, publicado: true },
  })
  expect(publicacao.status()).toBe(200)
  const publica = await request.get(`/api/v1/portfolios/${endereco}`)
  expect(publica.status()).toBe(200)
  expect((await publica.json()).conteudo.profile.role).toBe(titulo)

  // Despublicar: volta a ser privada.
  const { revisao } = await publicacao.json()
  const retirada = await request.put('/api/v1/me/portfolio', {
    headers: cabecalho,
    data: { revisaoEsperada: revisao, conteudo, publicado: false },
  })
  expect(retirada.status()).toBe(200)
  expect((await request.get(`/api/v1/portfolios/${endereco}`)).status()).toBe(404)

  // O portfólio da Ana continua exatamente igual.
  expect(await textoDoPortfolio(page, baseURL!)).toBe(antes)
})
