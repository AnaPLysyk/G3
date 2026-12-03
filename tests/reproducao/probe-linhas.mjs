// Larguras reais de cada linha do título do hero — vivo × reprodução.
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
  const el = ehRep ? document.querySelector(".site-renderer[data-estrutura='portfolio-profissional'] h1") : document.querySelector('.hero-welcome-v75 strong')
  if (!el) return 'ausente'
  const no = [...el.childNodes].find((n) => n.nodeType === 3) || el.firstChild
  const range = document.createRange()
  range.selectNodeContents(el)
  const retangulos = [...range.getClientRects()].filter((r) => r.height > 10)
  const fam = getComputedStyle(el).fontFamily
  return `família=${fam.split(',')[0]}\n` + retangulos.map((r, i) => `linha ${i}: w=${Math.round(r.width)} h=${Math.round(r.height)}`).join('\n')
}, modo)
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
