import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { criarSite } from '../../frontend/compartilhado/modelo-site'
import type { PaginaDoSite } from '../../frontend/compartilhado/modelo-site'

test('documentacao nativa do Prumo QA: salva, publica, busca e navega em 26 paginas', async ({request,page}) => {
  test.skip(Boolean(process.env.BASE_URL), 'Ambiente local descartavel.')
  test.setTimeout(120000)
  const paginas = readFileSync('backend/site-publico/banco/documentacao-prumo-qa.jsonl','utf8').trim().split(/\r?\n/).map(l=>JSON.parse(l)) as PaginaDoSite[]
  expect(paginas).toHaveLength(26)
  expect(paginas.filter(p=>p.slug.startsWith('documentacao-'))).toHaveLength(21)
  const email='qa-manual-'+Date.now()+'@teste.local'
  expect((await request.post('/api/v1/auth/register',{data:{nome:'Manual QA',email,password:'senha-segura-123'}})).status()).toBe(202)
  const verified=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}})
  expect(verified.status()).toBe(200)
  const token=(await verified.json()).accessToken
  const headers={Authorization:'Bearer '+token}
  const current=await (await request.get('/api/v1/me/portfolio',{headers})).json()
  const website={...criarSite('institucional','','Prumo QA'),segmento:'documentacao',logo:'/telas/site-publico/prumo-qa-media/prumo.png',paginas}
  const saved=await request.put('/api/v1/me/portfolio',{headers,data:{revisaoEsperada:current.revisao,conteudo:{...current.conteudo,website},publicado:true}})
  expect(saved.status(),await saved.text()).toBe(200)
  const endereco=current.endereco
  await page.goto('/'+endereco)
  const quadro=page.frameLocator('iframe.prototype-frame')
  const site=quadro.locator('.site-renderer[data-documentacao="1"]')
  await expect(site).toBeVisible({timeout:20000})
  await expect(site.getByRole('heading',{name:'Do ticket à evidência.',exact:true})).toBeVisible()
  await expect(site.locator('#inicio-s0 img')).toHaveJSProperty('complete',true)
  expect(await site.locator('#inicio-s0 img').evaluate((e:HTMLImageElement)=>e.naturalWidth)).toBeGreaterThan(0)
  await expect(site.locator('iframe')).toHaveCount(0)
  await page.setViewportSize({width:1440,height:900})
  await expect.poll(()=>site.locator('#inicio-s0 h1').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(76)
  await expect(site.locator('#inicio-s0 .site-foto-quadro')).toHaveCSS('background-image',/orbitas/)
  await page.setViewportSize({width:390,height:844})
  await expect.poll(()=>site.locator('header').evaluate(e=>e.getBoundingClientRect().height)).toBeLessThanOrEqual(75)
  await expect.poll(()=>site.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1)
  await page.setViewportSize({width:1440,height:900})
  await site.locator('header').getByRole('link',{name:'Manual',exact:true}).click()
  await expect(site.getByRole('searchbox')).toBeVisible()
  await site.getByRole('searchbox').fill('instalar')
  const nav=site.getByRole('complementary',{name:'Navegação do manual'})
  const instalar=nav.getByRole('link',{name:'Como instalar',exact:true})
  await expect(instalar).toBeVisible()
  await instalar.click()
  await expect(site).toHaveAttribute('data-pagina-docs','documentacao-como-instalar')
  const sumario=site.getByRole('complementary',{name:'Sumário do capítulo'})
  await expect(sumario).toBeVisible()
  const topico=sumario.getByRole('link').last()
  const ancora=await topico.getAttribute('href')
  expect(ancora).toMatch(/^#titulo-/)
  await topico.click()
  await expect(site.locator('[id='+JSON.stringify(ancora!.slice(1))+']')).toBeInViewport()
  await site.getByRole('button',{name:'Alternar tema do manual'}).click()
  await expect(site).toHaveAttribute('data-tema-docs','claro')
  for(const w of [390,820,1440]){
    await page.setViewportSize({width:w,height:844})
    await expect.poll(()=>site.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1)
  }
})
