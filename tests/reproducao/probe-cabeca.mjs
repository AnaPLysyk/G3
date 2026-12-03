// Altura do cabeçalho fixo e do topo do primeiro conteúdo: vivo × reprodução.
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
  const linhas = []
  const cab = document.querySelector(ehRep ? ".site-renderer header, .site-cabecalho, header" : 'header')
  if (cab) {
    const r = cab.getBoundingClientRect()
    const c = getComputedStyle(cab)
    linhas.push(`header ${Math.round(r.width)}x${Math.round(r.height)} pos=${c.position} pad=${c.padding} bg=${c.backgroundColor} borda=${c.borderRadius}`)
    for (const f of cab.querySelectorAll(':scope > *, :scope *')) {
      const fr = f.getBoundingClientRect()
      if (fr.height > 8 && fr.width > 8 && fr.width < 700)
        linhas.push(`   <${f.tagName.toLowerCase()} ${(f.className || '').toString().split(' ').slice(0,2).join('.')}> ${Math.round(fr.width)}x${Math.round(fr.height)} @${Math.round(fr.x)},${Math.round(fr.y)} "${(f.textContent || '').replace(/\s+/g,' ').trim().slice(0,26)}"`)
    }
  }
  const hero = document.querySelector(ehRep ? "[data-estrutura] .site-renderer__secao" : '.section')
  if (hero) {
    const r = hero.getBoundingClientRect()
    const c = getComputedStyle(hero)
    linhas.push(`primeira secao ${Math.round(r.width)}x${Math.round(r.height)} y=${Math.round(r.y)} pad=${c.paddingTop}/${c.paddingBottom} margem=${c.marginTop}`)
  }
  return linhas.slice(0, 22).join('\n')
}, modo)
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
