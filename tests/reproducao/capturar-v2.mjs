// Captura pares (referência viva × reprodução local) por seção, na mesma janela 1440×900.
// O conteúdo público roda dentro de um iframe (prototipo.html ou site-generico.html);
// a rolagem e a captura acontecem nesse iframe, como no site que o visitante vê.
import { chromium } from '@playwright/test'
import { readFileSync, mkdirSync } from 'node:fs'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3333'
const VIVA = 'https://g3-api-hml.onrender.com'
const SAIDA = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') + 'capturas/'
mkdirSync(SAIDA, { recursive: true })

const enderecos = JSON.parse(readFileSync(new URL('./enderecos-v2.json', import.meta.url), 'utf8'))
const porSite = Object.fromEntries(enderecos.map((item) => [item.site, item.endereco]))

const PARES = [
  { chave: 'portfolio', ref: `${VIVA}/p/ana`, rep: `${BASE}/p/${porSite.portfolio}`, secoesRef: ['inicio', 'sobre', 'competencias', 'projetos', 'experiencia', 'contato'] },
  { chave: 'g3', ref: `${VIVA}/p/prumo-g3-ce54e884`, rep: `${BASE}/p/${porSite.g3}` },
  { chave: 'acai', ref: `${VIVA}/p/acai-da-thais-adda6e70`, rep: `${BASE}/p/${porSite.acai}` },
]

const browser = await chromium.launch()

async function capturar(url, chave, lado, secoesRef) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  // espera o iframe do site público aparecer
  let frame = null
  for (let tentativa = 0; tentativa < 60 && !frame; tentativa++) {
    frame = page.frames().find((f) => f.url().includes('prototipo.html') || f.url().includes('site-generico.html'))
    if (!frame) await page.waitForTimeout(500)
  }
  if (!frame) throw new Error(`iframe não encontrado em ${url}`)
  await frame.waitForLoadState('networkidle').catch(() => {})
  await frame.evaluate(() => document.fonts.ready).catch(() => {})
  await page.waitForTimeout(1500)

  const alvos = await frame.evaluate((ids) => {
    if (ids) {
      return ids.map((id) => {
        const el = document.getElementById(id)
        return el ? { top: el.getBoundingClientRect().top + window.scrollY } : null
      }).filter(Boolean)
    }
    const secoes = Array.from(document.querySelectorAll('.site-renderer__secao, section[id]'))
      .filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height > 40)
    return secoes.map((el) => ({ top: el.getBoundingClientRect().top + window.scrollY }))
  }, secoesRef ?? null)

  for (let i = 0; i < alvos.length; i++) {
    await frame.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), alvos[i].top)
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${SAIDA}${lado}-${chave}-s${i}.png` })
  }
  console.log(`${lado}-${chave}: ${alvos.length} telas`)
  await page.close()
}

for (const par of PARES) {
  await capturar(par.ref, par.chave, 'ref', par.secoesRef)
  await capturar(par.rep, par.chave, 'rep', null)
}

await browser.close()
console.log('capturas concluídas em', SAIDA)