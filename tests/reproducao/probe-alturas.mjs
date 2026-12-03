// Altura de cada seção, lado a lado: referência viva × reprodução publicada. Mostra onde a página desencontra.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const enderecos = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8'))
const rep = enderecos.find((e) => e.site === 'portfolio').endereco
const browser = await chromium.launch()

async function alturas(url, rotulo, seletor) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 })
  let frame = null
  for (let i = 0; i < 90 && !frame; i++) {
    frame = page.frames().find((f) => f.url().includes('site-generico.html') || f.url().includes('prototipo.html'))
    if (!frame) await page.waitForTimeout(500)
  }
  await page.waitForTimeout(2500)
  const linhas = await frame.evaluate((sel) => {
    const alvos = [...document.querySelectorAll(sel)]
    return alvos.map((el, i) => {
      const r = el.getBoundingClientRect()
      const filhos = [...el.querySelectorAll(':scope > * > *')].map((f) => `${((f.getAttribute('class') ?? '').split(' ')[1] || f.tagName.toLowerCase())}=${Math.round(f.getBoundingClientRect().height)}`)
      return `${String(i).padStart(2)} y=${Math.round(r.y + window.scrollY)} h=${Math.round(r.height)} | ${filhos.slice(0, 8).join(' ')}`
    })
  }, seletor)
  console.log('=== ' + rotulo + ' ===')
  console.log(linhas.join('\n'))
  await page.close()
}

await alturas('https://g3-api-hml.onrender.com/p/ana', 'VIVA (.section)', '.section')
await alturas('http://127.0.0.1:3333/p/' + rep, 'REPRODUÇÃO', ".site-renderer[data-estrutura='portfolio-profissional'] .site-renderer__secao")
await browser.close()
