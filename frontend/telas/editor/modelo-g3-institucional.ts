import { aparenciaInicial, criarComponente, idNovo, type ComponenteDoSite, type SecaoDoSite, type TipoDeComponente, type WebsiteDocument } from '../../compartilhado/modelo-site'
import { CAPTURA_PRUMO_G3, CAPTURA_PRUMO_QA, LOGOTIPO_G3 } from './modelo-g3-imagens'

// Modelo pronto "G3 Institucional": o mesmo site do protótipo aprovado, montado só com recursos do editor
// (Marca animada, fragmentos metálicos, fundos por seção). Qualquer conta pode escolhê-lo e editar tudo.

function componente(tipo: TipoDeComponente, dados: Partial<ComponenteDoSite>): ComponenteDoSite {
  return { ...criarComponente(tipo), exemplo: false, ...dados }
}

// Um campo de fragmentos por seção escura, como no protótipo (cada cena tem o seu).
const FRAGMENTOS_G3 = { ativo: true, cor: '#7fb9b6', quantidade: 55, tamanhoMaximo: 20, intensidadeMetalica: 85, velocidade: 20, comportamento: 'repulsao' as const, forca: 75, raio: 140, protegerConteudo: true }

function secao(titulo: string, componentes: ComponenteDoSite[], estilo?: SecaoDoSite['estilo']): SecaoDoSite {
  return { id: idNovo('secao'), titulo, visivel: true, componentes, estilo }
}

export function criarSiteG3Institucional(): WebsiteDocument {
  const aparencia = {
    ...aparenciaInicial('institucional', 'empresa'),
    tipoDeFundo: 'degrade-radial' as const,
    corDeFundo: '#050a0b',
    inicioDoDegrade: '#153437',
    fimDoDegrade: '#050a0b',
    corDoTexto: '#b6c9c7',
    corDosTitulos: '#e8f2f1',
    corDeDestaque: '#7de0d1',
    corDoBotao: '#005862',
    corDoLink: '#8ad7d1',
    corDaBorda: '#2a4448',
    corDoCard: '#0b2224',
    fonte: 'sans',
    fonteDosTitulos: 'sans',
    composicao: 'minimalista' as const,
    varianteDoHero: 'minimalista' as const,
    pesoDosTitulos: 500,
    larguraMaxima: 1180,
  }
  return {
    versao: 1,
    nome: 'G3',
    tipo: 'institucional',
    segmento: 'empresa',
    paginas: [{
      id: idNovo('pagina'),
      titulo: 'Início',
      slug: '/',
      secoes: [
        secao('Abertura', [
          componente('titulo', { titulo: 'Desenvolvemos software.' }),
          componente('marca-animada', { titulo: 'G3, marca em titânio verde-petróleo', midia: LOGOTIPO_G3 }),
          componente('texto', { titulo: '', texto: 'Produtos próprios para qualidade de software, automação de testes e criação de sites.' }),
        ], { fragmentos: { ...FRAGMENTOS_G3, quantidade: 110 } }),
        secao('Empresa', [
          componente('titulo', { titulo: 'Uma empresa de tecnologia. Dois produtos em evolução.' }),
          componente('texto', { titulo: '', texto: 'A G3 desenvolve o Prumo QA e o Prumo G3: ferramentas para testar, automatizar e criar na web.' }),
        ], { tipoDeFundo: 'solido', corDeFundo: '#e8f2f1', corDoTexto: '#345254', corDosTitulos: '#0f2527' }),
        secao('Produtos', [
          componente('titulo', { titulo: 'Conheça o Prumo.' }),
          componente('texto', { titulo: '', texto: 'Duas soluções, desenvolvidas pela G3, com propósitos distintos.' }),
          componente('produto', {
            titulo: 'Prumo QA',
            texto: 'Organize testes, automatize rotinas e investigue falhas com o apoio de agentes de IA.',
            midia: CAPTURA_PRUMO_QA,
            alt: 'Tela inicial do Prumo QA',
            itens: ['Testes', 'Automação', 'Agentes', 'Métricas'],
          }),
          componente('produto', {
            titulo: 'Prumo G3',
            texto: 'Crie, personalize e publique sites com um editor visual, sem escrever código.',
            midia: CAPTURA_PRUMO_G3,
            alt: 'Editor visual do Prumo G3',
            itens: ['Modelos', 'Edição visual', 'Aparência', 'Publicação'],
          }),
        ], { fragmentos: FRAGMENTOS_G3 }),
        secao('Tecnologia', [
          componente('titulo', { titulo: 'Design, código e qualidade.' }),
          componente('texto', { titulo: '', texto: 'Desenvolvemos produtos que combinam experiência de uso, engenharia e testes de software.' }),
          componente('lista', { titulo: '', itens: ['Design de produto', 'Desenvolvimento', 'Testes e qualidade', 'Automação'] }),
        ], { tipoDeFundo: 'solido', corDeFundo: '#005862', corDoTexto: '#e8f2f1', corDosTitulos: '#ffffff' }),
        secao('G3', [
          componente('titulo', { titulo: 'Engenharia de software.' }),
          componente('texto', { titulo: '', texto: 'Prumo QA e Prumo G3 são produtos da G3.' }),
        ], { fragmentos: FRAGMENTOS_G3 }),
      ],
    }],
    aparencia,
  }
}
