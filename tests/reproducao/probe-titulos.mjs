// Todos os títulos de seção, dos dois lados: tamanho de fonte, altura e folga — é o que desloca a página inteira.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const rep = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8')).find((e) => e.site === 'portfolio').endereco
const modo = process.argv[2] === 'rep'
const url = modo ? 'http://127.0.0.1:3333/p/' + rep : 'https://g3-api-hml.onrender.com/p/ana'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 })
let frame = null
for (let i = 0; i < 90 && !frame; i++) {
  frame = page.frames().find((f) => f.url().includes('site-generico.html') || f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await page.waitForTimeout(2000)
const linhas = await frame.evaluate((ehRep) => {
  const sel = ehRep
    ? ".site-renderer[data-estrutura='portfolio-profissional'] h1, .site-renderer[data-estrutura='portfolio-profissional'] .portfolio-cabeca__titulos > h2, .site-renderer[data-estrutura='portfolio-profissional'] h2:not(.portfolio-cabeca__titulos > h2)"
    : '.section h2, header h1, .hero h1, h1.section-title, .section-title'
  return [...document.querySelectorAll(sel)].map((h) => {
    const c = getComputedStyle(h)
    const r = h.getBoundingClientRect()
    return `"${(h.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)} fs=${c.fontSize} lh=${c.lineHeight} fw=${c.fontWeight} m=${c.marginTop}/${c.marginBottom}`
  }).join('\n')
}, modo)
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(linhas)
await browser.close()
