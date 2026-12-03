// Captura um recorte do site publicado na altura de um texto, para conferir o que a diferença pixel a pixel mostrou.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const enderecos = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8'))
const chave = process.argv[2] ?? 'portfolio'
const texto = process.argv[3] ?? 'No meu dia a dia'
const arquivo = process.argv[4] ?? pasta + `capturas/confirma-${chave}.png`
const rep = enderecos.find((e) => e.site === chave).endereco
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://127.0.0.1:3333/p/' + rep, { waitUntil: 'domcontentloaded', timeout: 90000 })
let frame = null
for (let i = 0; i < 60 && !frame; i++) {
  frame = page.frames().find((f) => f.url().includes('site-generico.html') || f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await page.waitForTimeout(1500)
const y = await frame.evaluate((alvo) => {
  const el = [...document.querySelectorAll('h3')].find((h) => (h.textContent ?? '').includes(alvo))
  if (!el) return -1
  const r = el.getBoundingClientRect()
  window.scrollTo(0, Math.max(0, r.top + window.scrollY - 120))
  return Math.round(r.top + window.scrollY)
}, texto)
await page.waitForTimeout(900)
console.log('ancora em y=' + y + ' (largura do renderer: ' + await frame.evaluate(() => document.querySelector('.site-renderer')?.clientWidth) + 'px)')
await page.screenshot({ path: arquivo })
await browser.close()
