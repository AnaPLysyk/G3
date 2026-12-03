// Lê o texto real dos índices da lista de repositórios nos dois lados.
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
await frame.evaluate(() => document.querySelector('[data-apresentacao="lista-de-projetos"], .repo-list, .section')?.scrollIntoView())
await page.waitForTimeout(1500)
const saida = await frame.evaluate(() => {
  const alvos = [...document.querySelectorAll('.portfolio-repo__indice, [class*="repo"][class*="indice"], [class*="indice"]')]
  return alvos.slice(0, 8).map((el) => {
    const c = getComputedStyle(el, '::before')
    return `<${el.tagName.toLowerCase()} ${el.className}> text="${el.textContent.trim()}" before=${c.content}`
  }).join('\n')
})
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
