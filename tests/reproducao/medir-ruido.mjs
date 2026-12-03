// Piso de ruído: o site vivo capturado duas vezes, na mesma janela e nas mesmas seções.
// Serve para separar "diferença de layout" de "o fundo estrelado é procedural e muda a cada carga".
import { chromium } from '@playwright/test'
import { PNG } from 'pngjs'
import { readFileSync, mkdirSync } from 'node:fs'

const VIVA = 'https://g3-api-hml.onrender.com/p/ana'
const SAIDA = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') + 'capturas/'
mkdirSync(SAIDA, { recursive: true })
const SECOES = ['inicio', 'sobre', 'competencias', 'projetos', 'experiencia', 'contato']

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(VIVA, { waitUntil: 'domcontentloaded', timeout: 120_000 })
let frame = null
for (let t = 0; t < 60 && !frame; t++) {
  frame = page.frames().find((f) => f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await frame.waitForLoadState('networkidle').catch(() => {})
await frame.evaluate(() => document.fonts.ready).catch(() => {})
await page.waitForTimeout(1500)
const alvos = await frame.evaluate((ids) => ids.map((id) => {
  const el = document.getElementById(id)
  return el ? el.getBoundingClientRect().top + window.scrollY : null
}).filter((v) => v !== null), SECOES)
const nomes = []
for (let i = 0; i < alvos.length; i++) {
  await frame.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), alvos[i])
  await page.waitForTimeout(800)
  const nome = `${SAIDA}ruido-portfolio-s${i}.png`
  await page.screenshot({ path: nome })
  nomes.push(nome)
}
await browser.close()

for (let i = 0; i < nomes.length; i++) {
  const a = PNG.sync.read(readFileSync(nomes[i]))
  const b = PNG.sync.read(readFileSync(`${SAIDA}ref-portfolio-s${i}.png`))
  const largura = Math.min(a.width, b.width)
  const altura = Math.min(a.height, b.height)
  let diferentes = 0
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
    const p = (y * a.width + x) * 4
    const q = (y * b.width + x) * 4
    const soma = Math.abs(a.data[p] - b.data[q]) + Math.abs(a.data[p + 1] - b.data[q + 1]) + Math.abs(a.data[p + 2] - b.data[q + 2])
    if (soma > 60) diferentes++
  }
  console.log(`vivo×vivo portfolio-s${i}: ${+(100 * diferentes / (largura * altura)).toFixed(2)}%`)
}
