import {expect,test,type APIRequestContext} from '@playwright/test'
import {criarSite,criarComponente} from '../../frontend/compartilhado/modelo-site'

test.use({viewport:{width:1440,height:900}})
test.setTimeout(90_000)
async function criarConta(request:APIRequestContext,sufixo:string){
 const email='biblioteca-'+sufixo+'-'+Date.now()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'QA Biblioteca',email,password:'senha-segura-123'}})).status()).toBe(202)
 const r=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}})
 expect(r.ok()).toBeTruthy()
 return {Authorization:'Bearer '+(await r.json()).accessToken}
}
test('reutilização entre sites da própria conta preserva origem e rejeita conta externa',async({page,request})=>{
 const headers=await criarConta(request,'dona')
 const lista=await (await request.get('/api/v1/me/portfolios',{headers})).json()
 const origem=lista[0].endereco
 const novo=await request.post('/api/v1/me/portfolios',{headers})
 expect(novo.ok()).toBeTruthy()
 const destino=(await novo.json()).endereco
 async function preparar(endereco:string,nome:string,titulo:string){
  const dados=await (await request.get('/api/v1/me/portfolio?endereco='+encodeURIComponent(endereco),{headers})).json()
  const website=criarSite('branco','',nome)
  website.paginas[0].secoes=[{id:'s1',titulo:'Seção de teste',visivel:true,componentes:[{...criarComponente('titulo'),id:'original-'+endereco,titulo,exemplo:false}]}]
  const r=await request.put('/api/v1/me/portfolio?endereco='+encodeURIComponent(endereco),{headers,data:{revisaoEsperada:dados.revisao,conteudo:{...dados.conteudo,website},publicado:false}})
  expect(r.status(),await r.text()).toBe(200)
 }
 await preparar(origem,'Fonte QA','Título exclusivo da origem')
 await preparar(destino,'Destino QA','Conteúdo do destino')
 const urlOrigem='/api/v1/me/portfolio?endereco='+encodeURIComponent(origem)
 const antes=await (await request.get(urlOrigem,{headers})).json()
 const outraConta=await criarConta(request,'externa')
 const bloqueado=await request.get(urlOrigem,{headers:outraConta})
 expect([401,403,404]).toContain(bloqueado.status())
 await page.goto('/')
 await page.evaluate(({token,destino})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('prumo_site_atual',destino)},{token:headers.Authorization.slice(7),destino})
 await page.reload()
 const canvas=page.locator('.site-editor__moldura')
 await expect(canvas.getByText('Conteúdo do destino',{exact:true})).toBeVisible()
 await page.getByRole('button',{name:/Biblioteca ampliada de modelos/}).click()
 const biblioteca=page.getByRole('region',{name:'Biblioteca ampliada de modelos'})
 await biblioteca.getByText('Filtros e meus projetos',{exact:true}).click()
 await biblioteca.getByRole('button',{name:'Buscar nos meus sites salvos'}).click()
 await expect(biblioteca.getByText(/2 projetos carregados/)).toBeVisible()
 await biblioteca.getByRole('searchbox',{name:'Filtrar biblioteca ampliada'}).fill('Título exclusivo da origem')
 await biblioteca.getByRole('button',{name:'Adicionar à seleção: Título exclusivo da origem',exact:true}).click()
 await biblioteca.getByLabel('Destino dos modelos').selectOption('s1')
 await biblioteca.getByRole('button',{name:'Inserir selecionados (1)',exact:true}).click()
 await expect(canvas.getByText('Título exclusivo da origem',{exact:true})).toBeVisible()
 await expect(canvas.locator('[data-cid="original-'+origem+'"]')).toHaveCount(0)
 await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click()
 await expect.poll(async()=>{
  const atual=await (await request.get('/api/v1/me/portfolio?endereco='+encodeURIComponent(destino),{headers})).json()
  return atual.conteudo.website.paginas[0].secoes[0].componentes.map(c=>c.titulo)
 }).toContain('Título exclusivo da origem')
 const depois=await (await request.get(urlOrigem,{headers})).json()
 expect(depois.revisao).toBe(antes.revisao)
 expect(depois.conteudo.website).toEqual(antes.conteudo.website)
})
