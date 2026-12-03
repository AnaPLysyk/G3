// Detalhes de um nó pelo seletor, nos dois lados: font-size, line-height, margens e altura de cada filho.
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
const saida = await frame.evaluate((sel) => {
  const no = document.querySelector(sel)
  if (!no) return 'nó não encontrado: ' + sel
  const resumo = (el, p) => {
    const c = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    return `${'  '.repeat(p)}<${el.tagName.toLowerCase()} ${(el.getAttribute('class') || '').split(' ')[0]}> ${Math.round(r.width)}x${Math.round(r.height)} fs=${c.fontSize} lh=${c.lineHeight} m=${c.marginTop}/${c.marginBottom} fw=${c.fontWeight} tt=${c.textTransform} ls=${c.letterSpacing} ff=${c.fontFamily.split(',')[0]} "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 26)}"`
  }
  const linhas = [resumo(no, 0)]
  for (const f of no.children) {
    linhas.push(resumo(f, 1))
    for (const n of f.children) linhas.push(resumo(n, 2))
  }
  return linhas.join('\n')
}, seletor)
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
