// Diff objetivo dos pares ref × rep: % de pixels com soma de canais diferente > 60.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

const SAIDA = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') + 'capturas/'
const arquivos = readdirSync(SAIDA).filter((nome) => nome.startsWith('rep-') && nome.endsWith('.png'))
const relatorio = []

for (const nome of arquivos.sort()) {
  const par = nome.replace(/^rep-/, 'ref-')
  let ref
  try { ref = PNG.sync.read(readFileSync(SAIDA + par)) } catch { relatorio.push({ par: nome, erro: 'sem referência' }); continue }
  const rep = PNG.sync.read(readFileSync(SAIDA + nome))
  const largura = Math.min(ref.width, rep.width)
  const altura = Math.min(ref.height, rep.height)
  let diferentes = 0
  let minX = largura, minY = altura, maxX = -1, maxY = -1
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const i = (y * ref.width + x) * 4
      const j = (y * rep.width + x) * 4
      const soma = Math.abs(ref.data[i] - rep.data[j]) + Math.abs(ref.data[i + 1] - rep.data[j + 1]) + Math.abs(ref.data[i + 2] - rep.data[j + 2])
      if (soma > 60) {
        diferentes++
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  const total = largura * altura
  relatorio.push({
    par: nome.replace(/^rep-|\.png$/g, ''),
    pct: +(100 * diferentes / total).toFixed(2),
    bbox: maxX >= 0 ? [minX, minY, maxX, maxY] : null,
    tamanho: [largura, altura],
  })
}

writeFileSync(SAIDA + '../diff-v2.json', JSON.stringify(relatorio, null, 2))
for (const item of relatorio) console.log(`${item.par}: ${item.pct ?? item.erro}% ${item.bbox ? JSON.stringify(item.bbox) : ''}`)