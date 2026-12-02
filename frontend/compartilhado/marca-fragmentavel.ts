// Marca fragmentável: pega um logotipo (imagem com fundo transparente), divide em triângulos e anima
// abertura (fragmentos se aproximam e formam a marca), ruptura periódica, reconstrução e repulsão do cursor.
// Em repouso a imagem inteira é desenhada, então a silhueta original nunca se perde.

export interface ConfigDaMarca {
  abertura: boolean // toca a sequência de formação ao entrar na tela
  repulsao: boolean // fragmentos fogem do cursor
  forca: number // 0 a 100
  raio: number // 40 a 300 px
  ruptura: boolean // a marca se rompe e se reconstrói de tempos em tempos
}

export const MARCA_PADRAO: ConfigDaMarca = { abertura: true, repulsao: true, forca: 70, raio: 125, ruptura: true }

export function normalizarMarca(valor: unknown): ConfigDaMarca {
  const v = (valor && typeof valor === 'object' ? valor : {}) as Partial<Record<keyof ConfigDaMarca, unknown>>
  const num = (x: unknown, a: number, b: number, p: number) => Math.max(a, Math.min(b, typeof x === 'number' && Number.isFinite(x) ? x : p))
  return {
    abertura: v.abertura !== false,
    repulsao: v.repulsao !== false,
    forca: num(v.forca, 0, 100, MARCA_PADRAO.forca),
    raio: Math.round(num(v.raio, 40, 300, MARCA_PADRAO.raio)),
    ruptura: v.ruptura !== false,
  }
}

interface Triangulo {
  p: [number, number, number, number, number, number]
  x: number; y: number // centro, em pixels da imagem original
  dx: number; dy: number; vx: number; vy: number
  giro: number; rank: number; dist: number
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const suave = (x: number) => { x = limitar(x, 0, 1); return x * x * (3 - 2 * x) }

// Malha de triângulos em grade com vértices levemente deslocados (aparência de cacos), mantendo só os que cobrem a marca.
export function triangular(imagem: HTMLImageElement): Triangulo[] {
  const w = imagem.naturalWidth, h = imagem.naturalHeight
  const leitura = document.createElement('canvas')
  leitura.width = w; leitura.height = h
  const g = leitura.getContext('2d', { willReadFrequently: true })
  if (!g) return []
  g.drawImage(imagem, 0, 0)
  const alfa = g.getImageData(0, 0, w, h).data // lança erro se a imagem for de outra origem
  const opaco = (x: number, y: number) => alfa[(limitar(Math.round(y), 0, h - 1) * w + limitar(Math.round(x), 0, w - 1)) * 4 + 3] > 24

  let seed = 93
  const sorteio = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 }
  const passo = Math.max(w, h) / 46
  const colunas = Math.ceil(w / passo), linhas = Math.ceil(h / passo)
  const vertices: Array<Array<[number, number]>> = []
  for (let j = 0; j <= linhas; j++) {
    vertices[j] = []
    for (let i = 0; i <= colunas; i++) {
      const borda = i === 0 || j === 0 || i === colunas || j === linhas
      vertices[j][i] = [i * passo + (borda ? 0 : (sorteio() - 0.5) * passo * 0.6), j * passo + (borda ? 0 : (sorteio() - 0.5) * passo * 0.6)]
    }
  }
  const resultado: Triangulo[] = []
  const acrescentar = (a: [number, number], b: [number, number], c: [number, number]) => {
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3
    // Um triângulo entra se o centro ou algum vértice toca a marca: assim nenhuma borda fica sem cobertura.
    if (!(opaco(cx, cy) || opaco(a[0], a[1]) || opaco(b[0], b[1]) || opaco(c[0], c[1]))) return
    resultado.push({ p: [a[0], a[1], b[0], b[1], c[0], c[1]], x: cx, y: cy, dx: 0, dy: 0, vx: 0, vy: 0, giro: (sorteio() - 0.5) * 2.8, rank: sorteio(), dist: 0.5 + sorteio() * 0.8 })
  }
  for (let j = 0; j < linhas; j++) {
    for (let i = 0; i < colunas; i++) {
      const a = vertices[j][i], b = vertices[j][i + 1], c = vertices[j + 1][i], d = vertices[j + 1][i + 1]
      if ((i + j) % 2 === 0) { acrescentar(a, b, c); acrescentar(b, d, c) } else { acrescentar(a, b, d); acrescentar(a, d, c) }
    }
  }
  return resultado
}

export interface ControleDaMarca {
  reconstruir: () => void
  alternarPausa: () => boolean // devolve true se ficou pausado
  parar: () => void
}

export function iniciarMarca(canvas: HTMLCanvasElement, imagem: HTMLImageElement, config: ConfigDaMarca, semMovimento: boolean): ControleDaMarca | null {
  const g = canvas.getContext('2d')
  if (!g || !imagem.naturalWidth) return null
  let malha: Triangulo[]
  try { malha = triangular(imagem) } catch { return null }

  const escala = () => canvas.clientWidth / imagem.naturalWidth
  let tempo = semMovimento || !config.abertura ? 6 : 0
  let pausado = semMovimento, visivel = false, quadro = 0, ultimo = 0
  let cursor = { x: -9999, y: -9999, ativo: false }

  const medir = () => {
    // Até 2x: em telas de alta densidade (notebooks e celulares) as bordas da marca ficam nítidas, sem serrilhado.
    const d = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * d))
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * d))
    desenhar(0)
  }

  function desenhar(dt: number) {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (w < 2 || h < 2) return
    const d = canvas.width / w
    g!.setTransform(d, 0, 0, d, 0, 0)
    g!.imageSmoothingEnabled = true
    g!.imageSmoothingQuality = 'high'
    g!.clearRect(0, 0, w, h)
    const sc = escala()
    const caixa = canvas.getBoundingClientRect()
    const px = cursor.x - caixa.left, py = cursor.y - caixa.top
    const cx = w / 2, cy = h / 2
    const abertura = config.abertura && !semMovimento ? 1 - suave(tempo / 1.38) + Math.sin(Math.PI * suave((tempo - 1.35) / 1.5)) * 0.8 : 0
    const periodo = (((tempo - 4.2) % 10) + 10) % 10
    const ciclo = config.ruptura && !semMovimento && tempo > 4.2 ? Math.pow(Math.max(0, Math.sin(periodo / 10 * Math.PI)), 8) * 0.29 : 0
    const proximo = config.repulsao && cursor.ativo && px > -80 && px < w + 80 && py > -70 && py < h + 70
    const agitada = abertura > 0.003 || ciclo > 0.018 || proximo || malha.some((f) => Math.hypot(f.dx, f.dy) > 1.1)
    if (!agitada) { g!.drawImage(imagem, 0, 0, w, h); return }

    const forcaCursor = (config.forca / 70) * 1250, raio = config.raio
    for (const f of malha) {
      const xx = f.x * sc, yy = f.y * sc
      const ex = xx - cx, ey = yy - cy, dist = Math.hypot(ex, ey) || 1
      const empurrao = abertura * f.dist + (f.rank < 0.23 ? ciclo * f.dist : 0)
      const alvoX = ex / dist * empurrao * w * 0.37, alvoY = ey / dist * empurrao * h * 0.3
      const rx = xx + f.dx - px, ry = yy + f.dy - py, dd = Math.hypot(rx, ry) || 1
      const repulsao = proximo && dd < raio ? Math.pow(1 - dd / raio, 1.6) * forcaCursor : 0
      if (dt) {
        // Mola em direção ao alvo + empurrão do cursor: os pedaços voltam sem solavancos.
        f.vx += (alvoX - f.dx) * 15 * dt + rx / dd * repulsao * dt
        f.vy += (alvoY - f.dy) * 15 * dt + ry / dd * repulsao * dt
        const amortecimento = Math.exp(-5.5 * dt)
        f.vx *= amortecimento; f.vy *= amortecimento
        f.dx += f.vx * dt; f.dy += f.vy * dt
      }
      g!.save()
      g!.translate(xx + f.dx, yy + f.dy)
      g!.rotate(f.giro * (empurrao + Math.min(0.15, Math.hypot(f.dx, f.dy) / 350)))
      g!.scale(sc, sc)
      g!.beginPath()
      for (let j = 0; j < 6; j += 2) {
        const x = (f.p[j] - f.x) * 1.025, y = (f.p[j + 1] - f.y) * 1.025
        j ? g!.lineTo(x, y) : g!.moveTo(x, y)
      }
      g!.closePath()
      g!.clip()
      g!.drawImage(imagem, -f.x, -f.y)
      g!.restore()
    }
  }

  const passo = (agora: number) => {
    quadro = 0
    if (pausado || document.hidden || !visivel) return
    const dt = ultimo ? Math.min(0.035, (agora - ultimo) / 1000) : 0.016
    ultimo = agora; tempo += dt
    desenhar(dt)
    quadro = requestAnimationFrame(passo)
  }
  const rodar = () => { if (!quadro && !pausado && visivel && !document.hidden) quadro = requestAnimationFrame(passo) }

  const aoMover = (e: PointerEvent) => { if (e.pointerType !== 'touch') cursor = { x: e.clientX, y: e.clientY, ativo: true } }
  const aoSair = () => { cursor.ativo = false }
  const aoMudarVisibilidade = () => { ultimo = 0; rodar() }
  const redimensionamento = new ResizeObserver(medir)
  const visibilidade = new IntersectionObserver((e) => {
    visivel = e[0].isIntersecting
    ultimo = 0
    if (visivel) { desenhar(0); rodar() }
  }, { rootMargin: '60px' })
  redimensionamento.observe(canvas)
  visibilidade.observe(canvas)
  window.addEventListener('pointermove', aoMover, { passive: true })
  window.addEventListener('blur', aoSair)
  document.addEventListener('visibilitychange', aoMudarVisibilidade)
  medir()

  return {
    reconstruir() {
      tempo = 0; ultimo = 0
      for (const f of malha) { f.dx = f.dy = f.vx = f.vy = 0 }
      pausado = false
      rodar()
    },
    alternarPausa() {
      pausado = !pausado
      if (pausado) { cancelAnimationFrame(quadro); quadro = 0 } else { ultimo = 0; rodar() }
      return pausado
    },
    parar() {
      if (quadro) cancelAnimationFrame(quadro)
      redimensionamento.disconnect(); visibilidade.disconnect()
      window.removeEventListener('pointermove', aoMover)
      window.removeEventListener('blur', aoSair)
      document.removeEventListener('visibilitychange', aoMudarVisibilidade)
    },
  }
}
