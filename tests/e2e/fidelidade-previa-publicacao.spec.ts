import { expect, test, type Locator, type Page } from '@playwright/test'

// Fidelidade: o que a pessoa vê na "prévia da publicação" do editor precisa ser o que o visitante vê na URL pública.
// Compara estrutura, textos e estilos computados em quatro tamanhos de tela, para cada modelo oferecido.
test.setTimeout(180_000)

const TELAS = [
  { nome: 'desktop', width: 1440, height: 900 },
  { nome: 'notebook', width: 1280, height: 800 },
  { nome: 'tablet', width: 768, height: 1024 },
  { nome: 'celular', width: 390, height: 844 },
]

const ESTILOS = [
  'display', 'position', 'color', 'background-color', 'background-image', 'font-family', 'font-size', 'font-weight',
  'line-height', 'letter-spacing', 'text-align', 'border-radius', 'border-top-width', 'box-shadow', 'opacity',
  'padding-top', 'padding-left', 'margin-top', 'margin-left', 'gap', 'flex-direction', 'grid-template-columns',
]

// Foto do site visível: uma linha por elemento, com o que a pessoa enxerga (texto, estilos) e não com detalhes internos.
async function fotografar(raiz: Locator) {
  return raiz.evaluate((no, estilos) => {
    const elementos = [no, ...Array.from(no.querySelectorAll('*'))]
    return elementos
      .filter((el) => !el.closest('[data-editor-ferramenta], .pi-indicador, .site-editor__ferramentas'))
      .map((el) => {
        const css = getComputedStyle(el)
        const textoProprio = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent?.trim()).join(' ').trim()
        return `${el.tagName.toLowerCase()}.${Array.from(el.classList).filter((c) => !/editavel|selecionad|--editando/.test(c)).sort().join('.')}|${textoProprio}|${estilos.map((p) => css.getPropertyValue(p)).join('~')}`
      })
  }, ESTILOS)
}

async function criarConta(page: Page, nome: string) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(`fidelidade-${Date.now()}-${Math.floor(Math.random() * 1e6)}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

// Quantidade de modelos oferecidos no editor (todos menos o site em branco): cada um vira um teste próprio.
const QUANTIDADE_DE_MODELOS = Number(process.env.FIDELIDADE_MODELOS ?? 9)

for (let posicao = 0; posicao < QUANTIDADE_DE_MODELOS; posicao += 1) {
  test(`prévia da publicação e site publicado são iguais — modelo ${posicao + 1}`, async ({ browser }) => {
    const dono = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const pagina = await dono.newPage()
    await criarConta(pagina, `Fidelidade ${posicao}`)
    const botoes = pagina.getByRole('region', { name: 'Modelos prontos' }).locator('.modelos-trilho > li > button')
    await expect(botoes).toHaveCount(9)
    const modelo = ((await botoes.nth(posicao).innerText()).split('\n')[0] ?? `modelo-${posicao}`).trim()
    await botoes.nth(posicao).click()
    // Texto de exemplo não editado não vai para o site publicado. Para comparar o site inteiro, a pessoa
    // (aqui, o teste) escreve em cada texto da página, como faria ao personalizar o modelo.
    const textos = pagina.locator('.site-renderer .site-editavel')
    const total = await textos.count()
    expect(total).toBeGreaterThan(5)
    for (let n = 0; n < total; n += 1) {
      const campo = textos.nth(n)
      if (!(await campo.isVisible())) continue
      await campo.scrollIntoViewIfNeeded({ timeout: 3_000 })
      await campo.click()
      await campo.fill(n === 0 ? `Site ${modelo.slice(0, 20)}` : `Texto ${n} do modelo ${modelo.slice(0, 12)}`)
      await campo.evaluate((el) => (el as HTMLElement).blur())
    }
    await pagina.getByRole('button', { name: 'Publicar', exact: true }).click()
    await expect(pagina.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
    const endereco = await pagina.evaluate(async () => {
      const resposta = await fetch('/api/v1/me/portfolio', { headers: { Authorization: `Bearer ${sessionStorage.getItem('portfolio_access_token')}` } })
      return (await resposta.json()).endereco as string
    })
    await pagina.getByRole('button', { name: 'Ver prévia da publicação' }).click()

    const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const paginaPublica = await visitante.newPage()
    const divergencias: string[] = []

    for (const tela of TELAS) {
      await pagina.setViewportSize(tela)
      await paginaPublica.setViewportSize(tela)
      await paginaPublica.goto(`/p/${endereco}`)
      const publicado = paginaPublica.frameLocator('iframe.prototype-frame').locator('.site-renderer')
      await expect(publicado).toBeVisible({ timeout: 20_000 })
      const previa = pagina.locator('.site-editor__moldura .site-renderer')
      await expect(previa).toBeVisible()
      // Os dois contextos nascem com "reduzir movimento": mesmo estado de animação, tudo já no lugar final.
      await pagina.waitForTimeout(400)
      const daPrevia = await fotografar(previa)
      const doPublicado = await fotografar(publicado)
      const falhas = daPrevia.map((linha, i) => ({ i, linha })).filter(({ linha, i }) => linha !== (doPublicado[i] ?? '<ausente>'))
      if (daPrevia.length !== doPublicado.length) divergencias.push(`${modelo} @ ${tela.nome}: ${daPrevia.length} elementos na prévia × ${doPublicado.length} no publicado`)
      else if (falhas.length) divergencias.push(`${modelo} @ ${tela.nome}: ${falhas.length} diferença(s). Ex.: prévia=${falhas[0].linha.slice(0, 260)} | publicado=${(doPublicado[falhas[0].i] ?? '').slice(0, 260)}`)
      await pagina.screenshot({ path: `test-results/evidencias/fidelidade-${posicao + 1}-${tela.nome}-previa.png` })
      await paginaPublica.screenshot({ path: `test-results/evidencias/fidelidade-${posicao + 1}-${tela.nome}-publicado.png` })
    }
    await dono.close()
    await visitante.close()
    expect(divergencias, divergencias.join('\n')).toEqual([])
  })
}

// O modelo G3 Institucional tem botão próprio (fora dos nove) e é o mais sensível: marca animada, fragmentos e CSS por seção.
test('prévia da publicação e site publicado são iguais — G3 Institucional', async ({ browser }) => {
  const dono = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const pagina = await dono.newPage()
  await criarConta(pagina, 'Fidelidade G3')
  await pagina.getByRole('button', { name: /G3 Institucional/ }).click()
  await pagina.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(pagina.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const endereco = await pagina.evaluate(async () => {
    const resposta = await fetch('/api/v1/me/portfolio', { headers: { Authorization: `Bearer ${sessionStorage.getItem('portfolio_access_token')}` } })
    return (await resposta.json()).endereco as string
  })
  await pagina.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const paginaPublica = await visitante.newPage()
  const divergencias: string[] = []
  for (const tela of TELAS) {
    await pagina.setViewportSize(tela)
    await paginaPublica.setViewportSize(tela)
    await paginaPublica.goto(`/p/${endereco}`)
    const publicado = paginaPublica.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    await expect(publicado).toBeVisible({ timeout: 20_000 })
    const previa = pagina.locator('.site-editor__moldura .site-renderer')
    await expect(previa).toBeVisible()
    await pagina.waitForTimeout(400)
    const daPrevia = await fotografar(previa)
    const doPublicado = await fotografar(publicado)
    const falhas = daPrevia.map((linha, i) => ({ i, linha })).filter(({ linha, i }) => linha !== (doPublicado[i] ?? '<ausente>'))
    if (daPrevia.length !== doPublicado.length) divergencias.push(`G3 @ ${tela.nome}: ${daPrevia.length} elementos na prévia × ${doPublicado.length} no publicado`)
    else if (falhas.length) divergencias.push(`G3 @ ${tela.nome}: ${falhas.length} diferença(s). Ex.: prévia=${falhas[0].linha.slice(0, 300)} | publicado=${(doPublicado[falhas[0].i] ?? '').slice(0, 300)}`)
    await pagina.screenshot({ path: `test-results/evidencias/fidelidade-g3-${tela.nome}-previa.png` })
    await paginaPublica.screenshot({ path: `test-results/evidencias/fidelidade-g3-${tela.nome}-publicado.png` })
  }
  await dono.close()
  await visitante.close()
  expect(divergencias, divergencias.join('\n')).toEqual([])
})
