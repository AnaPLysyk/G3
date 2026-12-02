import { expect, test, type Page } from '@playwright/test'
import { criarSiteG3Institucional } from '../../frontend/telas/editor/modelo-g3-institucional.ts'
import { criarSiteAcaiDaThais } from '../../frontend/telas/editor/modelo-acai-da-thais.ts'

// Fidelidade aos protótipos aprovados (G3 Institucional e Açaí da Thaís): medidas tiradas do site publicado
// que só passam com os ajustes ancorados nos IDs do modelo. Sem eles, o título abre numa linha só,
// o rodapé do açaí vira flex e os filetes somem — cada asserção abaixo falha nesse cenário.

async function abrirPublico(page: Page, chave: string, site: unknown) {
  await page.route('**/api/v1/portfolios/**', (rota) => rota.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ endereco: chave, publicado: true, emExemplos: true, revisao: 1, conteudo: { website: site, profile: { name: '' } } }),
  }))
  await page.goto(`/site-generico.html?portfolio=${chave}`)
  await expect(page.locator('.site-renderer')).toBeVisible()
}

const medir = (page: Page, seletor: string) => page.locator(seletor).first().evaluate((el) => {
  const css = getComputedStyle(el)
  const r = el.getBoundingClientRect()
  return { w: r.width, h: r.height, right: r.right, fs: parseFloat(css.fontSize), lh: parseFloat(css.lineHeight), shadow: css.boxShadow, display: css.display, pb: css.paddingBottom, fd: css.flexDirection }
})

test('G3 publicado: abertura em duas linhas, fechamento numa e filete da vitrine visível', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirPublico(page, 'g3', criarSiteG3Institucional())
  const h1 = await medir(page, '#g3-abertura .site-componente--titulo')
  expect(h1.h / h1.lh, 'abertura quebrada em duas linhas, como no protótipo').toBeGreaterThan(1.9)
  expect(h1.h / h1.lh).toBeLessThan(2.1)
  const fechamento = await medir(page, '#g3-fechamento .site-componente--titulo')
  expect(fechamento.h / fechamento.fs, 'fechamento numa linha só na tela grande').toBeLessThan(1.3)
  const vitrine = await medir(page, '#g3-produtos .site-componente--produto')
  expect(vitrine.shadow, 'filete superior do painel sobrevive a "contornos: nenhum"').toContain('inset')
  const marca = await medir(page, '.site-renderer__marca')
  expect(marca.fs, 'nome da marca no corpo pequeno do protótipo').toBe(11)
  expect((await medir(page, '.site-renderer__rodape')).display, 'créditos vivem na faixa de fechamento').toBe('none')
})

test('G3 publicado no celular: abertura em duas linhas e nada fora da tela', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirPublico(page, 'g3', criarSiteG3Institucional())
  const h1 = await medir(page, '#g3-abertura .site-componente--titulo')
  expect(h1.h / h1.lh).toBeGreaterThan(1.9)
  const rolagem = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.documentElement.clientWidth)
  expect(rolagem).toBe(0)
})

test('Açaí publicado: rodapé em grade com links à direita e filete próprio', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirPublico(page, 'acai', criarSiteAcaiDaThais())
  const rodape = await medir(page, '.site-renderer__rodape')
  expect(rodape.display, 'grade do protótipo vence a variante genérica de rodapé').toBe('grid')
  expect(rodape.shadow, 'filete do rodapé sobrevive a "contornos: nenhum"').toContain('inset')
  const nav = await medir(page, '.site-renderer__rodape nav')
  const pad = await page.locator('.site-renderer__rodape').evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))
  expect(Math.abs(nav.right - (1440 - pad)), 'links encostados na margem direita').toBeLessThanOrEqual(4)
  const marca = await medir(page, '.acai-thais__marca-rodape')
  expect(marca.w, 'marca do rodapé no tamanho do próprio texto, não da coluna').toBeLessThan(200)
})

test('Açaí publicado no celular: respiro de 90px e links em coluna à direita', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirPublico(page, 'acai', criarSiteAcaiDaThais())
  const rodape = await medir(page, '.site-renderer__rodape')
  expect(rodape.pb).toBe('90px')
  const nav = await medir(page, '.site-renderer__rodape nav')
  expect(nav.fd).toBe('column')
  expect(Math.abs(nav.right - (390 - 20)), 'coluna de links na margem direita').toBeLessThanOrEqual(4)
})

// Os dois sites nascem de uma conta nova, pela tela, com os recursos do editor — e aparecem em Exemplos.
test('conta nova monta G3 e Açaí da Thaís do zero e os dois aparecem na galeria de exemplos', async ({ page, browser }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Dona Dos Protótipos')
  await page.getByLabel('E-mail').fill(`prototipos-${Date.now()}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  // O link "Visitar" da barra aponta sempre para o site ativo da conta.
  const enderecoAtual = async () => new URL(await page.locator('nav.barra-conta a[href^="/p/"]').getAttribute('href') ?? '', 'http://x').pathname.replace('/p/', '')

  await page.getByRole('region', { name: 'Modelos completos' }).getByRole('button', { name: 'G3 Institucional' }).click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const enderecoG3 = await enderecoAtual()

  await page.getByRole('button', { name: /Meus sites/ }).click()
  await page.getByRole('button', { name: '+ Novo site' }).click()
  await expect(page.getByRole('region', { name: 'Modelos completos' })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('region', { name: 'Modelos completos' }).getByRole('button', { name: 'Açaí da Thaís' }).click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const enderecoAcai = await enderecoAtual()
  expect(enderecoAcai).not.toBe(enderecoG3)

  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const galeria = await visitante.newPage()
  await galeria.goto('/exemplos')
  await expect(galeria.locator('.exemplo-cartao').first()).toBeVisible({ timeout: 20_000 })
  // Sites da mesma pessoa ficam agrupados num cartão com setas: percorre cada grupo até ver os dois endereços.
  const vistos = new Set<string>()
  const grupos = galeria.locator('.exemplo-grupo')
  const totalDeGrupos = await grupos.count()
  for (let g = 0; g < totalDeGrupos; g += 1) {
    const grupo = grupos.nth(g)
    for (let volta = 0; volta < 6; volta += 1) {
      const href = await grupo.locator('.exemplo-cartao').getAttribute('href')
      if (href) vistos.add(href)
      const seta = grupo.getByRole('button', { name: 'Próximo site' })
      if (!(await seta.count())) break
      await seta.click()
    }
  }
  expect(vistos, 'G3 e Açaí da Thaís aparecem em Exemplos').toContain(`/p/${enderecoG3}`)
  expect(vistos).toContain(`/p/${enderecoAcai}`)

  const erros: string[] = []
  for (const [endereco, texto] of [[enderecoG3, 'Desenvolvemos'], [enderecoAcai, 'Chuva de sabor']] as const) {
    const pagina = await visitante.newPage()
    pagina.on('pageerror', (erro) => erros.push(erro.message))
    await pagina.goto(`/p/${endereco}`)
    const site = pagina.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    await expect(site).toContainText(texto, { timeout: 20_000 })
    await pagina.close()
  }
  expect(erros, erros.join('\n')).toEqual([])
  await visitante.close()
})