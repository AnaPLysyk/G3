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
  if(endereco===origem)website.aparencia={...website.aparencia,estruturaDoSite:'institucional-em-colunas',tipoDeFundo:'imagem',imagemDeFundo:'/favicon.ico',corDeFundo:'#242425'}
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
 await page.getByRole('button',{name:'Aparência',exact:true}).click()
 await page.getByRole('button',{name:'Site inteiro',exact:true}).click()
 await page.getByRole('button',{name:/Biblioteca de estilos e temas/}).click()
 const estilos=page.getByRole('region',{name:'Biblioteca de estilos e temas'})
 await estilos.getByText('Filtros e meus projetos',{exact:true}).click()
 await estilos.getByRole('button',{name:'Buscar nos meus sites salvos'}).click()
 await expect(estilos.getByText(/2 projetos carregados/)).toBeVisible()
 await estilos.getByText('Reutilizar aparência completa de um projeto próprio',{exact:true}).click()
 await estilos.getByRole('combobox',{name:'Projeto para aparência completa'}).selectOption(origem)
 await estilos.getByRole('button',{name:'Aplicar aparência completa',exact:true}).click()
 await expect(estilos.getByText('Aparência completa aplicada. Conteúdo preservado.',{exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click()
 const urlDestino='/api/v1/me/portfolio?endereco='+encodeURIComponent(destino)
 await expect.poll(async()=>{
  const atual=await (await request.get(urlDestino,{headers})).json()
  return atual.conteudo.website.aparencia
 }).toEqual(antes.conteudo.website.aparencia)
 const atual=await (await request.get(urlDestino,{headers})).json()
 expect(atual.conteudo.website.nome).toBe('Destino QA')
 expect(atual.conteudo.website.paginas[0].secoes[0].componentes.map(c=>c.titulo)).toContain('Título exclusivo da origem')
 const depois=await (await request.get(urlOrigem,{headers})).json()
 expect(depois.revisao).toBe(antes.revisao)
 expect(depois.conteudo.website).toEqual(antes.conteudo.website)
})


// O modelo serve apenas como fonte de um projeto próprio. O destino nasce vazio;
// as seções e a aparência são inseridas pela interface, sem gravar o documento de destino por API.
for(const modelo of ['portfolio','cardapio','institucional'] as const){
 test('remontagem de seções pela biblioteca: '+modelo,async({page,request})=>{
  test.skip(!!process.env.BASE_URL,'Somente servidor local descartável')
  test.setTimeout(180000)
  const headers=await criarConta(request,'remontagem-'+modelo)
  const origem=(await (await request.get('/api/v1/me/portfolios',{headers})).json())[0].endereco
  const destino=(await (await request.post('/api/v1/me/portfolios',{headers})).json()).endereco
  const url=(endereco:string)=>'/api/v1/me/portfolio?endereco='+encodeURIComponent(endereco)
  const original=await (await request.get(url(origem),{headers})).json()
  const website=modelo==='portfolio'?(await import('../../frontend/telas/editor/modelo-portfolio-profissional')).criarSitePortfolioProfissional():modelo==='cardapio'?(await import('../../frontend/telas/editor/modelo-acai-da-thais')).criarSiteAcaiDaThais():(await import('../../frontend/telas/editor/modelo-g3-institucional')).criarSiteG3Institucional()
  // Nome identificável, exclusivo desta conta descartável.
  website.nome='Fonte de composição '+modelo
  const gravado=await request.put(url(origem),{headers,data:{revisaoEsperada:original.revisao,conteudo:{...original.conteudo,website},publicado:false}})
  expect(gravado.status(),await gravado.text()).toBe(200)
  const fonte=await gravado.json()
  const base=fonte.conteudo.website
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await page.evaluate(({token,destino})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('prumo_site_atual',destino)},{token:headers.Authorization.slice(7),destino})
  await page.reload()
  const canvas=page.locator('.site-editor__moldura .site-renderer')
  await expect(canvas.locator('[data-cid]')).toHaveCount(0)
  const seções=base.paginas[0].secoes
  await page.getByRole('button',{name:/Biblioteca ampliada de modelos/}).click()
  const biblioteca=page.getByRole('region',{name:'Biblioteca ampliada de modelos'})
  await biblioteca.getByText('Filtros e meus projetos',{exact:true}).click()
  await biblioteca.getByRole('button',{name:'Buscar nos meus sites salvos'}).click()
  await expect(biblioteca.getByText(/2 projetos carregados/)).toBeVisible()
  await biblioteca.getByLabel('Origem dos modelos').selectOption(base.nome)
  await biblioteca.getByLabel('Categoria dos modelos').selectOption('Seções · '+base.nome)
  for(const s of seções)await biblioteca.getByRole('button',{name:'Adicionar à seleção: '+s.titulo,exact:true}).click()
  await biblioteca.getByRole('button',{name:'Inserir selecionados ('+seções.length+')',exact:true}).click()
  await expect(canvas.locator('main.site-renderer__pagina > section.site-renderer__secao[data-sid]')).toHaveCount(seções.length)
  await page.getByRole('button',{name:'Aparência',exact:true}).click()
  await page.getByRole('button',{name:'Site inteiro',exact:true}).click()
  await page.getByRole('button',{name:/Biblioteca de estilos e temas/}).click()
  const estilos=page.getByRole('region',{name:'Biblioteca de estilos e temas'})
  await estilos.getByText('Filtros e meus projetos',{exact:true}).click()
  await estilos.getByRole('button',{name:'Buscar nos meus sites salvos'}).click()
  await expect(estilos.getByText(/2 projetos carregados/)).toBeVisible()
  await estilos.getByText('Reutilizar aparência completa de um projeto próprio',{exact:true}).click()
  await estilos.getByLabel('Projeto para aparência completa').selectOption(origem)
  await estilos.getByRole('button',{name:'Aplicar aparência completa',exact:true}).click()
  await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click()
  await expect(page.getByRole('status').filter({hasText:'Rascunho salvo'})).toBeVisible({timeout:20000})
  const atual=(await (await request.get(url(destino),{headers})).json()).conteudo.website
  const {estiloDaSecaoComAcabamento,destacaUltimaLinha,estruturaDoSite}=await import('../../frontend/compartilhado/modelo-site')
  const {marcaComPadraoDaG3}=await import('../../frontend/compartilhado/marca-fragmentavel')
  expect(atual.aparencia).toEqual({...base.aparencia,estruturaDoSite:estruturaDoSite(base.aparencia,base.paginas[0].secoes)})
  const cópias=atual.paginas[0].secoes
  expect(cópias.map(s=>s.titulo)).toEqual(seções.map(s=>s.titulo))
  const remapear=new Map(seções.map((s,i)=>['#'+s.id,'#'+cópias[i].id]))
  const comparar=(a,b,sid)=>{
   expect(a.id).not.toBe(b.id)
   const {id:_,filhos:af,estilo:ae,marca:am,link:al,...ac}=a
   const {id:__,filhos:bf,estilo:be,marca:bm,link:bl,...bc}=b
   expect(bc).toEqual(ac)
   const estilo=a.tipo==='titulo'?{...ae,destacarUltimaLinha:destacaUltimaLinha(a)}:ae
   expect(be).toEqual(estilo)
   expect(bm).toEqual(a.tipo==='marca-animada'?marcaComPadraoDaG3(am,sid):am)
   expect(bl).toBe(remapear.get(al)??al)
   expect(bf?.length??0).toBe(af?.length??0)
   for(const [i,f] of (af??[]).entries())comparar(f,bf[i],sid)
  }
  for(const [i,s] of seções.entries()){
   const copia=cópias[i]
   expect(copia.id).not.toBe(s.id)
   expect(copia.estilo).toEqual(estiloDaSecaoComAcabamento(s))
   expect(copia.componentes.length).toBe(s.componentes.length)
   if(s.chamadaDeRolagem)expect(copia.chamadaDeRolagem).toEqual({...s.chamadaDeRolagem,link:remapear.get(s.chamadaDeRolagem.link)??s.chamadaDeRolagem.link})
   for(const [j,c] of s.componentes.entries())comparar(c,copia.componentes[j],s.id)
  }
  await page.getByRole('button',{name:'Publicar',exact:true}).click()
  await expect(page.getByRole('status').filter({hasText:'salvas e publicadas'})).toBeVisible({timeout:20000})
  const publicado=await request.get('/api/v1/portfolios/'+encodeURIComponent(destino))
  expect(publicado.status()).toBe(200)
  expect((await publicado.json()).conteudo.website.paginas[0].secoes).toEqual(cópias)
  const depois=await (await request.get(url(origem),{headers})).json()
  expect(depois.revisao).toBe(fonte.revisao)
  expect(depois.conteudo.website).toEqual(base)
 })
}
