// Sonda de cascata: para elementos-chave da abertura do portfólio publicado, lista TODAS as regras
// que declaram a propriedade procurada, na ordem em que aparecem nas folhas de estilo carregadas.
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('.', import.meta.url))
const enderecos = JSON.parse(readFileSync(pasta + 'enderecos-v2.json', 'utf8'))
const rep = enderecos.find((e) => e.site === 'portfolio').endereco
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://127.0.0.1:3333/p/' + rep, { waitUntil: 'domcontentloaded', timeout: 90000 })
let frame = null
for (let i = 0; i < 60 && !frame; i++) {
  frame = page.frames().find((f) => f.url().includes('site-generico.html') || f.url().includes('prototipo.html'))
  if (!frame) await page.waitForTimeout(500)
}
await page.waitForTimeout(2000)

const alvo = process.argv[2] || 'secao'
const PROPRIEDADES = {
  secao: ['padding-top', 'padding-bottom', 'padding-block-start', 'min-height', 'display', 'justify-content'],
  meta: ['margin-top', 'padding-top', 'border-top', 'display'],
  raiz: ['font-size', 'font-family'],
  nav: ['font-size', 'padding-inline'],
  cartao: ['grid-column-start', 'grid-column-end', 'grid-row-start', 'display', 'width'],
}[alvo]

const ALVOS = {
  secao: ".site-renderer[data-estrutura='portfolio-profissional'] [data-apresentacao='abertura-de-portfolio']",
  meta: ".site-renderer[data-estrutura='portfolio-profissional'] [data-apresentacao='abertura-de-portfolio'] .site-componente--container",
  raiz: ".site-renderer[data-estrutura='portfolio-profissional']",
  nav: ".site-renderer[data-estrutura='portfolio-profissional'] .site-renderer__topo",
  cartao: ".site-renderer[data-estrutura='portfolio-profissional'] .site-renderer__secao:not([data-apresentacao]) .site-componente--cartao",
}

const saida = await frame.evaluate((opt) => {
  const sel = opt.sel
  const props = opt.props
  const el = document.querySelector(sel)
  if (!el) return { erro: 'elemento ausente', sel }
  const atributos = {}
  for (const a of el.attributes) atributos[a.name] = a.value
  const cs = getComputedStyle(el)
  const computed = Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)]))
  const regras = []
  const percorrer = (folhas, origem) => {
    for (const folha of folhas) {
      let cr = null
      try { cr = folha.cssRules } catch { continue }
      if (!cr) continue
      for (const regra of cr) {
        if (!regra.selectorText && regra.cssRules) {
          percorrer(regra.cssRules, origem + (regra.conditionText ? ` @${regra.conditionText}` : ''))
          continue
        }
        if (!regra.selectorText) continue
        let corresponde = false
        try { corresponde = el.matches(regra.selectorText) } catch { continue }
        if (!corresponde) continue
        const achadas = props.filter((p) => regra.style.getPropertyValue(p))
        if (!achadas.length) continue
        regras.push({
          folha: (folha.href || 'inline').split('/').pop(),
          camada: origem,
          seletor: regra.selectorText,
          decl: achadas.map((p) => `${p}: ${regra.style.getPropertyValue(p)}${regra.style.getPropertyPriority(p) ? ' !' : ''}`).join('; '),
        })
      }
    }
  }
  percorrer(document.styleSheets, '')
  return { tag: el.tagName, classe: el.className, atributos, computed, quantidade: regras.length, regras }
}, { sel: ALVOS[alvo], props: PROPRIEDADES })

console.log(JSON.stringify(saida, null, 2))
writeFileSync(pasta + `cascade-${alvo}.json`, JSON.stringify(saida, null, 2))
await browser.close()
