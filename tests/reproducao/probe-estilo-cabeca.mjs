// Estilo computado do cabeçalho vivo: fundo, borda, blur, posição e inset lateral.
import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('https://g3-api-hml.onrender.com/p/ana', { waitUntil: 'domcontentloaded', timeout: 120000 })
let frame = null
for (let i = 0; i < 90 && !frame; i++) {
  frame = page.frames().find((f) => f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await page.waitForTimeout(2000)
const lidos = await frame.evaluate(async () => {
  const cab = document.querySelector('header')
  const c = getComputedStyle(cab)
  const antes = `pos=${c.position} bg=${c.backgroundColor} borda=${c.borderBottomWidth} ${c.borderBottomColor} blur=${c.backdropFilter} pad=${c.paddingInlineStart}/${c.paddingInlineEnd} sombra=${c.boxShadow.slice(0, 60)}`
  window.scrollTo(0, 1200)
  await new Promise((r) => setTimeout(r, 600))
  const c2 = getComputedStyle(cab)
  const depois = `apos-scroll bg=${c2.backgroundColor} blur=${c2.backdropFilter} borda=${c2.borderBottomWidth} sombra=${c2.boxShadow.slice(0, 60)} y=${Math.round(cab.getBoundingClientRect().y)}`
  const nav = document.querySelector('nav')
  const nc = getComputedStyle(nav)
  return `${antes}\n${depois}\nnav gap=${nc.gap} fs=${nc.fontSize} fw=${nc.fontWeight} cor=${nc.color}`
})
console.log(lidos)
await browser.close()
