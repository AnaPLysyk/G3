// Cada filho direto de um nó: caixa e tipografia — vivo × reprodução.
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
  const dump = (n, prefixo) => {
    const r = n.getBoundingClientRect()
    const c = getComputedStyle(n)
    return `${prefixo}<${n.tagName.toLowerCase()} class="${(n.className || '').toString().slice(0, 28)}"> ${Math.round(r.width)}x${Math.round(r.height)} fs=${c.fontSize} lh=${c.lineHeight} fw=${c.fontWeight} ls=${c.letterSpacing} ff="${c.fontFamily.split(',')[0]}" "${(n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 34)}"`
  }
  const linhas = [dump(el, '')]
  for (const f of el.children) {
    linhas.push(dump(f, '  '))
    for (const neto of f.children) linhas.push(dump(neto, '    '))
  }
  return linhas.slice(0, 16).join('\n')
}, seletor)
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
