// Árvore comparável de uma seção pelo título: referência viva × reprodução publicada.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const rep = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8')).find((e) => e.site === 'portfolio').endereco
const modo = process.argv[2] === 'rep'
const busca = process.argv[3] || 'Trajetória'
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
const saida = await frame.evaluate(([ehRep, texto, profundidadeMaxima]) => {
  const sel = ehRep ? ".site-renderer[data-estrutura='portfolio-profissional'] .site-renderer__secao" : '.section'
  const secao = [...document.querySelectorAll(sel)].find((s) => (s.textContent || '').includes(texto))
  if (!secao) return 'seção não encontrada'
  const linhas = []
  const andar = (no, p) => {
    if (p > profundidadeMaxima) return
    const c = getComputedStyle(no)
    const r = no.getBoundingClientRect()
    if (r.height < 1) return
    const cls = (no.getAttribute('class') || '').split(' ').slice(0, 2).join('.')
    linhas.push(`${'  '.repeat(p)}<${no.tagName.toLowerCase()} ${cls}> ${c.display}${c.gridTemplateColumns !== 'none' ? ' cols=' + c.gridTemplateColumns : ''}${c.flexDirection !== 'row' ? ' ' + c.flexDirection : ''} ${Math.round(r.width)}x${Math.round(r.height)} pad=${c.paddingTop}/${c.paddingBottom} gap=${c.rowGap} fs=${c.fontSize} lh=${c.lineHeight} m=${c.marginTop}/${c.marginBottom} "${(no.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22)}"`)
    for (const f of no.children) andar(f, p + 1)
  }
  andar(secao, 0)
  return linhas.join('\n')
}, [modo, busca, Number(process.argv[4] ?? 4)])
console.log(modo ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
