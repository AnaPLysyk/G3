import {configDoWhatsappPadrao} from '../../frontend/compartilhado/pedido'
import {expect,test} from '@playwright/test'
import {TIPOS_DE_COMPONENTE,criarSite,criarComponente} from '../../frontend/compartilhado/modelo-site'
import {ROTULO_COMPONENTE,camposDoComponente} from '../../frontend/telas/editor/catalogo-de-componentes'

// Isolamento por tipo, com API controlada. Nenhuma conta ou publicação real é alterada.
for(const tipo of TIPOS_DE_COMPONENTE){
 test('auditoria de edição: '+tipo,async({page})=>{
  await page.setViewportSize({width:1440,height:900})
  await page.emulateMedia({reducedMotion:'reduce'})
  const website=criarSite('branco','','Auditoria QA')
  website.paginas=[{id:'p1',titulo:'Início',slug:'/',secoes:[{id:'s1',titulo:'Seção QA',visivel:true,componentes:[{...criarComponente('titulo'),id:'ancora',titulo:'Referência QA',exemplo:false}]}]}]
  const portfolio={endereco:'auditoria-qa',publicado:false,emExemplos:false,revisao:1,conteudo:{website,profile:{name:''}}}
  await page.route(/\/api\/v1\/me\/portfolio(\?.*)?$/,r=>r.fulfill({json:portfolio}))
  await page.goto('/')
  await page.evaluate(()=>sessionStorage.setItem('portfolio_access_token','token-de-teste'))
  await page.reload()
  const canvas=page.locator('.site-editor__moldura')
  await expect(canvas).toBeVisible({timeout:20000})
  const biblioteca=page.getByRole('region',{name:'Inserção rápida'})
  const camadas=page.getByRole('region',{name:'Painel de camadas'})
  await camadas.getByRole('button',{name:'Camadas da página'}).click()
  await camadas.getByRole('button',{name:'Seção QA',exact:true}).click()
  await biblioteca.getByRole('searchbox',{name:'Buscar ou criar no editor'}).fill(ROTULO_COMPONENTE[tipo])
  const inserir=biblioteca.getByRole('button',{name:'Inserir '+ROTULO_COMPONENTE[tipo],exact:true})
  await expect(inserir.locator('[data-preview-tipo="'+tipo+'"]')).toBeVisible()
  await inserir.click()
  if(tipo==='whatsapp'){
   const modal=page.getByRole('dialog',{name:'Configurar WhatsApp'})
   await modal.getByRole('textbox',{name:/Número comercial/}).fill('5511999998888')
   await modal.getByRole('button',{name:'Adicionar componente',exact:true}).click()
  }
  const novos=canvas.locator('[data-tipo-elemento="'+tipo+'"]:not([data-cid="ancora"])')
  await expect(novos).toHaveCount(1)
  const id=(await novos.first().getAttribute('data-cid'))!
  const camada=camadas.locator('[data-camada-cid="'+id+'"] > .camadas-linha > .camadas-alvo')
  await camada.click()
  await expect(camada).toHaveAttribute('aria-pressed','true')
  await expect(page.getByRole('region',{name:'Conteúdo do elemento selecionado'})).toHaveAttribute('data-tipo-conteudo',tipo)
  await page.getByRole('button',{name:'Aparência',exact:true}).click()
  await expect(page.getByRole('region',{name:'Inspetor visual'})).toBeVisible()
  const aparencia=page.locator('.aparencia')
  await aparencia.getByRole('slider',{name:'Opacidade',exact:true}).fill('72')
  await aparencia.getByRole('slider',{name:'Espaço interno',exact:true}).fill('16')
  await aparencia.getByRole('slider',{name:'Arredondamento',exact:true}).fill('12')
  await page.getByRole('button',{name:'Conteúdo',exact:true}).click()
  await page.getByRole('button',{name:'Aparência',exact:true}).click()
  await expect(aparencia.getByRole('slider',{name:'Opacidade',exact:true})).toHaveValue('72')
  await expect(aparencia.getByRole('slider',{name:'Espaço interno',exact:true})).toHaveValue('16')
  await expect(aparencia.getByRole('slider',{name:'Arredondamento',exact:true})).toHaveValue('12')
  if(tipo==='divisor'){
   const painel=page.locator('.aparencia')
   await painel.getByLabel('Bordas',{exact:true}).fill('#704080')
   await painel.getByRole('slider',{name:'Opacidade',exact:true}).fill('65')
   await painel.getByRole('slider',{name:'Espaço interno',exact:true}).fill('12')
   const divisor=canvas.locator('hr.site-componente--divisor')
   const conferir=async()=>{
    await expect(divisor).toHaveCSS('border-top-color','rgb(112, 64, 128)')
    await expect(divisor).toHaveCSS('opacity','0.65')
    await expect(divisor).toHaveCSS('padding-top','12px')
   }
   await conferir()
   await page.getByRole('button',{name:'Ver prévia da publicação'}).click()
   await conferir()
   await page.getByRole('button',{name:'Voltar à edição'}).click()
  }
  await page.getByRole('button',{name:'Conteúdo',exact:true}).click()
  await page.getByRole('button',{name:'Configurações do site e páginas',exact:true}).click()
  const dialogo=page.getByRole('dialog',{name:'Configurações no site'})
  const linha=dialogo.locator('[data-cid-editor="'+id+'"]')
  await expect(linha).toBeVisible()
  await linha.getByRole('button',{name:/Mover elemento para cima/}).click()
  await expect.poll(()=>canvas.locator('section[data-sid="s1"] [data-cid]').evaluateAll(els=>els.map(e=>e.getAttribute('data-cid')))).toEqual([id,'ancora'])
  await linha.getByRole('button',{name:/Duplicar /}).click()
  await expect(novos).toHaveCount(2)
  const ids=await novos.evaluateAll(els=>els.map(e=>e.getAttribute('data-cid')))
  expect(new Set(ids).size).toBe(2)
  // Duplicar seleciona a cópia e abre suas propriedades; retornar à estrutura.
  await dialogo.getByRole('button',{name:'Fechar configurações'}).click()
  await page.getByRole('button',{name:'Configurações do site e páginas',exact:true}).click()
  await linha.getByRole('button',{name:/Excluir /}).click()
  await expect(canvas.locator('[data-cid="'+id+'"]')).toHaveCount(0)
  await expect(novos).toHaveCount(1)
 })
}

// Contrato de publicacao real, com um site descartavel por tipo e sem galeria publica.
for (const tipo of TIPOS_DE_COMPONENTE) {
 test('publicacao individual: '+tipo, async ({request}, info) => {
  test.skip(!!process.env.BASE_URL, 'Somente servidor local descartavel')
  const email='auditoria-'+tipo+'-'+Date.now()+'-'+info.retry+'@teste.local'
  const cadastro=await request.post('/api/v1/auth/register',{data:{nome:'Auditoria QA',email,password:'senha-segura-123'}})
  expect(cadastro.status()).toBe(202)
  const confirmacao=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}})
  expect(confirmacao.status()).toBe(200)
  const headers={Authorization:'Bearer '+(await confirmacao.json()).accessToken}
  const atual=await request.get('/api/v1/me/portfolio',{headers})
  expect(atual.status()).toBe(200)
  const original=await atual.json()
  const website=criarSite('branco','','Auditoria QA')
  const componente={...criarComponente(tipo),exemplo:false}
  // Valores distintos do padrão: verifica todos os campos declarativos de cada tipo.
  const campos:Record<string,unknown>={}
  for(const campo of camposDoComponente(tipo,'branco')){
    const valor=campo.forma==='nota'?4:campo.forma==='imagens'?['https://example.invalid/qa.png']:campo.forma==='imagem'?'https://example.invalid/qa.png':campo.forma==='url'?(tipo==='formulario'?'mailto:qa@example.invalid':tipo==='video'?'https://example.invalid/qa.mp4':'https://example.invalid/qa'):campo.forma==='itens'?['QA | 25 | Detalhe']:campo.chave==='preco'?'R$ 29,90':'Auditoria '+campo.chave
    campos[campo.chave]=valor
  }
  Object.assign(componente,campos)
  componente.estilo={corDaBorda:'#704080',opacidade:.72,espacamento:16,raioDaBorda:12,animacaoDeEntrada:'zoom',efeitoAoPassar:'elevar'}
  if(tipo==='whatsapp') componente.whatsapp=configDoWhatsappPadrao('5511999998888')
  website.paginas[0].secoes=[{id:'secao-qa',titulo:'Auditoria QA',visivel:true,componentes:[componente]}]
  const caminho='/api/v1/me/portfolio?endereco='+encodeURIComponent(original.endereco)
  const publicado=await request.put(caminho,{headers,data:{revisaoEsperada:original.revisao,conteudo:{...original.conteudo,website},publicado:true}})
  expect(publicado.status(),await publicado.text()).toBe(200)
  const ocultar=await request.put('/api/v1/me/exemplo?endereco='+encodeURIComponent(original.endereco),{headers,data:{mostrar:false}})
  expect(ocultar.ok()).toBe(true)
  const publico=await request.get('/api/v1/portfolios/'+encodeURIComponent(original.endereco))
  expect(publico.status()).toBe(200)
  const salvo=(await publico.json()).conteudo.website.paginas[0].secoes[0].componentes
  expect(salvo).toHaveLength(1)
  expect(salvo[0]).toMatchObject({id:componente.id,tipo,exemplo:false,...campos,estilo:componente.estilo})
 })
}
