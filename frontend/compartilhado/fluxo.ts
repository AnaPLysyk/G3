// Camada de movimento que atravessa o site inteiro. Dois modos:
//  - "cascata": foto de abertura (ex.: mão e copo) + líquido contínuo desenhado em canvas, descendo até o fim da página;
//  - "midia": um GIF, imagem ou vídeo que acompanha toda a extensão do site sem reiniciar a cada seção.
// A imagem principal fica em `midia` do componente; aqui ficam só os ajustes.

export interface ConfigDoFluxo {
  ativo: boolean
  modo: 'cascata' | 'midia'
  // Velocidade em % (100 = normal). Vale para a cascata e para vídeos.
  velocidade: number
  // Alternativa estática usada com "reduzir movimento" ou pausa (vazia = primeiro quadro da mídia).
  imagemEstatica: string
  // ----- cascata -----
  // Textura do líquido que cai (imagem repetida na vertical).
  texturaLiquido: string
  // Linha (em unidades de uma foto com 600 de largura) em que a foto termina e a cascata continua.
  corte: number
  // Linha da foto em que começa a lista de bordas do líquido e as bordas esquerda/direita de cada linha (pares).
  limitesInicio: number
  limites: number[]
  gotas: boolean
  // Faz o líquido que já aparece na foto (dentro do copo e na saída dele) escorrer também, desde o começo.
  movimentoInterno: boolean
  // Onde esse líquido começa na foto (coluna e linha, em unidades de uma foto com 600 de largura).
  movimentoDesdeColuna: number
  movimentoDesdeLinha: number
  // ----- mídia -----
  posicaoHorizontal: number // 0 a 100 (% da largura da tela, centro da mídia)
  largura: number // 5 a 100 (% da largura da tela)
  opacidade: number // 0 a 100
  camada: 'fundo' | 'frente'
  comportamento: 'fixa' | 'acompanha'
  // Quanto a mídia se desloca com a rolagem e com o cursor (0 a 100).
  movimentoPorRolagem: number
  movimentoPorCursor: number
}

export function configDoFluxoPadrao(modo: ConfigDoFluxo['modo'] = 'midia'): ConfigDoFluxo {
  return {
    ativo: true,
    modo,
    velocidade: 100,
    imagemEstatica: '',
    texturaLiquido: '',
    corte: 426,
    limitesInicio: 360,
    limites: [],
    gotas: true,
    movimentoInterno: false,
    movimentoDesdeColuna: 0,
    movimentoDesdeLinha: 0,
    posicaoHorizontal: 50,
    largura: 30,
    opacidade: 100,
    camada: 'fundo',
    comportamento: 'acompanha',
    movimentoPorRolagem: 0,
    movimentoPorCursor: 0,
  }
}

export function fluxoNormalizado(config: Partial<ConfigDoFluxo> | undefined): ConfigDoFluxo {
  return { ...configDoFluxoPadrao(config?.modo), ...config }
}
