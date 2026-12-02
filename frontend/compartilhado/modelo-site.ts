import {
  ESTILOS_INICIAIS,
  FONTES_EXTRAS,
  PALETAS_EXTRAS,
  PARES_DE_FONTE,
  ehPaletaEscura,
  misturarCores,
  parDeFonte,
  type CaixaDeTexto,
  type DivisorDeSecao,
  type EscalaDeTexto,
  type EstiloDosBotoes,
  type EstiloDosCards,
  type EstiloInicial,
  type PaletaDeCores,
  type VarianteDoCabecalho,
  type VarianteDoHero,
  type VarianteDoRodape,
} from './opcoes-de-design'

export const TIPOS_DE_SITE = [
  'portfolio',
  'produto',
  'cardapio',
  'loja',
  'software',
  'apresentacao',
  'projeto',
  'servicos',
  'institucional',
  'branco',
] as const

export type TipoDeSite = (typeof TIPOS_DE_SITE)[number]

export const TIPOS_DE_COMPONENTE = [
  'titulo',
  'texto',
  'imagem',
  'gif',
  'video',
  'botao',
  'link',
  'icone',
  'forma',
  'cartao',
  'container',
  'colunas',
  'grade',
  'galeria',
  'carrossel',
  'tabela',
  'grafico',
  'lista',
  'divisor',
  'formulario',
  'produto',
  'preco',
  'catalogo',
  'projeto',
  'experiencia',
  'linha-do-tempo',
  'contato',
  'depoimento',
  'equipe',
  'mapa',
  'cta-fixo',
  'planos',
  'faq',
  'indicadores',
] as const

export type TipoDeComponente = (typeof TIPOS_DE_COMPONENTE)[number]
export type TipoDeFundo =
  | 'solido' | 'degrade' | 'degrade-radial' | 'imagem' | 'gif' | 'video'
  | 'textura' | 'padrao' | 'estrelas' | 'animado'
  | 'malha' | 'pontos' | 'grade' | 'ondas' | 'papel' | 'granulado' | 'aurora' | 'mesh'
export type IntensidadeDaSombra = 'nenhuma' | 'suave' | 'forte'
export type Composicao = 'editorial' | 'centralizada' | 'dividida' | 'panoramica' | 'minimalista' | 'grade'
export type FormatoDeLista = 'grade' | 'lista' | 'destaque' | 'carrossel'
export type AnimacaoDeEntrada = 'nenhuma' | 'suave' | 'deslizar' | 'zoom'
export type EfeitoAoPassar = 'nenhum' | 'elevar' | 'ampliar' | 'brilho'
export type ChaveDeFonte = 'sans' | 'serif' | 'arredondada' | 'moderna' | 'condensada' | 'mono' | (typeof FONTES_EXTRAS)[number]['chave']
export type { CaixaDeTexto, DivisorDeSecao, EscalaDeTexto, EstiloDosBotoes, EstiloDosCards, VarianteDoCabecalho, VarianteDoHero, VarianteDoRodape }

// Só fontes já instaladas nos aparelhos: nada de licença nem de download externo.
export const FONTES_DO_SITE: ReadonlyArray<{ chave: ChaveDeFonte; rotulo: string; css: string }> = [
  { chave: 'sans', rotulo: 'Sem serifa', css: 'Inter, "Segoe UI", Arial, sans-serif' },
  { chave: 'serif', rotulo: 'Serifada elegante', css: 'Georgia, "Times New Roman", serif' },
  { chave: 'arredondada', rotulo: 'Arredondada', css: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif' },
  { chave: 'moderna', rotulo: 'Moderna', css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { chave: 'condensada', rotulo: 'Condensada', css: '"Arial Narrow", "Roboto Condensed", Arial, sans-serif' },
  { chave: 'mono', rotulo: 'Monoespaçada', css: 'ui-monospace, "Cascadia Code", Consolas, monospace' },
  ...FONTES_EXTRAS,
]

// Valores antigos ('Inter, Arial, sans-serif', 'serif') continuam válidos.
export function chaveDeFonte(valor: unknown): ChaveDeFonte {
  if (typeof valor !== 'string') return 'sans'
  const achada = FONTES_DO_SITE.find((fonte) => fonte.chave === valor)
  if (achada) return achada.chave
  return 'sans'
}

export function familiaDaFonte(valor: unknown) {
  const chave = chaveDeFonte(valor)
  return FONTES_DO_SITE.find((fonte) => fonte.chave === chave)!.css
}

// Cinco cores: principal, secundária, destaque, fundo claro e texto escuro.
export type Paleta = PaletaDeCores

export const PALETAS_SUGERIDAS: ReadonlyArray<{ chave: string; rotulo: string; clima: string; cores: Paleta }> = [
  { chave: 'acai', rotulo: 'Açaí e sorvetes', clima: 'Tropical e vibrante', cores: ['#512476', '#8b44b6', '#9bc34d', '#fff4df', '#302238'] },
  { chave: 'portfolio', rotulo: 'Portfólio profissional', clima: 'Editorial e elegante', cores: ['#222222', '#8b8174', '#c9b9a4', '#f4f0e8', '#222222'] },
  { chave: 'software', rotulo: 'Software', clima: 'Moderno e tecnológico', cores: ['#15264b', '#3868ec', '#8cb7ff', '#edf3ff', '#15264b'] },
  { chave: 'restaurante', rotulo: 'Restaurante', clima: 'Gastronômico e acolhedor', cores: ['#753c2e', '#bc824d', '#55634a', '#fff9ef', '#3b2a22'] },
  { chave: 'moda', rotulo: 'Moda', clima: 'Minimalista e sofisticado', cores: ['#181818', '#77736c', '#c3b5a3', '#f1ece5', '#181818'] },
  { chave: 'beleza', rotulo: 'Beleza', clima: 'Suave e contemporâneo', cores: ['#835566', '#cf97a3', '#e8c8c5', '#fff4ef', '#4a2f3a'] },
  { chave: 'institucional', rotulo: 'Institucional', clima: 'Sóbrio e confiável', cores: ['#1f4e5f', '#3e7180', '#c89b3c', '#f4f7f7', '#1d2b30'] },
  { chave: 'natureza', rotulo: 'Natureza e projetos', clima: 'Calmo e orgânico', cores: ['#2f5d46', '#4f7c63', '#d9a441', '#f3f7f1', '#233328'] },
  ...PALETAS_EXTRAS,
]

export const ESCALAS_DE_TEXTO_FATOR: Record<EscalaDeTexto, number> = { pequena: 0.9, media: 1, grande: 1.14 }

export type CampoDeAparencia = keyof AparenciaDoSite

export interface AparenciaDoSite {
  tipoDeFundo: TipoDeFundo
  corDeFundo: string
  imagemDeFundo: string
  posicaoDoFundo: 'centro' | 'topo' | 'base'
  ajusteDoFundo: 'cobrir' | 'conter'
  corSobreposta: string
  opacidadeSobreposta: number
  corDoTexto: string
  corDosTitulos: string
  corDeDestaque: string
  corDoBotao: string
  corDoLink: string
  corDaBorda: string
  corDoCard: string
  sombra: IntensidadeDaSombra
  inicioDoDegrade: string
  fimDoDegrade: string
  anguloDoDegrade: number
  // 'degrade' pinta a camada colorida em degradê, indo de corSobreposta até corFinalDaSobreposicao.
  sobreposicao: 'uniforme' | 'degrade'
  corFinalDaSobreposicao: string
  composicao: Composicao
  fonte: string
  fonteDosTitulos: string
  larguraMaxima: number
  espacamento: number
  colunasCelular: number
  colunasTablet: number
  colunasComputador: number
  raioDaBorda: number
  movimento: 'nenhum' | 'suave'
  // Dinamismo (todos opcionais; ausente = padrão de dinamismoPadrao()).
  animacaoDeEntrada?: AnimacaoDeEntrada
  efeitoAoPassar?: EfeitoAoPassar
  flutuacao?: boolean
  paralaxe?: boolean
  duracaoDaAnimacao?: number // 200 a 1500 ms
  intensidadeDoMovimento?: number // 0 a 100
  // Fundos em padrão (malha, pontos, grade...): cor do desenho e escala em %.
  corDoPadrao?: string
  escalaDoFundo?: number // 40 a 300
  // Tipografia (todos opcionais; ausente = aparência de antes).
  escalaDeTexto?: EscalaDeTexto
  pesoDosTitulos?: number // 300 a 900
  pesoDoTexto?: number // 300 a 700
  espacoEntreLetras?: number // -5 a 15 (centésimos de em), só nos títulos
  alturaDaLinha?: number // 110 a 220 (centésimos)
  caixaDosTitulos?: CaixaDeTexto
  caixaDoTexto?: CaixaDeTexto
  // Variações de blocos (ausente = aparência de antes).
  varianteDoHero?: VarianteDoHero
  varianteDoCabecalho?: VarianteDoCabecalho
  estiloDosCards?: EstiloDosCards
  estiloDosBotoes?: EstiloDosBotoes
  divisorDeSecao?: DivisorDeSecao
  varianteDoRodape?: VarianteDoRodape
}

export interface EstiloDoSite {
  corDeFundo?: string
  corDoTexto?: string
  corDosTitulos?: string
  corDeDestaque?: string
  corDoBotao?: string
  corDoLink?: string
  corDaBorda?: string
  corDoCard?: string
  fonte?: string
  raioDaBorda?: number
  sombra?: IntensidadeDaSombra
  espacamento?: number
  opacidade?: number
  camada?: number
  animacaoDeEntrada?: AnimacaoDeEntrada
  efeitoAoPassar?: EfeitoAoPassar
  // Variações que a seção pode sobrescrever.
  varianteDoHero?: VarianteDoHero
  estiloDosCards?: EstiloDosCards
  estiloDosBotoes?: EstiloDosBotoes
  divisorDeSecao?: DivisorDeSecao
  // Posição e tamanho livres do elemento (ignorados no celular, onde tudo empilha).
  posicaoLivre?: boolean
  deslocamentoX?: number // -800 a 800 px
  deslocamentoY?: number // -800 a 800 px
  larguraPercentual?: number // 10 a 100 (% da linha)
  altura?: number // 0 a 900 px; 0 = automática
  // Opções por elemento.
  alinhamento?: 'esquerda' | 'centro' | 'direita'
  tamanhoDoTexto?: number // 50 a 250 (% do tamanho normal)
  filtroDaImagem?: 'nenhum' | 'cinza' | 'sepia' | 'desfoque'
  proporcaoDaImagem?: 'auto' | '1/1' | '4/3' | '16/9' | '3/4'
  textoEmDegrade?: boolean
  // Fundo próprio da seção (mesmos tipos do site; ausente = herda o fundo do site).
  tipoDeFundo?: TipoDeFundo
  imagemDeFundo?: string
  inicioDoDegrade?: string
  fimDoDegrade?: string
  corSobreposta?: string
  opacidadeSobreposta?: number
  posicaoDoFundo?: 'centro' | 'topo' | 'base'
  ajusteDoFundo?: 'cobrir' | 'conter'
}

export interface ComponenteDoSite {
  id: string
  tipo: TipoDeComponente
  titulo: string
  texto: string
  link: string
  midia: string
  itens: string[]
  preco: string
  // Cargo, função, endereço ou horários, conforme o tipo (depoimento, equipe, mapa).
  subtitulo?: string
  // Nota de 1 a 5 (depoimento).
  nota?: number
  // Texto alternativo da imagem; "decorativa" diz ao leitor de tela para ignorá-la.
  alt?: string
  decorativa?: boolean
  // Texto de modelo ainda não editado: o editor avisa antes de publicar e o site público não o mostra.
  exemplo?: boolean
  formato?: FormatoDeLista
  estilo?: EstiloDoSite
}

export interface SecaoDoSite {
  id: string
  titulo: string
  visivel: boolean
  componentes: ComponenteDoSite[]
  estilo?: EstiloDoSite
}

export interface PaginaDoSite {
  id: string
  titulo: string
  slug: string
  visivel?: boolean
  inicial?: boolean
  noMenu?: boolean
  secoes: SecaoDoSite[]
}

export interface WebsiteDocument {
  versao: 1
  nome: string
  // Logotipo (https ou imagem importada) e número do WhatsApp: aparecem no topo e como botão flutuante.
  logo?: string
  whatsapp?: string
  tipo: TipoDeSite
  segmento: string
  paginas: PaginaDoSite[]
  aparencia: AparenciaDoSite
  legacyBackup?: string
}

export interface SegmentoDeSite {
  valor: string
  rotulo: string
}

export interface ModeloDeSite {
  rotulo: string
  segmentos: SegmentoDeSite[]
  corDeDestaque: string
  corDeFundo: string
  corDoTexto: string
  corDosTitulos: string
  paleta?: Paleta
  composicao: Composicao
  fonte: ChaveDeFonte
  fonteDosTitulos: ChaveDeFonte
  tipoDeFundo: TipoDeFundo
  secoes: Array<{
    titulo: string
    componentes: Array<{
      tipo: TipoDeComponente
      titulo: string
      texto?: string
      itens?: string[]
    }>
  }>
}

type AjusteDeSegmento = Partial<Pick<
  ModeloDeSite,
  'corDeDestaque' | 'corDeFundo' | 'corDoTexto' | 'corDosTitulos' | 'secoes'
  | 'paleta' | 'composicao' | 'fonte' | 'fonteDosTitulos' | 'tipoDeFundo'
>>

export const MODELOS_DE_SITE: Record<TipoDeSite, ModeloDeSite> = {
  portfolio: {
    rotulo: 'Portfólio',
    segmentos: [
      { valor: 'tecnologia', rotulo: 'Tecnologia' },
      { valor: 'design', rotulo: 'Design' },
      { valor: 'fotografia', rotulo: 'Fotografia' },
      { valor: 'arquitetura', rotulo: 'Arquitetura' },
      { valor: 'educacao', rotulo: 'Educação' },
      { valor: 'marketing', rotulo: 'Marketing' },
      { valor: 'freelancer', rotulo: 'Profissional autônomo' },
      { valor: 'outro', rotulo: 'Outro' },
    ],
    corDeDestaque: '#5667a8',
    corDeFundo: '#f7f7f5',
    corDoTexto: '#34363d',
    corDosTitulos: '#20232a',
    composicao: 'editorial',
    fonte: 'sans',
    fonteDosTitulos: 'serif',
    tipoDeFundo: 'solido',
    paleta: ['#222222', '#8b8174', '#c9b9a4', '#f4f0e8', '#222222'],
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Seu nome' }, { tipo: 'texto', titulo: 'Uma apresentação curta' }, { tipo: 'botao', titulo: 'Entrar em contato' }] },
      { titulo: 'Sobre', componentes: [{ tipo: 'texto', titulo: 'Sua trajetória' }] },
      { titulo: 'Projetos', componentes: [{ tipo: 'projeto', titulo: 'Projetos em destaque' }] },
      { titulo: 'Experiência', componentes: [{ tipo: 'experiencia', titulo: 'Experiência e formação' }] },
      { titulo: 'Contato', componentes: [{ tipo: 'contato', titulo: 'Como falar com você' }] },
    ],
  },
  produto: {
    rotulo: 'Produto',
    segmentos: [
      { valor: 'fisico', rotulo: 'Produto físico' },
      { valor: 'digital', rotulo: 'Produto digital' },
      { valor: 'alimentacao', rotulo: 'Alimentação' },
      { valor: 'beleza', rotulo: 'Beleza e cuidados pessoais' },
      { valor: 'tecnologia', rotulo: 'Tecnologia' },
      { valor: 'outro', rotulo: 'Outro produto' },
    ],
    corDeDestaque: '#a34d3d',
    corDeFundo: '#fffaf5',
    corDoTexto: '#493b36',
    corDosTitulos: '#382620',
    composicao: 'centralizada',
    fonte: 'moderna',
    fonteDosTitulos: 'moderna',
    tipoDeFundo: 'solido',
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome do produto' }, { tipo: 'texto', titulo: 'Apresentação do produto' }, { tipo: 'imagem', titulo: 'Foto principal' }, { tipo: 'botao', titulo: 'Comprar' }] },
      { titulo: 'Benefícios', componentes: [{ tipo: 'lista', titulo: 'O que torna este produto especial', itens: ['Benefício principal', 'Outro benefício'] }] },
      { titulo: 'Detalhes', componentes: [{ tipo: 'produto', titulo: 'Características do produto' }, { tipo: 'preco', titulo: 'Preço e condições' }] },
      { titulo: 'Demonstração', componentes: [{ tipo: 'galeria', titulo: 'Fotos e demonstrações' }] },
    ],
  },
  cardapio: {
    rotulo: 'Cardápio',
    segmentos: [
      { valor: 'acai', rotulo: 'Açaí e sorvetes' },
      { valor: 'sorveteria', rotulo: 'Sorveteria' },
      { valor: 'pizzaria', rotulo: 'Pizzaria' },
      { valor: 'hamburgueria', rotulo: 'Hamburgueria' },
      { valor: 'cafeteria', rotulo: 'Cafeteria' },
      { valor: 'restaurante', rotulo: 'Restaurante' },
      { valor: 'padaria', rotulo: 'Padaria' },
      { valor: 'outro', rotulo: 'Outro estabelecimento' },
    ],
    corDeDestaque: '#7044a5',
    corDeFundo: '#fffaf3',
    corDoTexto: '#38333c',
    corDosTitulos: '#492f5b',
    composicao: 'centralizada',
    fonte: 'arredondada',
    fonteDosTitulos: 'arredondada',
    tipoDeFundo: 'solido',
    paleta: ['#753c2e', '#bc824d', '#55634a', '#fff9ef', '#3b2a22'],
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome do estabelecimento' }, { tipo: 'texto', titulo: 'O que você serve' }, { tipo: 'botao', titulo: 'Fazer pedido' }, { tipo: 'imagem', titulo: 'Foto do estabelecimento' }] },
      { titulo: 'Categorias', componentes: [{ tipo: 'lista', titulo: 'Categorias do cardápio', itens: ['Categoria principal', 'Outra categoria'] }] },
      { titulo: 'Cardápio', componentes: [{ tipo: 'catalogo', titulo: 'Produtos e preços' }, { tipo: 'produto', titulo: 'Produto em destaque' }] },
      { titulo: 'Tamanhos e adicionais', componentes: [{ tipo: 'tabela', titulo: 'Tamanhos, adicionais e valores' }] },
      { titulo: 'Pedidos e horários', componentes: [{ tipo: 'contato', titulo: 'Como pedir' }, { tipo: 'texto', titulo: 'Horários de atendimento' }] },
    ],
  },
  loja: {
    rotulo: 'Loja',
    segmentos: [
      { valor: 'moda', rotulo: 'Moda e roupas' },
      { valor: 'acessorios', rotulo: 'Acessórios' },
      { valor: 'cosmeticos', rotulo: 'Cosméticos' },
      { valor: 'eletronicos', rotulo: 'Eletrônicos' },
      { valor: 'artesanato', rotulo: 'Artesanato' },
      { valor: 'decoracao', rotulo: 'Decoração' },
      { valor: 'outro', rotulo: 'Outra loja' },
    ],
    corDeDestaque: '#9b5b54',
    corDeFundo: '#fbf7f3',
    corDoTexto: '#423b39',
    corDosTitulos: '#302725',
    composicao: 'panoramica',
    fonte: 'sans',
    fonteDosTitulos: 'serif',
    tipoDeFundo: 'solido',
    paleta: ['#181818', '#77736c', '#c3b5a3', '#f1ece5', '#181818'],
    secoes: [
      { titulo: 'Marca', componentes: [{ tipo: 'titulo', titulo: 'Nome da marca' }, { tipo: 'texto', titulo: 'Apresentação da loja' }, { tipo: 'botao', titulo: 'Ver coleção' }] },
      { titulo: 'Coleções', componentes: [{ tipo: 'grade', titulo: 'Coleções em destaque' }] },
      { titulo: 'Catálogo', componentes: [{ tipo: 'catalogo', titulo: 'Produtos' }, { tipo: 'galeria', titulo: 'Fotos dos produtos' }] },
      { titulo: 'Informações comerciais', componentes: [{ tipo: 'texto', titulo: 'Entrega, trocas e disponibilidade' }] },
      { titulo: 'Compras', componentes: [{ tipo: 'contato', titulo: 'Como comprar' }] },
    ],
  },
  software: {
    rotulo: 'Software',
    segmentos: [
      { valor: 'saas', rotulo: 'SaaS' },
      { valor: 'aplicativo', rotulo: 'Aplicativo' },
      { valor: 'plataforma-web', rotulo: 'Plataforma web' },
      { valor: 'desktop', rotulo: 'Aplicação desktop' },
      { valor: 'api', rotulo: 'API' },
      { valor: 'ferramenta', rotulo: 'Ferramenta tecnológica' },
      { valor: 'outro', rotulo: 'Outro software' },
    ],
    corDeDestaque: '#416d8a',
    corDeFundo: '#f4f8fa',
    corDoTexto: '#34434b',
    corDosTitulos: '#1e303b',
    composicao: 'dividida',
    fonte: 'moderna',
    fonteDosTitulos: 'moderna',
    tipoDeFundo: 'degrade-radial',
    paleta: ['#15264b', '#3868ec', '#8cb7ff', '#edf3ff', '#15264b'],
    secoes: [
      { titulo: 'Solução', componentes: [{ tipo: 'titulo', titulo: 'Nome do software' }, { tipo: 'texto', titulo: 'Problema que resolve' }, { tipo: 'botao', titulo: 'Acessar' }] },
      { titulo: 'Funcionalidades', componentes: [{ tipo: 'lista', titulo: 'Funcionalidades' }] },
      { titulo: 'Demonstração', componentes: [{ tipo: 'video', titulo: 'Demonstração do produto' }, { tipo: 'galeria', titulo: 'Capturas de tela' }] },
      { titulo: 'Planos', componentes: [{ tipo: 'preco', titulo: 'Planos e preços' }] },
      { titulo: 'Integrações e suporte', componentes: [{ tipo: 'lista', titulo: 'Integrações e documentação' }, { tipo: 'contato', titulo: 'Suporte' }] },
    ],
  },
  apresentacao: {
    rotulo: 'Apresentação',
    segmentos: [
      { valor: 'comercial', rotulo: 'Comercial' },
      { valor: 'evento', rotulo: 'Evento' },
      { valor: 'educacao', rotulo: 'Educacional' },
      { valor: 'proposta', rotulo: 'Proposta' },
      { valor: 'pessoal', rotulo: 'Pessoal' },
      { valor: 'outro', rotulo: 'Outra apresentação' },
    ],
    corDeDestaque: '#7852a5',
    corDeFundo: '#faf8fc',
    corDoTexto: '#413b49',
    corDosTitulos: '#30243d',
    composicao: 'panoramica',
    fonte: 'moderna',
    fonteDosTitulos: 'condensada',
    tipoDeFundo: 'degrade',
    secoes: [
      { titulo: 'Abertura', componentes: [{ tipo: 'titulo', titulo: 'Título da apresentação' }, { tipo: 'texto', titulo: 'Autor e contexto' }, { tipo: 'botao', titulo: 'Começar' }] },
      { titulo: 'Conteúdo', componentes: [{ tipo: 'texto', titulo: 'Resumo' }, { tipo: 'imagem', titulo: 'Imagem ou gráfico' }] },
      { titulo: 'Demonstração', componentes: [{ tipo: 'video', titulo: 'Vídeo ou demonstração' }] },
      { titulo: 'Conclusão', componentes: [{ tipo: 'texto', titulo: 'Conclusão e próximos passos' }] },
    ],
  },
  projeto: {
    rotulo: 'Projeto',
    segmentos: [
      { valor: 'open-source', rotulo: 'Open-source' },
      { valor: 'pessoal', rotulo: 'Pessoal' },
      { valor: 'academico', rotulo: 'Acadêmico' },
      { valor: 'pesquisa', rotulo: 'Pesquisa' },
      { valor: 'social', rotulo: 'Impacto social' },
      { valor: 'outro', rotulo: 'Outro projeto' },
    ],
    corDeDestaque: '#4f7c63',
    corDeFundo: '#f6f9f5',
    corDoTexto: '#354238',
    corDosTitulos: '#26372b',
    composicao: 'minimalista',
    fonte: 'sans',
    fonteDosTitulos: 'mono',
    tipoDeFundo: 'solido',
    paleta: ['#2f5d46', '#4f7c63', '#d9a441', '#f3f7f1', '#233328'],
    secoes: [
      { titulo: 'Visão geral', componentes: [{ tipo: 'titulo', titulo: 'Nome do projeto' }, { tipo: 'texto', titulo: 'Objetivo e descrição' }, { tipo: 'botao', titulo: 'Entrar em contato' }] },
      { titulo: 'Tecnologias', componentes: [{ tipo: 'lista', titulo: 'Tecnologias e ferramentas' }] },
      { titulo: 'Resultados', componentes: [{ tipo: 'grafico', titulo: 'Resultados e evidências' }] },
      { titulo: 'Documentação', componentes: [{ tipo: 'link', titulo: 'Documentação e repositório' }] },
      { titulo: 'Versões', componentes: [{ tipo: 'linha-do-tempo', titulo: 'Versões e evolução' }] },
    ],
  },
  servicos: {
    rotulo: 'Serviços',
    segmentos: [
      { valor: 'consultoria', rotulo: 'Consultoria' },
      { valor: 'beleza', rotulo: 'Beleza e bem-estar' },
      { valor: 'manutencao', rotulo: 'Manutenção' },
      { valor: 'educacao', rotulo: 'Educação' },
      { valor: 'eventos', rotulo: 'Eventos' },
      { valor: 'outro', rotulo: 'Outro serviço' },
    ],
    corDeDestaque: '#46796e',
    corDeFundo: '#f5f9f7',
    corDoTexto: '#35433f',
    corDosTitulos: '#253a34',
    composicao: 'dividida',
    fonte: 'sans',
    fonteDosTitulos: 'sans',
    tipoDeFundo: 'solido',
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome do negócio' }, { tipo: 'texto', titulo: 'Especialidade e área de atendimento' }, { tipo: 'botao', titulo: 'Agendar horário' }] },
      { titulo: 'Serviços', componentes: [{ tipo: 'catalogo', titulo: 'Serviços oferecidos' }, { tipo: 'preco', titulo: 'Valores opcionais' }] },
      { titulo: 'Equipe', componentes: [{ tipo: 'cartao', titulo: 'Equipe e atendimento' }] },
      { titulo: 'Horários', componentes: [{ tipo: 'tabela', titulo: 'Horários de atendimento' }] },
      { titulo: 'Contato', componentes: [{ tipo: 'contato', titulo: 'Agendamentos e contato' }] },
    ],
  },
  institucional: {
    rotulo: 'Institucional',
    segmentos: [
      { valor: 'empresa', rotulo: 'Empresa' },
      { valor: 'organizacao', rotulo: 'Organização' },
      { valor: 'associacao', rotulo: 'Associação' },
      { valor: 'escola', rotulo: 'Escola' },
      { valor: 'projeto-social', rotulo: 'Projeto social' },
      { valor: 'outro', rotulo: 'Outra instituição' },
    ],
    corDeDestaque: '#3e7180',
    corDeFundo: '#f6f8f8',
    corDoTexto: '#374348',
    corDosTitulos: '#26363b',
    composicao: 'minimalista',
    fonte: 'sans',
    fonteDosTitulos: 'serif',
    tipoDeFundo: 'solido',
    paleta: ['#1f4e5f', '#3e7180', '#c89b3c', '#f4f7f7', '#1d2b30'],
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome da organização' }, { tipo: 'texto', titulo: 'Atuação e apresentação' }, { tipo: 'botao', titulo: 'Fale conosco' }] },
      { titulo: 'Quem somos', componentes: [{ tipo: 'texto', titulo: 'História e missão' }] },
      { titulo: 'Serviços e atuação', componentes: [{ tipo: 'lista', titulo: 'Serviços e áreas de atuação' }] },
      { titulo: 'Equipe', componentes: [{ tipo: 'cartao', titulo: 'Equipe' }] },
      { titulo: 'Contato', componentes: [{ tipo: 'contato', titulo: 'Fale com a organização' }] },
    ],
  },
  branco: {
    rotulo: 'Site em branco',
    segmentos: [],
    corDeDestaque: '#555b62',
    corDeFundo: '#ffffff',
    corDoTexto: '#3c4147',
    corDosTitulos: '#24282c',
    composicao: 'minimalista',
    fonte: 'sans',
    fonteDosTitulos: 'sans',
    tipoDeFundo: 'solido',
    secoes: [],
  },
}

const SUGESTOES_POR_SEGMENTO: Partial<Record<TipoDeSite, Record<string, AjusteDeSegmento>>> = {
  portfolio: {
    fotografia: { paleta: ['#111111', '#6b6b6b', '#d9d9d9', '#f6f6f4', '#111111'], composicao: 'panoramica', fonteDosTitulos: 'condensada' },
    design: { paleta: ['#3a2a6b', '#7b5cd6', '#f2a65a', '#faf7ff', '#241a45'], composicao: 'grade', fonteDosTitulos: 'moderna' },
    arquitetura: { paleta: ['#2b2b2b', '#8c8577', '#c7b9a0', '#f2efe9', '#2b2b2b'], composicao: 'minimalista', fonteDosTitulos: 'serif' },
  },
  servicos: {
    beleza: { paleta: ['#835566', '#cf97a3', '#e8c8c5', '#fff4ef', '#4a2f3a'], composicao: 'centralizada', fonteDosTitulos: 'serif' },
  },
  cardapio: {
    restaurante: { paleta: ['#753c2e', '#bc824d', '#55634a', '#fff9ef', '#3b2a22'], composicao: 'editorial', fonteDosTitulos: 'serif' },
    cafeteria: { paleta: ['#4a2e22', '#8a5a3c', '#d9b98a', '#fbf4ea', '#2e1c14'], composicao: 'minimalista', fonteDosTitulos: 'serif' },
    hamburgueria: { paleta: ['#2b1d14', '#d9541e', '#f2b134', '#fff3dc', '#2b1d14'], composicao: 'panoramica', fonteDosTitulos: 'condensada' },
    sorveteria: { paleta: ['#d9467a', '#4bb3c9', '#f7c948', '#fff6fa', '#43243a'], composicao: 'centralizada', fonteDosTitulos: 'arredondada' },
    acai: {
      corDeDestaque: '#7044a5',
      corDeFundo: '#fffaf3',
      corDoTexto: '#38333c',
      corDosTitulos: '#492f5b',
      paleta: ['#512476', '#8b44b6', '#9bc34d', '#fff4df', '#302238'],
      composicao: 'centralizada',
      tipoDeFundo: 'degrade-radial',
      secoes: [
        { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome do estabelecimento' }, { tipo: 'texto', titulo: 'Açaí, frutas e combinações' }, { tipo: 'botao', titulo: 'Pedir meu açaí' }, { tipo: 'imagem', titulo: 'Foto do açaí' }] },
        { titulo: 'Combinações populares', componentes: [{ tipo: 'catalogo', titulo: 'Monte seu açaí' }] },
        { titulo: 'Tamanhos e adicionais', componentes: [{ tipo: 'tabela', titulo: 'Tamanhos, frutas e acompanhamentos' }] },
        { titulo: 'Pedidos e horários', componentes: [{ tipo: 'contato', titulo: 'Peça pelo WhatsApp' }, { tipo: 'texto', titulo: 'Horários de atendimento' }] },
      ],
    },
    pizzaria: {
      paleta: ['#9c2f25', '#bd4638', '#e0a43a', '#fff5e8', '#3b231e'],
      composicao: 'editorial',
      fonteDosTitulos: 'serif',
      corDeDestaque: '#bd4638',
      corDeFundo: '#fff8f1',
      corDoTexto: '#46342d',
      corDosTitulos: '#38241e',
      secoes: [
        { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome da pizzaria' }, { tipo: 'texto', titulo: 'Pizzas artesanais e forno a lenha' }, { tipo: 'imagem', titulo: 'Foto da pizza' }] },
        { titulo: 'Pizzas', componentes: [{ tipo: 'catalogo', titulo: 'Sabores e tamanhos' }, { tipo: 'preco', titulo: 'A partir de' }] },
        { titulo: 'Bebidas e adicionais', componentes: [{ tipo: 'lista', titulo: 'Bebidas e acompanhamentos' }] },
        { titulo: 'Pedidos e horários', componentes: [{ tipo: 'contato', titulo: 'Peça sua pizza' }, { tipo: 'texto', titulo: 'Horários de atendimento' }] },
      ],
    },
  },
  loja: {
    moda: {
      paleta: ['#181818', '#77736c', '#c3b5a3', '#f1ece5', '#181818'],
      composicao: 'panoramica',
      fonteDosTitulos: 'serif',
      corDeDestaque: '#ad4d76',
      corDeFundo: '#fff7fa',
      corDoTexto: '#4a303c',
      corDosTitulos: '#38232c',
      secoes: [
        { titulo: 'Marca', componentes: [{ tipo: 'titulo', titulo: 'Nome da marca' }, { tipo: 'texto', titulo: 'Moda para o seu dia a dia' }, { tipo: 'botao', titulo: 'Comprar pelo WhatsApp' }] },
        { titulo: 'Coleções', componentes: [{ tipo: 'galeria', titulo: 'Coleções da temporada' }] },
        { titulo: 'Catálogo', componentes: [{ tipo: 'catalogo', titulo: 'Peças disponíveis' }] },
        { titulo: 'Guia de medidas', componentes: [{ tipo: 'tabela', titulo: 'Tamanhos e medidas' }] },
        { titulo: 'Entrega e trocas', componentes: [{ tipo: 'texto', titulo: 'Informações de compra' }, { tipo: 'contato', titulo: 'Fale com a loja' }] },
      ],
    },
  },
  software: {
    saas: {
      paleta: ['#15264b', '#3868ec', '#8cb7ff', '#edf3ff', '#15264b'],
      composicao: 'dividida',
      tipoDeFundo: 'degrade-radial',
      corDeDestaque: '#3477a6',
      corDeFundo: '#f5faff',
      corDoTexto: '#30424f',
      corDosTitulos: '#1e2f3d',
      secoes: [
        { titulo: 'Solução', componentes: [{ tipo: 'titulo', titulo: 'Nome do software' }, { tipo: 'texto', titulo: 'O que sua plataforma resolve' }, { tipo: 'botao', titulo: 'Começar agora' }] },
        { titulo: 'Funcionalidades', componentes: [{ tipo: 'grade', titulo: 'O que você pode fazer' }] },
        { titulo: 'Demonstração', componentes: [{ tipo: 'video', titulo: 'Veja como funciona' }] },
        { titulo: 'Planos', componentes: [{ tipo: 'catalogo', titulo: 'Planos e preços' }] },
        { titulo: 'Integrações e suporte', componentes: [{ tipo: 'lista', titulo: 'Integrações' }, { tipo: 'contato', titulo: 'Fale com o suporte' }] },
      ],
    },
  },
}

export const idNovo = (prefixo: string) => `${prefixo}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`

function modeloDoSegmento(tipo: TipoDeSite, segmento: string): ModeloDeSite {
  const modelo = MODELOS_DE_SITE[tipo]
  return { ...modelo, ...SUGESTOES_POR_SEGMENTO[tipo]?.[segmento] }
}

const misturar = misturarCores

// Uma paleta de cinco cores vira o conjunto completo de cores do site; a pessoa ainda ajusta cada uma.
export function coresDaPaleta(paleta: Paleta): Pick<AparenciaDoSite,
  'corDeFundo' | 'corDoTexto' | 'corDosTitulos' | 'corDeDestaque' | 'corDoBotao' | 'corDoLink'
  | 'corDaBorda' | 'corDoCard' | 'inicioDoDegrade' | 'fimDoDegrade'> {
  const [principal, secundaria, , fundo, escuro] = paleta
  const escura = ehPaletaEscura(paleta)
  return {
    corDeFundo: fundo,
    corDoTexto: escuro,
    corDosTitulos: principal,
    corDeDestaque: secundaria,
    corDoBotao: escura ? secundaria : principal,
    corDoLink: principal,
    corDaBorda: misturar(fundo, escuro, escura ? 0.18 : 0.14),
    corDoCard: escura ? misturar(fundo, '#ffffff', 0.07) : misturar(fundo, '#ffffff', 0.7),
    inicioDoDegrade: fundo,
    fimDoDegrade: misturar(fundo, secundaria, escura ? 0.35 : 0.3),
  }
}

export function paletaDoSegmento(tipo: TipoDeSite, segmento: string): Paleta | undefined {
  return modeloDoSegmento(tipo, segmento).paleta
}

type Dinamismo = Required<Pick<AparenciaDoSite,
  'animacaoDeEntrada' | 'efeitoAoPassar' | 'flutuacao' | 'paralaxe' | 'duracaoDaAnimacao' | 'intensidadeDoMovimento'>>

// Padrão de sites já salvos antes do dinamismo existir: nada novo se move; o hover continua o de sempre.
export const DINAMISMO_NEUTRO: Dinamismo = {
  animacaoDeEntrada: 'nenhuma', efeitoAoPassar: 'elevar', flutuacao: false, paralaxe: false,
  duracaoDaAnimacao: 600, intensidadeDoMovimento: 50,
}

// Sugestão de dinamismo por tipo/segmento (a pessoa pode trocar tudo).
export function dinamismoSugerido(tipo: TipoDeSite, segmento: string): Dinamismo {
  const base = { ...DINAMISMO_NEUTRO, animacaoDeEntrada: 'suave' as AnimacaoDeEntrada }
  if (tipo === 'branco') return { ...DINAMISMO_NEUTRO, animacaoDeEntrada: 'nenhuma', efeitoAoPassar: 'nenhum' }
  if (tipo === 'cardapio') {
    if (segmento === 'acai') return { ...base, animacaoDeEntrada: 'zoom', efeitoAoPassar: 'ampliar', flutuacao: true, intensidadeDoMovimento: 45 }
    if (segmento === 'sorveteria') return { ...base, animacaoDeEntrada: 'zoom', efeitoAoPassar: 'ampliar', flutuacao: true }
    return { ...base, efeitoAoPassar: 'ampliar' }
  }
  if (tipo === 'software') return { ...base, animacaoDeEntrada: 'deslizar', efeitoAoPassar: 'elevar', paralaxe: true, duracaoDaAnimacao: 500 }
  if (tipo === 'apresentacao') return { ...base, animacaoDeEntrada: 'deslizar', paralaxe: true, duracaoDaAnimacao: 800 }
  if (tipo === 'loja') return { ...base, efeitoAoPassar: 'ampliar', paralaxe: segmento === 'moda' }
  if (tipo === 'portfolio') return { ...base, efeitoAoPassar: 'nenhum', duracaoDaAnimacao: 900, intensidadeDoMovimento: 35 }
  if (tipo === 'produto') return { ...base, animacaoDeEntrada: 'zoom', efeitoAoPassar: 'brilho', flutuacao: true }
  return base
}

export function aparenciaInicial(tipo: TipoDeSite = 'branco', segmento = ''): AparenciaDoSite {
  const modeloTipo = MODELOS_DE_SITE[tipo]
  const segmentoInicial = segmento || modeloTipo.segmentos[0]?.valor || ''
  const modelo = modeloDoSegmento(tipo, segmentoInicial)
  const cores = modelo.paleta ? coresDaPaleta(modelo.paleta) : {
    corDeFundo: modelo.corDeFundo,
    corDoTexto: modelo.corDoTexto,
    corDosTitulos: modelo.corDosTitulos,
    corDeDestaque: modelo.corDeDestaque,
    corDoBotao: modelo.corDeDestaque,
    corDoLink: modelo.corDeDestaque,
    corDaBorda: '#d8dfe2',
    corDoCard: '#ffffff',
    inicioDoDegrade: modelo.corDeFundo,
    fimDoDegrade: '#e9edf0',
  }
  return {
    tipoDeFundo: modelo.tipoDeFundo,
    imagemDeFundo: '',
    posicaoDoFundo: 'centro',
    ajusteDoFundo: 'cobrir',
    corSobreposta: '#000000',
    opacidadeSobreposta: 0,
    sobreposicao: 'uniforme',
    corFinalDaSobreposicao: '#000000',
    anguloDoDegrade: 135,
    sombra: 'suave',
    composicao: modelo.composicao,
    fonte: modelo.fonte,
    fonteDosTitulos: modelo.fonteDosTitulos,
    larguraMaxima: 1120,
    espacamento: 32,
    colunasCelular: 1,
    colunasTablet: 2,
    colunasComputador: 3,
    raioDaBorda: 16,
    movimento: 'suave',
    ...dinamismoSugerido(tipo, segmentoInicial),
    ...cores,
  }
}

export function criarComponente(tipo: TipoDeComponente): ComponenteDoSite {
  const rotulos: Record<TipoDeComponente, string> = {
    titulo: 'Título',
    texto: 'Texto',
    imagem: 'Imagem',
    gif: 'GIF',
    video: 'Vídeo',
    botao: 'Botão',
    link: 'Link',
    icone: 'Ícone',
    forma: 'Forma',
    cartao: 'Cartão',
    container: 'Container',
    colunas: 'Colunas',
    grade: 'Grade',
    galeria: 'Galeria',
    carrossel: 'Carrossel',
    tabela: 'Tabela',
    grafico: 'Gráfico',
    lista: 'Lista',
    divisor: 'Divisor',
    formulario: 'Formulário',
    produto: 'Produto',
    preco: 'Preço',
    catalogo: 'Catálogo',
    projeto: 'Projeto',
    experiencia: 'Experiência',
    'linha-do-tempo': 'Linha do tempo',
    contato: 'Contato',
    depoimento: 'Depoimento',
    equipe: 'Equipe',
    mapa: 'Local',
    'cta-fixo': 'Fale com a gente',
    planos: 'Planos',
    faq: 'Perguntas frequentes',
    indicadores: 'Indicadores',
  }
  return { id: idNovo('componente'), tipo, titulo: rotulos[tipo], texto: '', link: '', midia: '', itens: [], preco: '' }
}

// Itens de exemplo para o site já nascer com cara de pronto; a pessoa só troca pelos dados dela.
const ITENS_DE_EXEMPLO: Partial<Record<TipoDeComponente, string[]>> = {
  catalogo: ['Item de exemplo | R$ 20,00 | Descrição curta do item', 'Outro item | R$ 28,00 | Troque pelos seus produtos', 'Item especial | R$ 35,00 | Destaque da casa'],
  lista: ['Primeiro item de exemplo', 'Segundo item de exemplo', 'Terceiro item de exemplo'],
  tabela: ['Pequeno | 300 ml | R$ 14,00', 'Médio | 500 ml | R$ 20,00', 'Grande | 700 ml | R$ 26,00'],
  grade: ['Destaque um', 'Destaque dois', 'Destaque três'],
  'linha-do-tempo': ['2023 — Começo', '2024 — Crescimento', '2025 — Novidades'],
}

function criarSecao(titulo: string, componentes: ModeloDeSite['secoes'][number]['componentes']): SecaoDoSite {
  return {
    id: idNovo('secao'),
    titulo,
    visivel: true,
    componentes: componentes.map((item) => ({
      ...criarComponente(item.tipo),
      titulo: item.titulo,
      texto: item.texto ?? (item.tipo === 'texto' ? item.titulo : ''),
      itens: item.itens ?? ITENS_DE_EXEMPLO[item.tipo] ?? [],
    })),
  }
}

export function paletaPorChave(chave: string): Paleta | undefined {
  return PALETAS_SUGERIDAS.find((item) => item.chave === chave)?.cores
}

type VariacoesDeBloco = Pick<AparenciaDoSite,
  'varianteDoHero' | 'varianteDoCabecalho' | 'estiloDosCards' | 'estiloDosBotoes' | 'divisorDeSecao' | 'varianteDoRodape'>

function variacoesDoEstilo(estilo: EstiloInicial): VariacoesDeBloco {
  return {
    varianteDoHero: estilo.varianteDoHero,
    varianteDoCabecalho: estilo.varianteDoCabecalho,
    estiloDosCards: estilo.estiloDosCards,
    estiloDosBotoes: estilo.estiloDosBotoes,
    divisorDeSecao: estilo.divisorDeSecao,
    varianteDoRodape: estilo.varianteDoRodape,
  }
}

export function estilosDoTipo(tipo: TipoDeSite): ReadonlyArray<EstiloInicial> {
  return tipo === 'branco' ? [] : ESTILOS_INICIAIS[tipo]
}

// Aplica um estilo inicial por cima da aparência. Sem `completo`, só as variações de bloco entram
// (cores, fontes e fundo continuam os do segmento); com `completo`, o estilo escolhido manda em tudo.
export function aplicarEstiloInicial(aparencia: AparenciaDoSite, estilo: EstiloInicial, completo: boolean): AparenciaDoSite {
  const base = { ...aparencia, ...variacoesDoEstilo(estilo) }
  if (!completo) return base
  const paleta = paletaPorChave(estilo.paleta)
  const par = parDeFonte(estilo.par)
  return {
    ...base,
    ...(paleta ? coresDaPaleta(paleta) : {}),
    fonte: par.texto,
    fonteDosTitulos: par.titulos,
    composicao: estilo.composicao ?? base.composicao,
    tipoDeFundo: estilo.tipoDeFundo ?? 'solido',
  }
}

// "Surpreenda-me": escolhe um estilo coerente entre os 27 e, às vezes, troca só a paleta por outra.
export function surpreender(aleatorio: () => number = Math.random): Partial<AparenciaDoSite> {
  const tipos = (Object.keys(ESTILOS_INICIAIS) as Array<Exclude<TipoDeSite, 'branco'>>)
  const estilos = tipos.flatMap((tipo) => ESTILOS_INICIAIS[tipo])
  const estilo = estilos[Math.floor(aleatorio() * estilos.length)]
  const par = parDeFonte(estilo.par)
  let paleta = paletaPorChave(estilo.paleta)
  if (aleatorio() < 0.5) paleta = PALETAS_SUGERIDAS[Math.floor(aleatorio() * PALETAS_SUGERIDAS.length)].cores
  return {
    ...variacoesDoEstilo(estilo),
    ...(paleta ? coresDaPaleta(paleta) : {}),
    fonte: par.texto,
    fonteDosTitulos: par.titulos,
    composicao: estilo.composicao,
    tipoDeFundo: estilo.tipoDeFundo ?? 'solido',
  }
}

export function criarSite(tipo: TipoDeSite = 'branco', segmento = '', nome = '', estiloInicial = ''): WebsiteDocument {
  const modelo = MODELOS_DE_SITE[tipo]
  const segmentoValido = modelo.segmentos.some((item) => item.valor === segmento)
    ? segmento
    : modelo.segmentos[0]?.valor ?? ''
  const sugestao = modeloDoSegmento(tipo, segmentoValido)
  const estilos = estilosDoTipo(tipo)
  const escolhido = estilos.find((item) => item.chave === estiloInicial)
  const estilo = escolhido ?? estilos[0]
  const aparenciaBase = aparenciaInicial(tipo, segmentoValido)
  return {
    versao: 1,
    nome,
    tipo,
    segmento: segmentoValido,
    paginas: [{
      id: idNovo('pagina'),
      titulo: 'Início',
      slug: '/',
      secoes: sugestao.secoes.map((secao) => criarSecao(secao.titulo, secao.componentes)),
    }],
    aparencia: estilo ? aplicarEstiloInicial(aparenciaBase, estilo, Boolean(escolhido)) : aparenciaBase,
  }
}

function ehTipoDeSite(valor: unknown): valor is TipoDeSite {
  return typeof valor === 'string' && (TIPOS_DE_SITE as readonly string[]).includes(valor)
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor)
}

function ehWebsiteDocument(valor: unknown): valor is WebsiteDocument {
  if (!ehRegistro(valor)) return false
  const site = valor
  if (site.versao !== 1 || typeof site.nome !== 'string' || !ehTipoDeSite(site.tipo)) return false
  if (typeof site.segmento !== 'string' || !Array.isArray(site.paginas) || !site.aparencia) return false
  const paginasValidas = site.paginas.every((paginaValor: unknown) => {
    if (!ehRegistro(paginaValor) || typeof paginaValor.id !== 'string'
      || typeof paginaValor.titulo !== 'string' || typeof paginaValor.slug !== 'string'
      || !Array.isArray(paginaValor.secoes)) return false
    return paginaValor.secoes.every((secaoValor: unknown) => {
      if (!ehRegistro(secaoValor) || typeof secaoValor.id !== 'string'
        || typeof secaoValor.titulo !== 'string' || typeof secaoValor.visivel !== 'boolean'
        || !Array.isArray(secaoValor.componentes)) return false
      return secaoValor.componentes.every((componenteValor: unknown) => {
        if (!ehRegistro(componenteValor) || typeof componenteValor.id !== 'string'
          || typeof componenteValor.tipo !== 'string'
          || !(TIPOS_DE_COMPONENTE as readonly string[]).includes(componenteValor.tipo)
          || typeof componenteValor.titulo !== 'string' || typeof componenteValor.texto !== 'string'
          || typeof componenteValor.link !== 'string' || typeof componenteValor.midia !== 'string'
          || typeof componenteValor.preco !== 'string' || !Array.isArray(componenteValor.itens)) return false
        return componenteValor.itens.every((item: unknown) => typeof item === 'string')
      })
    })
  })
  if (!ehRegistro(site.aparencia)) return false
  const aparencia = site.aparencia
  return paginasValidas
    && typeof aparencia.corDeFundo === 'string'
    && typeof aparencia.corDoTexto === 'string'
    && typeof aparencia.corDosTitulos === 'string'
    && typeof aparencia.corDeDestaque === 'string'
    && typeof aparencia.larguraMaxima === 'number'
    && typeof aparencia.espacamento === 'number'
}

function textoLegado(valor: unknown) {
  return typeof valor === 'string'
    ? valor.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000)
    : ''
}

export function obterSite(
  website: unknown,
  prototypeState: Record<string, string> | undefined,
  nomeDoPerfil = '',
): WebsiteDocument {
  if (ehWebsiteDocument(website)) {
    return {
      ...website,
      aparencia: {
        ...aparenciaInicial(website.tipo, website.segmento),
        ...DINAMISMO_NEUTRO,
        ...website.aparencia,
        posicaoDoFundo: website.aparencia.posicaoDoFundo ?? 'centro',
        ajusteDoFundo: website.aparencia.ajusteDoFundo ?? 'cobrir',
      },
    }
  }

  let legado: Record<string, any> = {}
  try {
    const bruto = prototypeState?.ana_portfolio_editor_v106
    const interpretado: unknown = bruto ? JSON.parse(bruto) : {}
    if (interpretado && typeof interpretado === 'object') legado = interpretado as Record<string, any>
  } catch {
    legado = {}
  }

  const tipo = ehTipoDeSite(legado.tipo) ? legado.tipo : 'branco'
  const site = criarSite(tipo, typeof legado.segmento === 'string' ? legado.segmento : '', String(legado.identity?.name || nomeDoPerfil))
  const secoesPersonalizadas = Array.isArray(legado.customSections)
    ? legado.customSections.filter((secao: any) => secao && typeof secao === 'object')
    : []

  if (secoesPersonalizadas.length) {
    const pagina = site.paginas[0]
    pagina.secoes.push(...secoesPersonalizadas.map((secao: any) => ({
      id: typeof secao.id === 'string' ? secao.id : idNovo('secao'),
      titulo: textoLegado(secao.title) || 'Seção',
      visivel: true,
      componentes: [{
        ...criarComponente('texto'),
        titulo: textoLegado(secao.title) || 'Texto',
        texto: textoLegado(secao.body),
      }],
    })))
  }

  if (Object.keys(legado).length) site.legacyBackup = JSON.stringify(legado)
  return site
}
