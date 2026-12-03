// Localiza no site vivo o nó que contém um trecho e imprime a escada de seletores.
import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('https://g3-api-hml.onrender.com/p/ana', { waitUntil: 'domcontentloaded', timeout: 120000 })
let frame = null
for (let i = 0; i < 90 && !frame; i++) {
  frame = page.frames().find((f) => f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await page.waitForTimeout(2500)
const trecho = process.argv[2] || 'Quando encontro'
const saida = await frame.evaluate((t) => {
  const alvos = [...document.querySelectorAll('h1,h2,h3,p,div,span,a')].filter((el) => (el.textContent || '').includes(t) && el.children.length <= 3)
  const el = alvos[alvos.length - 1]
  if (!el) return 'não achado'
  const escada = []
  let atual = el
  while (atual && atual.tagName !== 'BODY' && escada.length < 6) {
    const r = atual.getBoundingClientRect()
    const c = getComputedStyle(atual)
    escada.push(`<${atual.tagName.toLowerCase()} class="${(atual.className || '').toString().slice(0, 40)}"> ${Math.round(r.width)}x${Math.round(r.height)} @${Math.round(r.x)},${Math.round(r.y + scrollY)} fs=${c.fontSize} lh=${Math.round(parseFloat(c.lineHeight))} mw=${c.maxWidth} pad=${c.paddingTop}/${c.paddingBottom}`)
    atual = atual.parentElement
  }
  return escada.join('\n')
}, trecho)
console.log(saida)
await browser.close()
