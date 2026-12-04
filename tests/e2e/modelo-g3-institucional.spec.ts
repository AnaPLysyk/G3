import { expect, test } from '@playwright/test'

// Modelo pronto "G3 Institucional": um clique monta o site do protótipo aprovado no editor.

const siteEmBranco = {
  versao: 1, nome: 'Seu site', tipo: 'branco', segmento: '', paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#ffffff', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#222222', corDosTitulos: '#222222', corDeDestaque: '#555555', inicioDoDegrade: '#ffffff', fimDoDegrade: '#eeeeee',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3, raioDaBorda: 16, movimento: 'suave',
  },
}

test('em um site em branco, escolher G3 Institucional monta a página e a prévia anima a marca', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route(/\/api\/v1\/me\/portfolio(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'g3', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: siteEmBranco, profile: { name: '' } } }) }))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await page.getByRole('button', { name: /G3 Institucional/ }).click()

  await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  const site = page.locator('.site-renderer')
  await expect(site.getByText('Desenvolvemos software.')).toBeVisible()
  await expect(site.getByText('Uma empresa de tecnologia. Dois produtos em evolução.')).toBeVisible()
  await expect(site.getByText('Conheça o Prumo.')).toBeVisible()
  await expect(site.getByText('Prumo QA', { exact: true })).toBeVisible()
  await expect(site.getByText('Prumo G3', { exact: true })).toBeVisible()
  await expect(site.getByText('Design, código e qualidade.')).toBeVisible()
  await expect(site.locator('.site-marca')).toHaveAttribute('data-animada', '1')
  await expect(site.locator('canvas.site-fragmentos')).toHaveCount(3)
  await page.waitForTimeout(3500)
  await page.screenshot({ path: 'test-results/comparacao/g3-modelo-abertura.png' })
  await site.getByText('Conheça o Prumo.').scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/comparacao/g3-modelo-produtos.png' })
  await site.getByText('Prumo G3', { exact: true }).scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/comparacao/g3-modelo-produto-2.png' })
  await site.getByText('Design, código e qualidade.').scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/comparacao/g3-modelo-tecnologia.png' })
})

// Responsividade: o modelo cabe em qualquer largura, na edição e na prévia, sem rolagem horizontal.
for (const largura of [320, 375, 390, 768, 1024, 1366, 1440, 1920]) {
  test(`o modelo G3 cabe sem rolagem horizontal em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.route(/\/api\/v1\/me\/portfolio(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'g3', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: siteEmBranco, profile: { name: '' } } }) }))
    await page.goto('/')
    await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
    await page.reload()
    await page.getByRole('button', { name: /G3 Institucional/ }).click()
    await page.setViewportSize({ width: largura, height: 900 })
    await page.waitForTimeout(600)
    // Header contents must fit the actual canvas, even with the side panel open.
    const cabecalho = page.locator('.site-renderer__topo')
    const geometria = await cabecalho.evaluate((el) => {
      const marca = el.querySelector('.site-renderer__marca')!
      const nome = marca.querySelector(':scope > .site-editavel')!
      const legenda = marca.querySelector('.site-renderer__legenda')!
      const nav = el.querySelector('nav')!
      const m = marca.getBoundingClientRect(), n = nav.getBoundingClientRect(), c = el.getBoundingClientRect()
      const caixas = [nome, legenda].map(item => item.getBoundingClientRect())
      return {
        cabe: m.left >= c.left - 1 && m.right <= c.right + 1 && n.right <= c.right + 1,
        separado: m.right <= n.left + 1 || m.bottom <= n.top + 1 || n.right <= m.left + 1 || n.bottom <= m.top + 1,
        textos: caixas.every(r => r.width >= 30 && r.height > 0),
      }
    })
    expect(geometria).toEqual({ cabe: true, separado: true, textos: true })

    // Modo edição: a marca (imagem parada) não pode passar da coluna.
    const marca = page.locator('.site-componente--marca-animada img').first()
    await expect(marca).toBeVisible()
    const dentro = await page.evaluate(() => {
      const img = document.querySelector('.site-componente--marca-animada img') as HTMLElement
      const raiz = document.querySelector('.site-renderer') as HTMLElement
      return img.getBoundingClientRect().right <= raiz.getBoundingClientRect().right + 1 && raiz.scrollWidth <= raiz.clientWidth + 1
    })
    expect(dentro, 'marca e página cabem na moldura da edição').toBe(true)
    await page.screenshot({ path: `test-results/comparacao/g3-edicao-${largura}.png` })
    // Nenhuma palavra do título pode ser quebrada no meio, nem na edição nem em tela pequena.
    const titulo = page.locator('.site-renderer h1, .site-renderer .site-componente--titulo').first()
    const quebrada = await titulo.evaluate((el) => {
      const range = document.createRange(); range.selectNodeContents(el)
      const linhas = Array.from(range.getClientRects()).length
      return { linhas, texto: el.textContent ?? '', larguraDaPalavra: el.scrollWidth <= el.clientWidth + 1 }
    })
    expect(quebrada.larguraDaPalavra, 'o título cabe na própria caixa, sem estourar').toBe(true)
  })
}
