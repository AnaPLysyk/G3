import { expect, test, type Page } from '@playwright/test'

// Barra de baixo do editor: situação do site em bolinha (não em texto), Compartilhar e Minha conta como
// ícones, sem "Visitar" (já existe em Meus sites) e com a caixa "Publicar em exemplos de sites".
// Evidências em test-results/barra-da-conta/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)
const pasta = 'test-results/barra-da-conta'

async function api(page: Page, token: string | null, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ token, metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const texto = await resposta.text()
    let json: unknown = null
    try { json = JSON.parse(texto) } catch { /* 204 */ }
    return { status: resposta.status, json: json as Record<string, any> | null }
  }, { token, metodo, caminho, corpo })
}

async function abrirEditor(page: Page) {
  await page.goto('/')
  const email = `barra.${Date.now()}@teste.local`
  await api(page, null, 'POST', '/auth/register', { nome: 'Dona da Barra', email, password: 'senha-segura-123' })
  const verificada = await api(page, null, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  await page.evaluate((token) => sessionStorage.setItem('portfolio_access_token', token), verificada.json!.accessToken as string)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

test('a barra mostra a situação em bolinha, ícones no lugar de texto e o rótulo novo da caixa', async ({ page }) => {
  await abrirEditor(page)
  const barra = page.getByRole('navigation', { name: 'Seu portfólio' })

  // Rascunho: bolinha amarela. O texto existe só para leitor de tela, não aparece escrito.
  const ponto = barra.locator('.barra-ponto')
  await expect(ponto).toHaveClass(/barra-ponto--amarelo/)
  await expect(ponto).toHaveAttribute('title', 'Rascunho')
  // O texto da situação existe só para leitor de tela (1px, recortado); o que se vê na barra não o escreve.
  expect(await ponto.locator('.so-leitor').evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1)
  const textoVisivel = await barra.evaluate((el) => { const copia = el.cloneNode(true) as HTMLElement; copia.querySelectorAll('.so-leitor').forEach((no) => no.remove()); return copia.innerText })
  expect(textoVisivel, 'a barra não escreve a situação do site').not.toMatch(/Rascunho|Publicado/)

  // Sem "Visitar" na barra; Compartilhar e Minha conta são só ícones (mas têm nome para leitor de tela).
  await expect(barra.getByRole('link', { name: 'Visitar' })).toHaveCount(0)
  for (const nome of ['Compartilhar', 'Minha conta']) {
    const botao = barra.getByRole('button', { name: nome })
    await expect(botao).toBeVisible()
    await expect(botao.locator('svg')).toHaveCount(1)
    expect((await botao.innerText()).trim(), `${nome} é só ícone`).toBe('')
  }
  await expect(barra.getByLabel('Publicar em exemplos de sites')).toBeChecked()
  await expect(barra.getByRole('button', { name: /Meus sites/ })).toBeVisible()
  await page.screenshot({ path: `${pasta}/barra-rascunho.png` })

  // Publicado: bolinha verde. A lista Meus sites tem a bolinha e o "Visitar" que saiu da barra.
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  await expect(ponto).toHaveClass(/barra-ponto--verde/)
  await barra.getByRole('button', { name: /Meus sites/ }).click()
  const lista = page.getByRole('region', { name: 'Meus sites' })
  await expect(lista.locator('.barra-ponto--verde')).toHaveCount(1)
  await expect(lista.getByRole('link', { name: 'Visitar' })).toHaveCount(1)
  await page.screenshot({ path: `${pasta}/meus-sites-publicado.png` })

  // Minha conta (ícone) abre o painel da conta.
  await barra.getByRole('button', { name: 'Minha conta' }).click()
  await expect(page.getByRole('region', { name: 'Minha conta' })).toBeVisible()
})

test('no celular a barra continua cabendo na tela, sem rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirEditor(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.screenshot({ path: `${pasta}/barra-celular.png` })
})
