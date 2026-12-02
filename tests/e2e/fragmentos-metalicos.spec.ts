import { expect, test, type Page } from '@playwright/test'

// Fragmentos metálicos: ligados pelo painel de Aparência, desenhados na prévia (mesmo renderizador do site
// publicado), sem atrapalhar clique nem seleção de texto.

const site = {
  versao: 1, nome: 'G3', tipo: 'institucional', segmento: 'empresa',
  paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [
    { id: 's1', titulo: 'Abertura', visivel: true, componentes: [{ id: 'c1', tipo: 'titulo', titulo: 'Desenvolvemos software.', texto: '', link: '', midia: '', itens: [], preco: '' }] },
  ] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#050a0b', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#e8f2f1', corDosTitulos: '#e8f2f1', corDeDestaque: '#005862', inicioDoDegrade: '#050a0b', fimDoDegrade: '#0a1d20',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3,
    raioDaBorda: 16, movimento: 'suave',
  },
}

async function abrirEditor(page: Page) {
  const portfolio = { endereco: 'g3-teste', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: site, profile: { name: '' } } }
  await page.route('**/api/v1/me/portfolio', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) }))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible()
}

test('dado um site sem fragmentos, quando a pessoa ativa em Aparência, então a prévia desenha o campo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  await expect(page.locator('canvas.site-fragmentos')).toHaveCount(0)

  await page.getByRole('button', { name: /Aparência/ }).click()
  await page.getByText('Fragmentos metálicos', { exact: true }).click()
  await page.getByLabel('Ativar fragmentos metálicos').check()
  const canvas = page.locator('canvas.site-fragmentos')
  await expect(canvas).toHaveCount(1)
  await expect(page.getByLabel('Reação ao cursor')).toHaveValue('repulsao')

  // O canvas é decorativo: não pode interceptar clique nem ser lido por leitor de tela.
  await expect(canvas).toHaveCSS('pointer-events', 'none')
  await expect(canvas).toHaveAttribute('aria-hidden', 'true')

  // Algo foi realmente desenhado.
  const pintou = await canvas.evaluate((el: HTMLCanvasElement) => {
    const dados = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
    for (let i = 3; i < dados.length; i += 4) if (dados[i] > 0) return true
    return false
  })
  expect(pintou).toBe(true)
})

test('dado fragmentos ativos, quando a pessoa clica no título, então o clique chega ao texto', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  await page.getByRole('button', { name: /Aparência/ }).click()
  await page.getByText('Fragmentos metálicos', { exact: true }).click()
  await page.getByLabel('Ativar fragmentos metálicos').check()
  const titulo = page.getByText('Desenvolvemos software.').first()
  await titulo.click()
  await expect(titulo).toBeVisible()
})
