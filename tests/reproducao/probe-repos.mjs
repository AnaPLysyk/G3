// Auditoria da lista de repositórios + ritmo vertical das seções: vivos × reprodução.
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
  const sel = ehRep ? ".site-renderer[data-estrutura='portfolio-profissional'] .site-renderer__secao" : '.section'
  const secoes = [...document.querySelectorAll(sel)]
  const pad = (el) => {
    const c = getComputedStyle(el)
    return `${c.paddingTop}/${c.paddingBottom}`
  }
  const linhas = secoes.map((s, i) => {
    const r = s.getBoundingClientRect()
    const titulo = (s.querySelector('h2, h3')?.textContent || '').trim().slice(0, 34)
    return `${String(i).padStart(2)} y=${Math.round(r.y + scrollY)} h=${Math.round(r.height)} pad=${pad(s)} ${titulo}`
  })
  const repContainer = secoes.find((s) => s.querySelector('details'))
  const itens = repContainer ? [...repContainer.querySelectorAll('details')].map((d, i) => {
    const c = getComputedStyle(d)
    const r = d.getBoundingClientRect()
    return `  ${i} h=${Math.round(r.height)} disp=${c.display} txt="${(d.querySelector('summary')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 46)}"`
  }) : []
  return linhas.join('\n') + '\n--- rows ---\n' + itens.join('\n')
}, modo)
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
