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
  await page.route('**/api/v1/me/portfolio', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'g3', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: siteEmBranco, profile: { name: '' } } }) }))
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
