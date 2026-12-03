// Avanço real do texto (largura da linha pintada) de um nó — vivo × reprodução.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const rep = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8')).find((e) => e.site === 'portfolio').endereco
const modo = process.argv[2] === 'rep'
const seletor = process.argv[3]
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
const saida = await frame.evaluate((s) => {
  const el = document.querySelector(s)
  if (!el) return 'ausente: ' + s
  const range = document.createRange()
  range.selectNodeContents(el)
  const retangulos = [...range.getClientRects()].filter((r) => r.width > 1)
  const largura = retangulos.reduce((soma, r) => Math.max(soma, r.width), 0)
  return `"${(el.textContent || '').trim().slice(0, 30)}" avanço=${Math.round(largura * 100) / 100}px linhas=${retangulos.length} família-declarada=${getComputedStyle(el).fontFamily.split(',')[0]}`
}, seletor)
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
