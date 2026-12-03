// Famílias usadas pelo site vivo nos títulos das seções, linhas de repositório e experiência.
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
const saida = await frame.evaluate(() => {
  const alvos = [
    ['h2 de seção', '.section h2'],
    ['título de repositório', '.repo-main strong'],
    ['subtítulo de repositório', '.repo-main span'],
    ['título da linha do tempo', '.timeline-row summary strong, details summary strong'],
    ['parágrafo do hero', '.hero-copy p'],
    ['sobretitulo', '.section-heading-row, .eyebrow'],
  ]
  return alvos.map(([rotulo, sel]) => {
    const el = document.querySelector(sel)
    if (!el) return `${rotulo}: ausente (${sel})`
    const c = getComputedStyle(el)
    return `${rotulo}: "${c.fontFamily.split(',')[0]}" fs=${c.fontSize} fw=${c.fontWeight} ls=${c.letterSpacing} lh=${c.lineHeight} "${(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24)}"`
  }).join('\n')
})
console.log(saida)
await browser.close()
