// Geometria do hero (primeira seção): caixa do título, régua dos links e folga de topo — vivo × reprodução.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const rep = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8')).find((e) => e.site === 'portfolio').endereco
const modo = process.argv[2] === 'rep'
const alvo = modo ? 'http://127.0.0.1:3333/p/' + rep : 'https://g3-api-hml.onrender.com/p/ana'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(alvo, { waitUntil: 'domcontentloaded', timeout: 120000 })
let frame = null
for (let i = 0; i < 90 && !frame; i++) {
  frame = page.frames().find((f) => f.url().includes('site-generico.html') || f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await page.waitForTimeout(2500)
const saida = await frame.evaluate((ehRep) => {
  const linha = (rotulo, el) => {
    if (!el) return `${rotulo}: ausente`
    const r = el.getBoundingClientRect()
    const c = getComputedStyle(el)
    return `${rotulo}: ${Math.round(r.width)}x${Math.round(r.height)} @${Math.round(r.x)},${Math.round(r.y)} fs=${c.fontSize} lh=${Math.round(parseFloat(c.lineHeight))} mw=${c.maxWidth} pad=${c.paddingTop}/${c.paddingBottom}`
  }
  const hero = document.querySelector(ehRep ? ".site-renderer[data-estrutura='portfolio-profissional'] .site-renderer__secao" : '.section')
  if (!hero) return 'hero ausente'
  const h1 = document.querySelector('h1') || hero.querySelector('h2')
  const paragrafo = [...hero.querySelectorAll('p')].find((p) => (p.textContent || '').includes('Atuo com testes'))
  const links = [...hero.querySelectorAll('a')].find((a) => /GitHub/.test(a.textContent || ''))
  const regua = [...hero.querySelectorAll('*')].find((el) => {
    const r = el.getBoundingClientRect()
    return r.height <= 2 && r.width > 300 && h1 && r.y > h1.getBoundingClientRect().bottom
  })
  return [
    linha('hero', hero),
    linha('h1', h1),
    linha('paragrafo', paragrafo),
    linha('regua', regua),
    linha('link-github', links),
  ].join('\n')
}, modo)
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
