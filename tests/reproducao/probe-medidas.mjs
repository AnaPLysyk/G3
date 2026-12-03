import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
const enderecos = JSON.parse(readFileSync(new URL('./enderecos-v2.json', import.meta.url), 'utf8'))
const rep = enderecos.find(e => e.site === 'portfolio').endereco
const browser = await chromium.launch()
async function medir(url, rotulo) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
  let frame = null
  for (let i = 0; i < 60 && !frame; i++) { frame = page.frames().find(f => f.url().includes('prototipo.html') || f.url().includes('site-generico.html')); if (!frame) await page.waitForTimeout(500) }
  await page.waitForTimeout(2500)
  const dados = await frame.evaluate(() => {
    const pick = (el, nome) => {
      if (!el) return { nome, ausente: true }
      const r = el.getBoundingClientRect()
      const c = getComputedStyle(el)
      return { nome, x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), pt: c.paddingTop, pb: c.paddingBottom, fs: c.fontSize, fw: c.fontWeight, ff: c.fontFamily.slice(0, 30), maxw: c.maxWidth, gtc: c.gridTemplateColumns, bg: c.backgroundImage.slice(0, 60) }
    }
    const q = (s) => document.querySelector(s)
    return [
      pick(q('header, .topo-v70, .site-renderer__topo'), 'topo'),
      pick(q('.hero-v70, [data-apresentacao="abertura-de-portfolio"]'), 'hero/secao'),
      pick(q('.hero-v70 > *, [data-apresentacao="abertura-de-portfolio"] > .site-renderer__componentes'), 'hero-inner'),
      pick(q('.hero-kicker-v70, [data-apresentacao="abertura-de-portfolio"] .site-componente--texto:first-child'), 'kicker'),
      pick(q('.hero-title-v70, [data-apresentacao="abertura-de-portfolio"] h1'), 'h1'),
      pick(q('.hero-meta-v70, [data-apresentacao="abertura-de-portfolio"] .site-componente--container'), 'meta'),
      pick(q('.stars-v70, .sky-v70, .site-renderer__fundo, [class*="estrela"], [class*="stars"]'), 'fundo'),
      pick(q('#sobre, [data-apresentacao="comum"]'), 'sobre'),
    ]
  })
  console.log('=== ' + rotulo + ' ===')
  for (const d of dados) console.log(JSON.stringify(d))
  await page.close()
  return dados
}
const viva = await medir('https://g3-api-hml.onrender.com/p/ana', 'VIVA')
const local = await medir('http://127.0.0.1:3333/p/' + rep, 'REPRODUÇÃO')
writeFileSync(new URL('./medidas-par.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), JSON.stringify({ viva, local }, null, 2))
await browser.close()
