import { expect, test } from '@playwright/test'

test('transporte HTTP optativo protege a sessão do JavaScript do navegador', async ({ page, context }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Apenas ambiente local descartável')
  await page.goto('/')
  const resultado = await page.evaluate(async () => {
    const email = 'http-qa.' + Date.now() + '@teste.local'
    const post = (path: string, data: unknown, extra = {}) => fetch('/api/v1/auth/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(data)
    })
    const cadastro = await post('register', { nome: 'QA HTTP', email, password: 'senha-segura-123' })
    const resposta = await post('register/verify', { email, codigo: '123456' }, { 'x-prumo-session': 'cookie' })
    const sessao = await resposta.json()
    const headers = { 'x-prumo-session': 'cookie', 'x-prumo-session-id': sessao.sessionId }
    const conta = await fetch('/api/v1/auth/me', { headers })
    const semModo = await fetch('/api/v1/auth/me')
    const site = await fetch('/api/v1/me/portfolio', { headers })
    return {
      cadastro: cadastro.status, login: resposta.status, modo: sessao.tokenType,
      tokenNoJson: Object.hasOwn(sessao, 'accessToken'), sessaoId: sessao.sessionId,
      conta: conta.status, emailCorreto: (await conta.json()).email === email,
      semModo: semModo.status, site: site.status, cookieVisivel: document.cookie.includes('prumo_sessao')
    }
  })
  expect(resultado).toMatchObject({ cadastro:202, login:200, modo:'Cookie', tokenNoJson:false, conta:200, emailCorreto:true, semModo:401, site:200, cookieVisivel:false })
  const cookie = (await context.cookies()).find(c => c.name === 'prumo_sessao_dev' || c.name === '__Host-prumo_sessao')
  expect(cookie).toMatchObject({ httpOnly:true, sameSite:'Strict', path:'/' })
  const nova = await context.newPage()
  await nova.goto('/')
  const depois = await nova.evaluate(async (id) => {
    const headers = { 'x-prumo-session': 'cookie', 'x-prumo-session-id': id }
    const antes = await fetch('/api/v1/auth/me', { headers })
    const logout = await fetch('/api/v1/auth/logout', { method: 'POST', headers })
    const conta = await fetch('/api/v1/auth/me', { headers })
    return [antes.status, logout.status, conta.status]
  }, resultado.sessaoId)
  expect(depois).toEqual([200,204,401])
  expect((await context.cookies()).some(c => c.name === cookie?.name)).toBeFalsy()
})


test('piloto HTTP entra pela interface, abre editor e assistente e encerra outras abas', async ({page,request,context})=>{
  test.skip(Boolean(process.env.BASE_URL)||process.env.VITE_PRUMO_SESSAO_HTTP!=='true','Exige build local piloto HTTP')
  test.setTimeout(90000)
  const email='piloto-http.'+Date.now()+'@teste.local',password='senha-segura-123'
  expect((await request.post('/api/v1/auth/register',{data:{nome:'QA Piloto',email,password}})).status()).toBe(202)
  expect((await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}})).status()).toBe(200)
  await page.goto('/')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(password)
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  await expect(page.locator('.site-editor')).toBeVisible({timeout:20000})
  const estado=await page.evaluate(()=>({
    jwt:sessionStorage.getItem('portfolio_access_token'),
    ref:sessionStorage.getItem('portfolio_session_ref'),
    persistida:JSON.parse(localStorage.getItem('prumo_sessao')||'{}'),
    cookieVisivel:document.cookie.includes('prumo_sessao')
  }))
  expect(estado.jwt).toBeNull()
  expect(estado.ref).toMatch(/^http:/)
  expect(estado.persistida.token).toBeUndefined()
  expect(estado.persistida.referencia).toBe(estado.ref)
  expect(estado.cookieVisivel).toBe(false)
  const carregarAssistente=page.waitForResponse(r=>r.url().includes('/api/v1/me/assistant')&&r.request().method()==='GET'&&r.status()===200,{timeout:30000})
  await page.getByRole('button',{name:'Assistente',exact:true}).click()
  const resposta=await carregarAssistente
  expect(resposta.request().headers()['x-prumo-session']).toBe('cookie')
  expect(resposta.request().headers()['authorization']).toBeUndefined()
  const segunda=await context.newPage()
  await segunda.goto('/')
  await expect(segunda.locator('.site-editor')).toBeVisible({timeout:20000})
  await segunda.getByRole('button',{name:'Minha conta'}).click()
  await segunda.getByRole('button',{name:'Sair'}).click()
  await expect(segunda.getByRole('button',{name:'Entrar',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeVisible({timeout:5000})
  expect((await context.cookies()).some(c=>c.name==='prumo_sessao_dev'||c.name==='__Host-prumo_sessao')).toBe(false)
})
