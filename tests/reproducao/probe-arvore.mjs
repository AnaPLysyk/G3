// Árvore de classes de uma seção do site publicado (para casar as regras de acabamento com o que o renderizador desenha).
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const enderecos = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8'))
const rep = enderecos.find((e) => e.site === 'portfolio').endereco
const indice = Number(process.argv[2] ?? 1)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://127.0.0.1:3333/p/' + rep, { waitUntil: 'domcontentloaded', timeout: 90000 })
let frame = null
for (let i = 0; i < 60 && !frame; i++) {
  frame = page.frames().find((f) => f.url().includes('site-generico.html') || f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await page.waitForTimeout(1500)
const arvore = await frame.evaluate((n) => {
  const secoes = [...document.querySelectorAll('.site-renderer__secao')]
  const alvo = secoes[n]
  if (!alvo) return { erro: 'sem seção', total: secoes.length }
  const linhas = []
  const andar = (no, profundidade) => {
    const c = getComputedStyle(no)
    const caixa = no.getBoundingClientRect()
    linhas.push(`${'  '.repeat(profundidade)}<${no.tagName.toLowerCase()} class="${no.className}"> ${c.display}${c.gridTemplateColumns !== 'none' ? ' cols=' + c.gridTemplateColumns : ''} ${Math.round(caixa.width)}x${Math.round(caixa.height)} "${(no.textContent ?? '').trim().slice(0, 26)}"`)
    for (const filho of no.children) andar(filho, profundidade + 1)
  }
  andar(alvo, 0)
  return { titulo: alvo.id, total: secoes.length, linhas }
}, indice)
console.log(JSON.stringify(arvore.titulo) + ' — ' + arvore.total + ' seções')
console.log(arvore.linhas.join('\n'))
await browser.close()
