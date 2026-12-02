import { expect, test, type Page } from '@playwright/test'

// Botão "Configurações" da barra da conta: editar o nome e excluir a conta (com o e-mail digitado como confirmação).

const site = {
  versao: 1, nome: 'Meu site', tipo: 'branco', segmento: '', paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#ffffff', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#222222', corDosTitulos: '#222222', corDeDestaque: '#555555', inicioDoDegrade: '#ffffff', fimDoDegrade: '#eeeeee',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3, raioDaBorda: 16, movimento: 'suave',
  },
}

async function abrirEditorComConta(page: Page, papel = 'usuaria') {
  const chamadas: string[] = []
  let conta = { id: 'u1', nome: 'Pessoa Teste', email: 'pessoa@teste.local', papel, status: 'ativo' }
  await page.route('**/api/v1/me/portfolio', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'pessoa', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: site, profile: { name: '' } } }) }))
  await page.route('**/api/v1/auth/sessions', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.route('**/api/v1/auth/me', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(conta) }))
  await page.route('**/api/v1/auth/account', async (rota) => {
    const pedido = rota.request()
    chamadas.push(`${pedido.method()} ${pedido.postData()}`)
    if (pedido.method() === 'PATCH') {
      conta = { ...conta, nome: JSON.parse(pedido.postData() ?? '{}').nome.trim() }
      return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(conta) })
    }
    return rota.fulfill({ status: 204 })
  })
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible()
  return chamadas
}

test('a pessoa abre Configurações, vê os dados da conta e salva um novo nome', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const chamadas = await abrirEditorComConta(page)
  await page.getByRole('button', { name: 'Configurações' }).click()
  const painel = page.getByRole('region', { name: 'Configurações da conta' })
  await expect(painel.getByLabel('Nome')).toHaveValue('Pessoa Teste')
  await expect(painel.getByLabel('E-mail', { exact: true })).toHaveValue('pessoa@teste.local')
  await expect(painel.getByLabel('E-mail', { exact: true })).toHaveJSProperty('readOnly', true)

  await expect(painel.getByRole('button', { name: 'Salvar nome' })).toBeDisabled()
  await painel.getByLabel('Nome').fill('Nome Novo')
  await painel.getByRole('button', { name: 'Salvar nome' }).click()
  await expect(painel.getByText('Nome atualizado.')).toBeVisible()
  expect(chamadas).toContain('PATCH {"nome":"Nome Novo"}')
})

test('excluir a conta só habilita depois de digitar o e-mail e leva de volta ao login', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const chamadas = await abrirEditorComConta(page)
  await page.getByRole('button', { name: 'Configurações' }).click()
  const painel = page.getByRole('region', { name: 'Configurações da conta' })
  const excluir = painel.getByRole('button', { name: 'Excluir minha conta definitivamente' })
  await expect(excluir).toBeDisabled()
  await painel.getByLabel(/digite o e-mail da conta/).fill('errado@teste.local')
  await expect(excluir).toBeDisabled()
  await painel.getByLabel(/digite o e-mail da conta/).fill('PESSOA@teste.local')
  await expect(excluir).toBeEnabled()
  await excluir.click()
  await expect.poll(() => chamadas.some((c) => c.startsWith('DELETE') && c.includes('PESSOA@teste.local'))).toBe(true)
  await expect(page.locator('.site-editor')).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
})

test('a conta da administradora não mostra a opção de excluir', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditorComConta(page, 'administradora')
  await page.getByRole('button', { name: 'Configurações' }).click()
  const painel = page.getByRole('region', { name: 'Configurações da conta' })
  await expect(painel.getByLabel('Nome')).toBeVisible()
  await expect(painel.getByRole('button', { name: /Excluir minha conta/ })).toHaveCount(0)
})
