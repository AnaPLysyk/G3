// O título da abertura nos dois lados: tamanho, quebras e largura da coluna.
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
for (let i = 0; i < 90 && !frame; i++) { frame = page.frames().find((f) => f.url().includes('site-generico.html') || f.url().includes('prototipo.html')); if (!frame) await page.waitForTimeout(500) }
await page.waitForTimeout(2000)
console.log(await frame.evaluate((ehRep) => {
  const h1 = document.querySelector('h1')
  if (!h1) return 'sem h1'
  const c = getComputedStyle(h1)
  const r = h1.getBoundingClientRect()
  const p = h1.parentElement
  const pc = getComputedStyle(p)
  return `${h1.tagName} "${(h1.textContent||'').trim().replace(/\s+/g,' ').slice(0,44)}" ${Math.round(r.width)}x${Math.round(r.height)} fs=${c.fontSize} lh=${c.lineHeight} fw=${c.fontWeight} tt=${c.textTransform} ls=${c.letterSpacing}\n  pai <${p.tagName.toLowerCase()} ${(p.getAttribute('class')||'').split(' ').slice(0,2).join('.')}> ${pc.display} cols=${pc.gridTemplateColumns} ${Math.round(p.getBoundingClientRect().width)}x${Math.round(p.getBoundingClientRect().height)}\n  html=${(h1.innerHTML||'').replace(/\s+/g,' ').slice(0,140)}`
}, modo))
await browser.close()
