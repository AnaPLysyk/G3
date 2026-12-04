import { expect, test, type Browser, type Page } from '@playwright/test'

// A administradora marca e desmarca outra conta como administradora pela tela de Usuários do Comercial.
// Quem é administradora vê o Comercial e NÃO vê assinatura; quem não é, vê a assinatura. O Histórico mostra quem fez.
// Evidências em test-results/administradores/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(150_000)

const EMAIL_ADMIN = 'admin-e2e@teste.local'
const SENHA_ADMIN = 'senha-e2e-da-admin'
const SENHA = 'senha-segura-123'
const pasta = 'test-results/administradores'

async function api(page: Page, metodo: string, caminho: string, corpo?: unknown) {
  if (!page.url().startsWith('http')) await page.goto('/')
  return page.evaluate(async ({ metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, { metodo, caminho, corpo })
}

async function criarConta(page: Page, nome: string, email: string) {
  await api(page, 'POST', '/auth/register', { nome, email, password: SENHA })
  const verificada = await api(page, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  expect(verificada.status).toBe(200)
}

// Entra pela tela de login. Contexto novo por pessoa: a sessão de 2 horas é guardada no navegador.
async function entrarPelaTela(browser: Browser, email: string, senha: string) {
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto('/')
  await pagina.getByLabel('E-mail').fill(email)
  await pagina.getByLabel('Senha').fill(senha)
  await pagina.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(pagina.getByRole('button', { name: 'Minha conta' })).toBeVisible({ timeout: 30_000 })
  return { contexto, pagina }
}

async function abrirMinhaConta(pagina: Page) {
  await pagina.getByRole('button', { name: 'Minha conta' }).click()
  const painel = pagina.getByRole('region', { name: 'Minha conta' })
  await expect(painel).toBeVisible()
  return painel
}

test('marcar e desmarcar administrador: o Comercial aparece e some, a assinatura some e volta, e o histórico diz quem fez', async ({ browser, page }) => {
  const sufixo = Date.now()
  const email = `gestor.${sufixo}@teste.local`
  await criarConta(page, 'Gestor da Silva', email)

  // 1) Conta comum: vê a assinatura e NÃO vê o botão Comercial.
  let gestor = await entrarPelaTela(browser, email, SENHA)
  await expect(gestor.pagina.locator('.barra-conta').getByRole('button', { name: 'Comercial', exact: true })).toHaveCount(0)
  let painel = await abrirMinhaConta(gestor.pagina)
  await expect(painel.getByText('Minha assinatura', { exact: true })).toBeVisible()
  await gestor.contexto.close()

  // 2) A administradora principal abre Usuários, encontra a conta e marca como administrador(a).
  const principal = await entrarPelaTela(browser, EMAIL_ADMIN, SENHA_ADMIN)
  await principal.pagina.locator('.barra-conta').getByRole('button', { name: 'Comercial', exact: true }).click()
  const central = principal.pagina.getByRole('region', { name: 'Comercial' })
  await central.getByRole('tab', { name: 'Usuários' }).click()
  await expect(central.getByRole('region', { name: 'Administradores' })).toContainText(EMAIL_ADMIN)
  await expect(central.getByRole('region', { name: 'Administradores' })).not.toContainText(email)
  await central.getByLabel('Buscar por nome ou e-mail').fill(`gestor.${sufixo}`)
  const linha = central.locator('details.comercial__cliente').filter({ hasText: email })
  await expect(linha).toHaveCount(1)
  await linha.locator('summary').click()
  const botao = linha.getByRole('button', { name: 'Tornar administrador(a)' })
  await expect(botao).toBeEnabled()
  await principal.pagina.screenshot({ path: `${pasta}/tornar-administrador.png` })
  principal.pagina.once('dialog', dialogo => { void dialogo.dismiss() })
  await botao.click()
  await expect(botao).toBeEnabled()
  await expect(central.getByRole('region', { name: 'Administradores' })).not.toContainText(email)
  principal.pagina.once('dialog', dialogo => { void dialogo.accept('Vai conferir os pagamentos Pix.') })
  await botao.click()
  // A lista é atualizada imediatamente: a confirmação é a presença em Administradores e ausência nos clientes.
  await expect(central.getByRole('region', { name: 'Administradores' })).toContainText(email, { timeout: 15_000 })
  await expect(central.locator('details.comercial__cliente').filter({ hasText: email })).toHaveCount(0)
  await principal.pagina.screenshot({ path: `${pasta}/administradores-lista.png` })

  // 3) Como administrador(a): vê o Comercial e NÃO vê assinatura nem solicitações.
  gestor = await entrarPelaTela(browser, email, SENHA)
  await expect(gestor.pagina.locator('.barra-conta').getByRole('button', { name: 'Comercial', exact: true })).toBeVisible()
  painel = await abrirMinhaConta(gestor.pagina)
  await expect(painel.getByText('Minha assinatura', { exact: true })).toHaveCount(0)
  await gestor.pagina.screenshot({ path: `${pasta}/conta-do-administrador.png` })

  // 4) Ele mesmo configura algo no Comercial; o histórico mostra o nome dele, e não o da principal.
  const token = await gestor.pagina.evaluate(() => sessionStorage.getItem('portfolio_access_token'))
  const alteracao = await gestor.pagina.evaluate(async (t) => (await fetch('/api/v1/admin/comercial/planos/essencial', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ descricao: 'Plano ajustado pelo novo administrador.' }) })).status, token)
  expect(alteracao).toBe(200)
  await gestor.pagina.locator('.barra-conta').getByRole('button', { name: 'Comercial', exact: true }).click()
  const centralDoGestor = gestor.pagina.getByRole('region', { name: 'Comercial' })
  await centralDoGestor.getByRole('tab', { name: 'Histórico' }).click()
  const historico = centralDoGestor.getByRole('list', { name: 'Histórico administrativo' })
  await expect(historico.locator('li').filter({ hasText: 'Plano configurado' }).first()).toContainText('Gestor da Silva')
  await expect(historico.locator('li').filter({ hasText: 'Virou administrador(a)' }).first()).toContainText('por')
  await gestor.pagina.screenshot({ path: `${pasta}/historico-quem-fez.png` })

  // 5) A principal desmarca. O acesso do gestor cai na hora e a assinatura volta.
  principal.pagina.once('dialog', (dialogo) => { void dialogo.accept('Saiu da equipe de pagamentos.') })
  await principal.pagina.getByRole('button', { name: `Remover administração de Gestor da Silva` }).click()
  await expect(central.getByText(/deixou de ser administrador/)).toBeVisible({ timeout: 15_000 })
  await expect(central.getByRole('region', { name: 'Administradores' })).not.toContainText(email)
  const semAcesso = await gestor.pagina.evaluate(async (t) => (await fetch('/api/v1/admin/usuarios', { headers: { Authorization: `Bearer ${t}` } })).status, token)
  expect([401, 403]).toContain(semAcesso)
  await gestor.contexto.close()

  gestor = await entrarPelaTela(browser, email, SENHA)
  await expect(gestor.pagina.locator('.barra-conta').getByRole('button', { name: 'Comercial', exact: true })).toHaveCount(0)
  painel = await abrirMinhaConta(gestor.pagina)
  await expect(painel.getByText('Minha assinatura', { exact: true })).toBeVisible()
  await gestor.contexto.close()

  // 6) A principal vê a remoção no histórico, com o nome dela.
  await central.getByRole('tab', { name: 'Histórico' }).click()
  const historicoPrincipal = central.getByRole('list', { name: 'Histórico administrativo' })
  await expect(historicoPrincipal.locator('li').filter({ hasText: 'Deixou de ser administrador(a)' }).first()).toContainText('Saiu da equipe de pagamentos.')
  await principal.pagina.screenshot({ path: `${pasta}/historico-remocao.png` })
  await principal.contexto.close()
})
