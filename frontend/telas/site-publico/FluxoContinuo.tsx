import { useEffect, useRef } from 'react'
import type { ConfigDoFluxo } from '../../compartilhado/fluxo'

// Cascata contínua: a foto de abertura (mão e copo) é desenhada como está até a linha de corte e, dali para baixo,
// o líquido continua em canvas 2D, com a textura se movendo para baixo, até passar do fim da tela.
// É imagem + canvas: não há simulação física em 3D.

const LARGURA_DA_FOTO = 600
const suave = (a: number, b: number, v: number) => {
  const q = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return q * q * (3 - 2 * q)
}

type Limites = { esquerda: number; direita: number }

function lerLimites(config: ConfigDoFluxo): (linha: number) => Limites {
  const pares = Math.floor(config.limites.length / 2)
  if (pares < 2) return () => ({ esquerda: 262, direita: 338 })
  return (linha) => {
    const k = Math.max(0, Math.min(pares - 2, linha - config.limitesInicio))
    const i = Math.floor(k)
    const f = k - i
    const a = config.limites
    return {
      esquerda: a[i * 2] + (a[(i + 1) * 2] - a[i * 2]) * f,
      direita: a[i * 2 + 1] + (a[(i + 1) * 2 + 1] - a[i * 2 + 1]) * f,
    }
  }
}

export function CascataContinua({ imagem, config, pausado }: { imagem: string; config: ConfigDoFluxo; pausado: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const pausadoRef = useRef(pausado)
  const repintar = useRef<() => void>(() => {})
  pausadoRef.current = pausado

  useEffect(() => { if (pausado) repintar.current() }, [pausado])

  useEffect(() => {
    const canvas = tela.current
    const ctx = canvas?.getContext('2d', { alpha: true })
    if (!canvas || !ctx) return
    const foto = new Image()
    const textura = new Image()
    const corte = config.corte
    const limitesDe = lerLimites(config)
    const velocidade = Math.max(0, config.velocidade) / 100
    let W = 0, H = 0, dpr = 1, t = 0, ultimo = 0, quadro = 0, carregadas = 0, vivo = true
    // Se o aparelho for lento, as fatias ficam mais grossas (nunca voltam a ficar finas): a cascata continua fluida.
    let grossura = 3, tempoMedioDoQuadro = 16

    const movimento = (tempo: number) => ({
      angulo: 0.004 * Math.sin(tempo * 0.66) + 0.003 * Math.sin(tempo * 0.31),
      dy: 0.75 * Math.sin(tempo * 0.65),
      dx: -5 + 0.55 * Math.sin(tempo * 0.49),
    })

    // A foto e a continuação dividem o mesmo ponto de giro, por isso a geometria usa as mesmas coordenadas.
    function geometria(a: number, sx: number, tempo: number, m: ReturnType<typeof movimento>) {
      const b = limitesDe(Math.min(a, corte + 54))
      const larguraOriginal = b.direita - b.esquerda + 2
      const centroOriginal = (b.esquerda + b.direita) / 2
      const f = suave(corte, corte + 184, a)
      const percurso = Math.max(0, a - (corte + 34))
      const onda = suave(corte + 19, corte + 194, a)
      const centro = (W / 2) / sx - m.dx + (a - 105) * Math.tan(m.angulo)
      const deriva = onda * (3.2 * Math.sin(percurso * 0.009 - tempo * 1.3) + 1.5 * Math.sin(percurso * 0.025 - tempo * 2) + 9 * suave(corte + 150, corte + 700, a) * Math.sin(percurso * 0.0042 - tempo * 0.55))
      const afinar = 1 - 0.42 * suave(corte + 80, corte + 1600, a)
      // Líquido grosso não vira fio: a largura nunca fica menor que uma fração da tela (em unidades da foto).
      const minimo = Math.min(W * 0.14, 76) / sx
      // Ondas de espessura que descem com a corrente: a fita incha e afina devagar, como líquido de verdade.
      const pulsos = 1 + 0.07 * Math.sin(percurso * 0.011 - tempo * 2.1) + 0.04 * Math.sin(percurso * 0.029 - tempo * 3.3)
      const pescoco = Math.max(44 * afinar * pulsos, minimo * pulsos) + 1.2 * Math.sin(percurso * 0.043 - tempo * 2.7)
      return { c: centroOriginal * (1 - f) + (centro + deriva) * f, w: larguraOriginal * (1 - f) + pescoco * f }
    }

    // Textura repetível na vertical: o fim se mistura com o começo, então não há emenda quando ela corre sem parar.
    let ciclica: HTMLCanvasElement | null = null
    let alturaDoCiclo = 0
    function prepararTextura() {
      const tw = textura.naturalWidth, th = textura.naturalHeight
      const sobra = Math.floor(th * 0.35)
      alturaDoCiclo = th - sobra
      const una = document.createElement('canvas'); una.width = tw; una.height = alturaDoCiclo
      const gu = una.getContext('2d')!
      gu.drawImage(textura, 0, 0, tw, alturaDoCiclo, 0, 0, tw, alturaDoCiclo)
      const ponta = document.createElement('canvas'); ponta.width = tw; ponta.height = sobra
      const gp = ponta.getContext('2d')!
      gp.drawImage(textura, 0, alturaDoCiclo, tw, sobra, 0, 0, tw, sobra)
      gp.globalCompositeOperation = 'destination-in'
      const degrade = gp.createLinearGradient(0, 0, 0, sobra)
      degrade.addColorStop(0, 'rgba(0,0,0,1)'); degrade.addColorStop(1, 'rgba(0,0,0,0)')
      gp.fillStyle = degrade; gp.fillRect(0, 0, tw, sobra)
      gu.drawImage(ponta, 0, 0)
      const dupla = document.createElement('canvas'); dupla.width = tw; dupla.height = alturaDoCiclo * 2
      const gd = dupla.getContext('2d')!
      gd.drawImage(una, 0, 0); gd.drawImage(una, 0, alturaDoCiclo)
      // Desfoque leve, feito uma única vez: tira os riscos duros e retos da foto e deixa o brilho de líquido espesso.
      const suavizada = document.createElement('canvas'); suavizada.width = dupla.width; suavizada.height = dupla.height
      const gs = suavizada.getContext('2d')!
      if ('filter' in gs) gs.filter = `blur(${Math.max(1.2, tw / 90).toFixed(1)}px)`
      gs.drawImage(dupla, 0, 0)
      ciclica = suavizada
    }

    // Do fim da zona da foto para baixo: uma única fita recortada (sem fatias), com a textura correndo por dentro,
    // brilhos que descem e borda escura para dar volume. Entra com transparência crescente sobre a foto.
    const ENTRADA = 0, ENTRADA_FIM = 22
    function pintarFita(yA: number, yB: number, tempo: number, sx: number, m: ReturnType<typeof movimento>) {
      if (!ciclica || yB - yA < 8) return
      const passo = 6
      const Y: number[] = [], C: number[] = [], Lg: number[] = [], Rg: number[] = []
      for (let a = yA; a <= yB + passo; a += passo) {
        const g = geometria(a, sx, tempo, m)
        Y.push(a); C.push(g.c); Lg.push(g.c - g.w / 2); Rg.push(g.c + g.w / 2)
      }
      const n = Y.length
      const caminho = new Path2D()
      caminho.moveTo(Lg[0], Y[0])
      for (let i = 1; i < n; i++) caminho.lineTo(Lg[i], Y[i])
      for (let i = n - 1; i >= 0; i--) caminho.lineTo(Rg[i], Y[i])
      caminho.closePath()
      const entrada = (y: number) => suave(corte + ENTRADA, corte + ENTRADA_FIM, y)
      const larguraBase = Math.max(...Rg.map((r, i) => r - Lg[i])) * 1.1
      ctx!.save()
      ctx!.imageSmoothingQuality = 'high'
      ctx!.clip(caminho)
      // Textura em blocos curtos que seguem o centro da fita: sem fatias de 1 pixel e sem degraus visíveis.
      const bloco = 24, ksv = 1.15
      const centroEm = (y: number) => {
        const posicao = Math.max(0, Math.min(n - 1.001, (y - yA) / passo))
        const i = Math.floor(posicao)
        return C[i] + (C[i + 1] - C[i]) * (posicao - i)
      }
      for (let y = yA; y < yB; ) {
        const h = y < corte + ENTRADA_FIM ? 4 : bloco
        // Lê a partir da metade da textura dupla: as bordas desfocadas dela nunca aparecem.
        const origem = ((((y * ksv - tempo * 64) % alturaDoCiclo) + alturaDoCiclo) % alturaDoCiclo) + alturaDoCiclo * 0.5
        // Cada bloco é inclinado para acompanhar a curva da fita: sem degraus de lado nas descidas diagonais.
        const inclinacao = (centroEm(y + h) - centroEm(y)) / h
        ctx!.save()
        ctx!.translate(centroEm(y), y)
        ctx!.transform(1, 0, inclinacao, 1, 0, 0)
        ctx!.globalAlpha = entrada(y + h / 2)
        ctx!.fillStyle = '#3a0820'
        ctx!.fillRect(-larguraBase / 2, 0, larguraBase, h + 0.6)
        ctx!.drawImage(ciclica, 0, origem, ciclica.width, h * ksv + 0.7, -larguraBase / 2, 0, larguraBase, h + 0.6)
        ctx!.restore()
        y += h
      }
      ctx!.globalAlpha = 1
      // Degradê vertical com a mesma entrada suave; os stops fazem os brilhos correrem para baixo.
      const faixa = (corrente: (y: number) => number, rgb: string) => {
        const g = ctx!.createLinearGradient(0, yA, 0, yB)
        const total = yB - yA
        const paradas = Math.max(2, Math.ceil(total / 60))
        for (let i = 0; i <= paradas; i++) {
          const y = yA + (total * i) / paradas
          g.addColorStop(i / paradas, `rgba(${rgb},${(corrente(y) * entrada(y)).toFixed(3)})`)
        }
        return g
      }
      const linha = (xs: number[], deslocamento: (i: number) => number) => {
        ctx!.beginPath()
        for (let i = 0; i < n; i++) { const x = xs[i] + deslocamento(i); if (i) ctx!.lineTo(x, Y[i]); else ctx!.moveTo(x, Y[i]) }
      }
      ctx!.lineJoin = 'round'
      ctx!.lineCap = 'round'
      // Borda escura: o centro parece mais cheio que as pontas.
      ctx!.strokeStyle = faixa(() => 0.62, '20,0,10'); ctx!.lineWidth = 9
      linha(Lg, () => 0); ctx!.stroke()
      linha(Rg, () => 0); ctx!.stroke()
      // Brilho de luz da esquerda na borda.
      ctx!.strokeStyle = faixa((y) => 0.05 + 0.07 * Math.sin(y * 0.02 - tempo * 2.6), '255,175,205'); ctx!.lineWidth = 1.6
      linha(Lg, () => 3.2); ctx!.stroke()
      // Reflexos largos e suaves que serpenteiam e aparecem só de passagem (brilho que desce), sem formar trilhos.
      for (let k = 0; k < 2; k++) {
        const lado = k ? 0.22 : -0.2
        const passagem = (y: number) => Math.max(0, Math.sin(y * 0.011 - tempo * (2.4 + k * 0.7) + k * 2.3)) ** 3
        const desloc = (i: number) => (Rg[i] - Lg[i]) * (lado + 0.16 * Math.sin(Y[i] * 0.019 + tempo * 0.9 + k * 2) + 0.07 * Math.sin(Y[i] * 0.047 - tempo * 1.4))
        ctx!.strokeStyle = faixa((y) => 0.1 * passagem(y), '255,185,210'); ctx!.lineWidth = 12
        linha(C, desloc); ctx!.stroke()
        ctx!.strokeStyle = faixa((y) => 0.2 * passagem(y), '255,215,230'); ctx!.lineWidth = 3.4
        linha(C, desloc); ctx!.stroke()
      }
      ctx!.restore()
    }

    function gota(x: number, y: number, rx: number, ry: number, angulo: number, alpha: number) {
      ctx!.save()
      ctx!.translate(x, y)
      ctx!.rotate(angulo)
      ctx!.globalAlpha = alpha
      const g = ctx!.createRadialGradient(-rx * 0.32, -ry * 0.42, 0, 0, 0, Math.max(rx, ry) * 1.12)
      g.addColorStop(0, '#f7cbd5'); g.addColorStop(0.12, '#ce7593'); g.addColorStop(0.32, '#9b2b54'); g.addColorStop(0.61, '#590c2a'); g.addColorStop(1, '#250316')
      ctx!.fillStyle = g
      ctx!.beginPath()
      ctx!.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      ctx!.fill()
      ctx!.restore()
    }

    // ----- Líquido da própria foto escorrendo -----
    // Máscara do líquido (cor escura e avermelhada, a partir de onde o líquido começa), fechada para incluir os reflexos.
    // A cada quadro, duas cópias da foto deslizam pela direção da corrente e se alternam (soma dos pesos = 1, sem emenda);
    // só a parte dentro da máscara é mostrada. O resultado é desenhado por cima da foto parada.
    let camada: HTMLCanvasElement | null = null
    let mascara: HTMLCanvasElement | null = null
    // Só o líquido da foto (o resto fica transparente): o que desliza nunca traz a borda do copo junto.
    let soLiquido: HTMLCanvasElement | null = null
    function prepararMovimento() {
      if (!config.movimentoInterno) return
      const nw = foto.naturalWidth, nh = Math.round((corte * nw) / LARGURA_DA_FOTO)
      const escala = nw / LARGURA_DA_FOTO
      const nova = () => { const c = document.createElement('canvas'); c.width = nw; c.height = nh; return c }
      const origem = nova(); const go = origem.getContext('2d', { willReadFrequently: true })!
      go.drawImage(foto, 0, 0, nw, nh, 0, 0, nw, nh)
      const dados = go.getImageData(0, 0, nw, nh)
      const d = dados.data
      const linha0 = config.movimentoDesdeLinha * escala, coluna0 = config.movimentoDesdeColuna * escala
      for (let y = 0; y < nh; y++) {
        for (let x = 0; x < nw; x++) {
          const i = (y * nw + x) * 4
          const r = d[i], g = d[i + 1], b = d[i + 2]
          const brilho = 0.3 * r + 0.59 * g + 0.11 * b
          const liquido = y >= linha0 && x >= coluna0 && d[i + 3] > 200 && r > g + 10 && brilho < 120
          d[i] = d[i + 1] = d[i + 2] = 255
          d[i + 3] = liquido ? 255 : 0
        }
      }
      go.putImageData(dados, 0, 0)
      const m = nova(); const gm = m.getContext('2d', { willReadFrequently: true })!
      gm.drawImage(origem, 0, 0)
      // Fechamento (dilata e erode) para os reflexos claros ficarem dentro do líquido; sem suporte a filtro, usa a máscara crua.
      if ('filter' in gm) {
        const passar = (raio: number, limiar: number) => {
          const t = nova(); const gt = t.getContext('2d', { willReadFrequently: true })!
          gt.filter = `blur(${raio}px)`; gt.drawImage(m, 0, 0); gt.filter = 'none'
          const im = gt.getImageData(0, 0, nw, nh); const p = im.data
          for (let i = 3; i < p.length; i += 4) p[i] = p[i] > limiar ? 255 : 0
          gm.clearRect(0, 0, nw, nh); gm.putImageData(im, 0, 0)
        }
        passar(Math.max(4, nw / 90), 20)
        passar(Math.max(4, nw / 90), 235)
        // Borda suave, para o trecho em movimento se misturar com a foto parada.
        const t = nova(); const gt = t.getContext('2d')!
        gt.filter = `blur(${Math.max(1.5, nw / 400)}px)`; gt.drawImage(m, 0, 0)
        gm.clearRect(0, 0, nw, nh); gm.drawImage(t, 0, 0)
      }
      mascara = m
      const so = nova(); const gs = so.getContext('2d')!
      gs.drawImage(foto, 0, 0, nw, nh, 0, 0, nw, nh)
      gs.globalCompositeOperation = 'destination-in'
      gs.drawImage(m, 0, 0)
      soLiquido = so
      camada = nova()
    }

    function atualizarCamada(tempo: number) {
      if (!camada || !mascara || !soLiquido) return
      const nw = camada.width, nh = camada.height
      const g = camada.getContext('2d')!
      const ciclo = nw / 12 // alcance do deslize antes de reiniciar
      const fase = (((tempo * 38 * (nw / 936)) % ciclo) + ciclo) % ciclo
      const peso = Math.sin((Math.PI * fase) / ciclo) ** 2
      const direcao = [0.42, 0.91]
      g.globalCompositeOperation = 'source-over'
      g.clearRect(0, 0, nw, nh)
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = peso
      g.drawImage(soLiquido, 0, 0, nw, nh, direcao[0] * fase, direcao[1] * fase, nw, nh)
      const outra = (fase + ciclo / 2) % ciclo
      g.globalAlpha = 1 - peso
      g.drawImage(soLiquido, 0, 0, nw, nh, direcao[0] * outra, direcao[1] * outra, nw, nh)
      g.globalAlpha = 1
      g.globalCompositeOperation = 'destination-in'
      g.drawImage(mascara, 0, 0)
      g.globalCompositeOperation = 'source-over'
    }

    function pintar(tempo: number) {
      if (carregadas < 2 || !W) return
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx!.clearRect(0, 0, W, H)
      const celular = W <= 800
      const sx = celular ? (W / LARGURA_DA_FOTO) * 1.2 : Math.min(W / LARGURA_DA_FOTO, 2.65)
      const topo = celular ? 46 : 0
      const rolagem = window.scrollY
      const m = movimento(tempo)
      const iw = foto.naturalWidth / LARGURA_DA_FOTO
      const ih = iw
      ctx!.save()
      ctx!.translate(sx * (35 + m.dx), topo - rolagem + sx * (105 + m.dy))
      ctx!.rotate(m.angulo)
      ctx!.scale(sx, sx)
      ctx!.translate(-35, -105)
      if (rolagem < topo + (corte + 10) * sx) {
        ctx!.drawImage(foto, 0, 0, foto.naturalWidth, corte * ih, 0, 0, LARGURA_DA_FOTO, corte)
        if (camada) { atualizarCamada(tempo); ctx!.drawImage(camada, 0, 0, camada.width, camada.height, 0, 0, LARGURA_DA_FOTO, corte) }
      }
      // Fatias de 1 pixel perto da foto (onde as duas imagens se misturam) e de 3 pixels no resto: menos chamadas de desenho por quadro.
      const passo = 1 / (dpr * sx)
      const passoGrosso = grossura * passo
      const minY = Math.max(corte, Math.floor((rolagem - topo) / sx - 35))
      const maxY = (rolagem + H - topo) / sx + 35
      const fimDaFoto = corte + 26
      for (let a = minY; a < Math.min(maxY, fimDaFoto); a += a < corte + 26 ? passo : passoGrosso) {
        const fatia = a < corte + 26 ? passo : passoGrosso
        const g = geometria(a, sx, tempo, m)
        const x = g.c - g.w / 2
        const mistura = suave(corte, corte + 20, a)
        const origemY = Math.min(corte + 3, a)
        const b = limitesDe(origemY)
        const larguraDaFatia = b.direita - b.esquerda + 2
        // Só a fatia da foto, esmaecendo: a fita (pintarFita) assume o líquido a partir daqui.
        if (mistura < 0.999) {
          ctx!.globalAlpha = 1 - mistura
          ctx!.drawImage(foto, (b.esquerda - 1) * iw, origemY * ih, larguraDaFatia * iw, Math.max(0.8, passo * ih), x, a, g.w, fatia + 0.06)
        }
      }
      ctx!.globalAlpha = 1
      pintarFita(Math.max(minY, corte + ENTRADA), maxY, tempo, sx, m)
      if (config.gotas) {
        for (let i = 0; i < 18; i++) {
          const idade = (tempo * 0.27 + i * 0.193) % 1
          const periodo = 650
          const origem = corte - 36 + (i % 6) * 34
          const deslocamento = i > 7 ? Math.floor(Math.max(0, rolagem / sx - (corte - 26)) / periodo) * periodo : 0
          const a = origem + deslocamento + 80 * idade + 270 * idade * idade
          if (a < minY - 60 || a > maxY + 60) continue
          const g = geometria(a, sx, tempo, m)
          const lado = i % 2 ? 1 : -1
          const r = 1 + (i % 4) * 0.52
          const alpha = suave(0, 0.14, idade) * (1 - suave(0.83, 1, idade)) * 0.7
          gota(g.c + lado * (g.w * 0.55 + 7 + 22 * idade), a, r, r * (1.15 + idade * 0.8), lado * 0.08, alpha)
        }
      }
      ctx!.restore()
    }

    function medir() {
      W = window.innerWidth
      H = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, W <= 800 ? 1.25 : 1.5)
      canvas!.width = Math.round(W * dpr)
      canvas!.height = Math.round(H * dpr)
      pintar(t)
    }
    repintar.current = () => pintar(t)

    function laco(agora: number) {
      if (!vivo) return
      // Aba oculta ou pausa: o tempo para e nada é redesenhado (só a rolagem repinta).
      if (!pausadoRef.current && !document.hidden) {
        const decorrido = agora - (ultimo || agora)
        tempoMedioDoQuadro = tempoMedioDoQuadro * 0.95 + Math.min(200, decorrido) * 0.05
        if (tempoMedioDoQuadro > 40 && grossura < 10) grossura = 10
        else if (tempoMedioDoQuadro > 28 && grossura < 6) grossura = 6
        t += (Math.min(40, decorrido) / 1000) * velocidade
        pintar(t)
      }
      ultimo = agora
      quadro = requestAnimationFrame(laco)
    }

    const aoCarregar = () => { carregadas += 1; if (carregadas === 2) { try { prepararMovimento() } catch { camada = null }; try { prepararTextura() } catch { ciclica = null } medir(); quadro = requestAnimationFrame(laco) } }
    foto.onload = aoCarregar
    textura.onload = aoCarregar
    foto.src = imagem
    textura.src = config.texturaLiquido
    const aoRolar = () => pintar(t)
    window.addEventListener('resize', medir)
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => {
      vivo = false
      cancelAnimationFrame(quadro)
      window.removeEventListener('resize', medir)
      window.removeEventListener('scroll', aoRolar)
      repintar.current = () => {}
    }
  }, [imagem, config.texturaLiquido, config.corte, config.limites, config.limitesInicio, config.gotas, config.velocidade, config.movimentoInterno, config.movimentoDesdeColuna, config.movimentoDesdeLinha])

  return <canvas ref={tela} className="site-fluxo-cascata" aria-hidden="true" />
}

const EH_VIDEO = /\.(mp4|webm)(\?.*)?$/i

// Mídia (GIF, imagem ou vídeo) que atravessa as seções sem reiniciar: fica numa camada única da página.
export function CamadaDeMidia({ midia, config, pausado, semMovimento }: { midia: string; config: ConfigDoFluxo; pausado: boolean; semMovimento: boolean }) {
  const camada = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const parado = pausado || semMovimento
  const estatica = config.imagemEstatica || ''
  const ehVideo = EH_VIDEO.test(midia)

  useEffect(() => {
    const el = video.current
    if (!el) return
    el.playbackRate = Math.max(0.1, Math.min(4, config.velocidade / 100))
    if (parado) el.pause()
    else void el.play().catch(() => {})
  }, [parado, config.velocidade])

  useEffect(() => {
    const el = camada.current
    if (!el || parado || (!config.movimentoPorRolagem && !config.movimentoPorCursor)) return
    let cursorX = 0, cursorY = 0, quadro = 0
    const atualizar = () => {
      quadro = 0
      const y = -window.scrollY * (config.movimentoPorRolagem / 100) * 0.4 + cursorY
      el.style.setProperty('--fluxo-dx', `${cursorX.toFixed(1)}px`)
      el.style.setProperty('--fluxo-dy', `${y.toFixed(1)}px`)
    }
    const agendar = () => { if (!quadro) quadro = requestAnimationFrame(atualizar) }
    const aoMoverCursor = (e: PointerEvent) => {
      const forca = config.movimentoPorCursor / 100
      cursorX = (e.clientX / window.innerWidth - 0.5) * 60 * forca
      cursorY = (e.clientY / window.innerHeight - 0.5) * 40 * forca
      agendar()
    }
    atualizar()
    window.addEventListener('scroll', agendar, { passive: true })
    window.addEventListener('pointermove', aoMoverCursor, { passive: true })
    return () => {
      cancelAnimationFrame(quadro)
      window.removeEventListener('scroll', agendar)
      window.removeEventListener('pointermove', aoMoverCursor)
      el.style.removeProperty('--fluxo-dx')
      el.style.removeProperty('--fluxo-dy')
    }
  }, [parado, config.movimentoPorRolagem, config.movimentoPorCursor])

  // Pausado sem alternativa estática: a camada some em vez de continuar se mexendo.
  const escondida = parado && !ehVideo && !estatica
  return (
    <div
      ref={camada}
      className="site-fluxo-midia"
      data-camada={config.camada}
      data-comportamento={config.comportamento}
      aria-hidden="true"
      style={{
        left: `${config.posicaoHorizontal}%`,
        width: `${config.largura}%`,
        opacity: escondida ? 0 : config.opacidade / 100,
      }}
    >
      {ehVideo
        ? <video ref={video} src={midia} autoPlay={!parado} muted loop playsInline preload="metadata" poster={estatica || undefined} />
        : <img src={parado && estatica ? estatica : midia} alt="" loading="lazy" decoding="async" />}
    </div>
  )
}
