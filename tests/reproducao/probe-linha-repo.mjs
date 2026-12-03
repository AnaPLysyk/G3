// Estrutura real de uma linha de repositório do site aprovado: grid, alturas e tipografia de cada filho.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const rep = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8')).find((e) => e.site === 'portfolio').endereco
const alvo = process.argv[2] === 'rep' ? 'http://127.0.0.1:3333/p/' + rep : 'https://g3-api-hml.onrender.com/p/ana'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(alvo, { waitUntil: 'domcontentloaded', timeout: 120000 })
let frame = null
for (let i = 0; i < 90 && !frame; i++) {
  frame = page.frames().find((f) => f.url().includes('site-generico.html') || f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await page.waitForTimeout(2500)
const saida = await frame.evaluate(() => {
  const resumo = (el) => {
    const c = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    return `${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').split(' ')[0]} h=${Math.round(r.height)} disp=${c.display} fs=${c.fontSize} lh=${c.lineHeight} pad=${c.paddingTop}/${c.paddingBottom} cols=${c.gridTemplateColumns}`
  }
  const candidatos = [...document.querySelectorAll('details, [class*="repo"], [class*="projeto"]')]
    .filter((el) => el.querySelector('summary') || el.tagName === 'SUMMARY')
  const linha = candidatos.find((el) => {
    const r = el.getBoundingClientRect()
    return r.height > 40 && r.height < 140 && el.closest('.section, .site-renderer__secao')
  })
  if (!linha) return 'nenhuma linha encontrada'
  const alvoLinha = linha.tagName === 'SUMMARY' ? linha : linha.querySelector('summary')
  const out = ['LINHA ' + resumo(linha), 'SUMMARY ' + resumo(alvoLinha)]
  for (const f of alvoLinha.children) {
    out.push('  ' + resumo(f))
    for (const n of f.children) out.push('    ' + resumo(n))
  }
  const secao = linha.closest('.section, .site-renderer__secao')
  out.push('SECAO ' + resumo(secao))
  out.push('linhas da secao: ' + [...secao.querySelectorAll('summary')].map((s) => Math.round(s.getBoundingClientRect().height)).join(','))
  return out.join('\n')
})
console.log(alvo.includes('127.0.0.1') ? '=== REPRODUÇÃO ===' : '=== VIVA ===')
console.log(saida)
await browser.close()
