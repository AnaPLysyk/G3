import {expect,test,type APIRequestContext} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {criarSite,criarComponente} from '../../frontend/compartilhado/modelo-site'
import {configDoWhatsappPadrao} from '../../frontend/compartilhado/pedido'
async function conta(request:APIRequestContext){
 const email='desempenho-'+randomUUID()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'QA Desempenho',email,password:'senha-segura-123'}})).status()).toBe(202)
 const resposta=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}})
 expect(resposta.ok()).toBeTruthy()
 const headers={Authorization:'Bearer '+(await resposta.json()).accessToken}
 const lista=await (await request.get('/api/v1/me/portfolios',{headers})).json()
 return {headers,endereco:lista[0].endereco as string}
}
test('desempenho registra eventos reais, deduplica e isola os proprietarios',async({page,request})=>{
 const dono=await conta(request),outro=await conta(request)
 const url='/api/v1/me/portfolio?endereco='+encodeURIComponent(dono.endereco)
 const atual=await (await request.get(url,{headers:dono.headers})).json()
 const website=criarSite('branco','','Site de indicadores')
 const cardapio={...criarComponente('cardapio'),id:'cardapio-teste',exemplo:false,cardapio:{categorias:[{id:'cat',nome:'Categoria'}],produtos:[{id:'produto1',categoriaId:'cat',nome:'Produto QA',descricao:'',tamanho:'',precoCentavos:2000,imagem:'',disponivel:true,visivel:true,quantidadeMaxima:99}],complementos:[]}}
 const whatsapp={...criarComponente('whatsapp'),id:'wa-teste',exemplo:false,whatsapp:{...configDoWhatsappPadrao('5551999999999'),ativo:true,incluirPedido:true}}
 const botao={...criarComponente('botao'),id:'botao-teste',titulo:'Clique QA',link:'https://example.com',exemplo:false}
 website.paginas[0].secoes=[{id:'s1',titulo:'Teste',visivel:true,componentes:[botao,cardapio,whatsapp]}]
 const eventoUrl='/api/v1/portfolios/'+dono.endereco+'/eventos'
 const acesso={id:randomUUID(),visita:randomUUID(),tipo:'acesso',pagina:website.paginas[0].id,origem:'Direto / desconhecido'}
 expect((await request.post(eventoUrl,{data:acesso})).status()).toBe(404)
 const salvo=await request.put(url,{headers:dono.headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website},publicado:true}})
 expect(salvo.status(),await salvo.text()).toBe(200)
 expect((await request.post(eventoUrl,{data:acesso})).status()).toBe(204)
 expect((await request.post(eventoUrl,{data:acesso})).status()).toBe(204)
 expect((await request.post(eventoUrl,{data:{...acesso,id:randomUUID(),tipo:'interacao',componente:'botao-teste'}})).status()).toBe(204)
 expect((await request.post(eventoUrl,{data:{...acesso,id:randomUUID(),tipo:'pedido',itens:[{produtoId:'produto1',quantidade:2}]}})).status()).toBe(204)
 expect((await request.post(eventoUrl,{data:{...acesso,id:randomUUID(),tipo:'pedido',itens:[{produtoId:'inexistente',quantidade:1}]}})).status()).toBe(400)
 const consulta='/api/v1/me/desempenho?endereco='+dono.endereco
 const resultado=await request.get(consulta,{headers:dono.headers})
 expect(resultado.status(),await resultado.text()).toBe(200)
 const dados=await resultado.json()
 expect(dados).toMatchObject({acessos:1,visitantes:1,interacoes:1,pedidos:1,temPedidos:true})
 expect(dados.registros[0].detalhe.subtotalCentavos).toBe(4000)
 expect((await request.get(consulta,{headers:outro.headers})).status()).toBe(404)
 expect((await request.get('/api/v1/admin/desempenho',{headers:outro.headers})).status()).toBe(403)
 await page.goto('/p/'+dono.endereco)
 await expect.poll(async()=>{const r=await request.get(consulta,{headers:dono.headers});return (await r.json()).acessos},{timeout:15000}).toBe(2)
 const publico=page.frameLocator('iframe.prototype-frame').locator('.site-renderer')
 await publico.getByRole('button',{name:'Adicionar Produto QA'}).click()
 await expect.poll(async()=>{const r=await request.get(consulta,{headers:dono.headers});return (await r.json()).interacoes}).toBe(2)
 await page.context().route('https://wa.me/**',route=>route.fulfill({status:200,body:'WhatsApp simulado'}))
 await publico.getByRole('link',{name:'Abrir WhatsApp'}).first().click()
 await expect.poll(async()=>{const r=await request.get(consulta,{headers:dono.headers});return (await r.json()).pedidos}).toBe(2)
 await page.goto('/')
 await page.evaluate(({token,endereco})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('prumo_site_atual',endereco)},{token:dono.headers.Authorization.slice(7),endereco:dono.endereco})
 await page.reload()
 await expect(page.locator('.site-editor')).toBeVisible({timeout:20000})
 await page.getByRole('button',{name:/^Meus sites/}).click()
 await page.getByRole('button',{name:'Desempenho',exact:true}).click()
 const painel=page.getByRole('region',{name:'Desempenho do site'})
 await expect(painel.getByRole('heading',{name:'Site de indicadores'})).toBeVisible()
 await painel.getByRole('button',{name:'Pedidos encaminhados',exact:true}).click()
 await expect(painel.getByText('2 × Produto QA',{exact:true})).toBeVisible()
 await painel.getByRole('row').filter({hasText:/2 . Produto QA/}).getByRole('button',{name:'Detalhes',exact:true}).click()
 await expect(painel.getByRole('dialog')).toContainText('R$')
 await expect(painel.getByRole('dialog')).toContainText('WhatsApp')
 await painel.getByRole('button',{name:'Fechar registro'}).click()
 const csvUrl='/api/v1/me/desempenho/exportar?endereco='+dono.endereco
 const csv=await request.get(csvUrl,{headers:dono.headers})
 expect(csv.status()).toBe(200)
 expect(csv.headers()['content-type']).toContain('text/csv')
 expect(await csv.text()).toContain('Telefone do remetente')
 expect(await csv.text()).toContain('Produto QA')
 expect((await request.get(csvUrl,{headers:outro.headers})).status()).toBe(404)
 expect((await request.get(csvUrl)).status()).toBe(401)
 expect((await request.get(consulta+'&horaInicio=12:00&horaFim=12:00',{headers:dono.headers})).status()).toBe(400)
 await expect(painel.getByRole('columnheader',{name:'Telefone do remetente'})).toBeVisible()
 const download=page.waitForEvent('download')
 await painel.getByRole('button',{name:'Exportar CSV'}).click()
 expect((await download).suggestedFilename()).toMatch(/\.csv$/)
 await painel.getByRole('combobox',{name:'Turno',exact:true}).selectOption('personalizado')
 await painel.getByLabel('Hora inicial').fill('00:00')
 await painel.getByLabel('Hora final').fill('23:59')
 await expect(painel.getByRole('button',{name:'Exportar CSV'})).toBeVisible()
 await page.setViewportSize({width:390,height:844})
 expect(await painel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
})

test('administracao consulta a plataforma sem detalhes de pedidos de terceiros',async({page,request})=>{
 const dono=await conta(request)
 const url='/api/v1/me/portfolio?endereco='+encodeURIComponent(dono.endereco)
 const atual=await (await request.get(url,{headers:dono.headers})).json()
 const website=criarSite('branco','','Site QA Admin')
 website.paginas[0].secoes=[{id:'s1',titulo:'Teste',visivel:true,componentes:[{...criarComponente('titulo'),titulo:'Site QA',exemplo:false}]}]
 const salvo=await request.put(url,{headers:dono.headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website},publicado:true}})
 expect(salvo.status(),await salvo.text()).toBe(200)
 await request.put('/api/v1/me/exemplo?endereco='+dono.endereco,{headers:dono.headers,data:{mostrar:false}})
 const evento={id:randomUUID(),visita:randomUUID(),tipo:'acesso',pagina:website.paginas[0].id,origem:'Direto / desconhecido'}
 expect((await request.post('/api/v1/portfolios/'+dono.endereco+'/eventos',{data:evento})).status()).toBe(204)
 expect((await request.get('/api/v1/admin/desempenho',{headers:dono.headers})).status()).toBe(403)
 await page.goto('/')
 await page.getByLabel('E-mail').fill('admin-e2e@teste.local')
 await page.getByLabel('Senha').fill('senha-e2e-da-admin')
 await page.getByRole('button',{name:'Entrar',exact:true}).click()
 await page.locator('.barra-conta').getByRole('button',{name:'Comercial',exact:true}).click()
 await page.getByRole('tab',{name:'Desempenho',exact:true}).click()
 const painel=page.getByRole('region',{name:'Desempenho do site'})
 await expect(painel.getByRole('heading',{name:'Desempenho da plataforma'})).toBeVisible()
 await painel.getByRole('combobox',{name:'Trocar site'}).selectOption(dono.endereco)
 await expect(painel.getByRole('heading',{name:'Site QA Admin'})).toBeVisible()
 await expect(painel.locator('.des-hero>div>strong')).toHaveText('1')
 await expect(painel.getByRole('button',{name:'Pedidos encaminhados',exact:true})).toHaveCount(0)
 await painel.getByRole('button',{name:'7 dias',exact:true}).click()
 await expect(painel.getByRole('combobox',{name:'Trocar site'})).toHaveValue(dono.endereco)
 await expect(painel.locator('.des-hero>div>strong')).toHaveText('1')
 const resposta=await page.evaluate(async endereco=>{
   const token=sessionStorage.getItem('portfolio_access_token')
   const r=await fetch('/api/v1/admin/desempenho?endereco='+encodeURIComponent(endereco),{headers:{Authorization:'Bearer '+token}})
   return {status:r.status,corpo:await r.json()}
 },dono.endereco)
 expect(resposta.status).toBe(200)
 expect(resposta.corpo).toMatchObject({acessos:1,registros:[]})
 await page.screenshot({path:'test-results/evidencias/desempenho-administrador.png'})
})

test('site de servicos registra contato WhatsApp e permite exportar referencia sem simular telefone',async({page,request})=>{
 const dono=await conta(request),outro=await conta(request)
 const url='/api/v1/me/portfolio?endereco='+encodeURIComponent(dono.endereco)
 const atual=await (await request.get(url,{headers:dono.headers})).json()
 const website=criarSite('branco','','Servicos QA')
 const whatsapp={...criarComponente('whatsapp'),id:'contato-wa',titulo:'WhatsApp',exemplo:false,whatsapp:{...configDoWhatsappPadrao('5551999999999'),posicao:'secao' as const,incluirPedido:false}}
 website.paginas[0].secoes=[{id:'s1',titulo:'Contato',visivel:true,componentes:[whatsapp]}]
 const salvo=await request.put(url,{headers:dono.headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website},publicado:true}})
 expect(salvo.status(),await salvo.text()).toBe(200)
 await request.put('/api/v1/me/exemplo?endereco='+dono.endereco,{headers:dono.headers,data:{mostrar:false}})
 await page.context().route('https://wa.me/**',route=>route.fulfill({status:200,body:'WhatsApp simulado'}))
 await page.goto('/p/'+dono.endereco)
 const publico=page.frameLocator('iframe.prototype-frame').locator('.site-renderer')
 const abrir=publico.getByRole('link',{name:'Abrir WhatsApp'})
 await expect(abrir).toBeVisible()
 const popup=page.context().waitForEvent('page')
 await abrir.click()
 const destino=await popup
 await destino.waitForLoadState()
 const mensagem=new URL(destino.url()).searchParams.get('text')??''
 const id=mensagem.match(/Referencia Prumo: ([0-9a-f-]{36})/)?.[1]
 expect(id).toBeTruthy()
 const consulta='/api/v1/me/desempenho?endereco='+dono.endereco
 await expect.poll(async()=>{const r=await request.get(consulta,{headers:dono.headers});return (await r.json()).contatosWhatsapp}).toBe(1)
 const dados=await (await request.get(consulta,{headers:dono.headers})).json()
 expect(dados).toMatchObject({temWhatsapp:true,temPedidos:false,pedidos:0,contatos:[{id,tipo:'whatsapp'}]})
 const endpoint='/api/v1/me/desempenho/contatos/exportar?endereco='+dono.endereco
 const csv=await request.get(endpoint,{headers:dono.headers})
 expect(csv.status()).toBe(200)
 expect(await csv.text()).toContain(id!)
 expect((await request.get(endpoint,{headers:outro.headers})).status()).toBe(404)
 expect((await request.get(endpoint)).status()).toBe(401)
 await destino.close()
 await page.goto('/')
 await page.evaluate(({token,endereco})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('prumo_site_atual',endereco)},{token:dono.headers.Authorization.slice(7),endereco:dono.endereco})
 await page.reload()
 await expect(page.locator('.site-editor')).toBeVisible({timeout:20000})
 await page.getByRole('button',{name:/^Meus sites/}).click()
 await page.getByRole('button',{name:'Desempenho',exact:true}).click()
 const painel=page.getByRole('region',{name:'Desempenho do site'})
 await painel.getByRole('button',{name:'WhatsApp',exact:true}).click()
 await expect(painel.getByRole('columnheader',{name:'Telefone do remetente'})).toBeVisible()
 await expect(painel.getByRole('cell',{name:'Contato',exact:true})).toBeVisible()
 await expect(painel.getByRole('cell',{name:'N\u00e3o conectado'})).toBeVisible()
 const download=page.waitForEvent('download')
 await painel.getByRole('button',{name:'Exportar contatos CSV'}).click()
 expect((await download).suggestedFilename()).toMatch(/^contatos-.*\.csv$/)
})
