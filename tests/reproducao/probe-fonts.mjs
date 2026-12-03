// Fontes realmente carregadas na página publicada × vivo (document.fonts).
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
const saida = await frame.evaluate(() => {
  const nomes = new Set()
  document.fonts.forEach((f) => { if (f.status === 'loaded' || f.status === 'unloaded') nomes.add(`${f.family} ${f.weight} ${f.status}`) })
  const h1 = document.querySelector('h1, .hero-welcome-v75 strong')
  const medida = h1 ? h1.getBoundingClientRect().width + 'x' + Math.round(h1.getBoundingClientRect().height) : 'sem h1'
  return [...nomes].sort().join('\n') + `\n-- título: ${medida}`
})
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
