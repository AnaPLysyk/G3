// Máscara visual do diff: vermelho = pixel que muda entre referência viva e reprodução.
import { PNG } from 'pngjs'
import { readFileSync, writeFileSync } from 'node:fs'

const SAIDA = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') + 'capturas/'
const par = process.argv[2] || 'portfolio-s2'
const ref = PNG.sync.read(readFileSync(`${SAIDA}ref-${par}.png`))
const rep = PNG.sync.read(readFileSync(`${SAIDA}rep-${par}.png`))
const largura = Math.min(ref.width, rep.width)
const altura = Math.min(ref.height, rep.height)
const saida = new PNG({ width: largura, height: altura })
let diferentes = 0
const linhas = new Array(altura).fill(0)
for (let y = 0; y < altura; y++) {
  for (let x = 0; x < largura; x++) {
    const p = (y * ref.width + x) * 4
    const q = (y * rep.width + x) * 4
    const soma = Math.abs(ref.data[p] - rep.data[q]) + Math.abs(ref.data[p + 1] - rep.data[q + 1]) + Math.abs(ref.data[p + 2] - rep.data[q + 2])
    const i = (y * largura + x) * 4
    if (soma > 60) {
      diferentes++
      linhas[y]++
      saida.data[i] = 255; saida.data[i + 1] = 40; saida.data[i + 2] = 40; saida.data[i + 3] = 255
    } else {
      const g = Math.round((ref.data[p] + ref.data[p + 1] + ref.data[p + 2]) / 6) + 60
      saida.data[i] = g; saida.data[i + 1] = g; saida.data[i + 2] = g; saida.data[i + 3] = 255
    }
  }
}
writeFileSync(`${SAIDA}mascara-${par}.png`, PNG.sync.write(saida))
const mais = linhas.map((n, y) => [y, n]).filter(([, n]) => n > largura * 0.02)
console.log(`${par}: ${+(100 * diferentes / (largura * altura)).toFixed(2)}% — faixas com >2% da linha: ${mais.length ? mais.map(([y, n]) => `${y}(${Math.round(100 * n / largura)}%)`).join(' ') : 'nenhuma'}`)
