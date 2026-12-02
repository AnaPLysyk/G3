import { aparenciaInicial, criarComponente, idNovo, type ComponenteDoSite, type TipoDeComponente, type WebsiteDocument } from '../../compartilhado/modelo-site'
import { configDoFluxoPadrao } from '../../compartilhado/fluxo'
import { ACAI_300, ACAI_500, ACAI_600, ACAI_LIMITES, ACAI_LIMITES_INICIO, ACAI_MAO_E_COPO, ACAI_TEXTURA_LIQUIDO, SORVETE } from './modelo-acai-imagens'

// Site demonstrativo "Açaí da Thaís", montado só com componentes do editor: cascata contínua, cardápio com pedido
// e (depois que a loja informar o número) WhatsApp. Preços e fotos são ilustrativos e editáveis no painel.
// Não há número de WhatsApp aqui de propósito: o proprietário o informa no editor.

function componente(tipo: TipoDeComponente, dados: Partial<ComponenteDoSite>): ComponenteDoSite {
  return { ...criarComponente(tipo), exemplo: false, ...dados }
}

export function criarSiteAcaiDaThais(): WebsiteDocument {
  const categoriaAcai = 'cat-acai'
  const categoriaSorvete = 'cat-sorvete'
  const produto = (id: string, categoriaId: string, nome: string, tamanho: string, precoCentavos: number, imagem: string) =>
    ({ id, categoriaId, nome, descricao: '', tamanho, precoCentavos, imagem, disponivel: true, visivel: true, quantidadeMaxima: 99 })
  const complemento = (id: string, nome: string, precoCentavos: number) => ({ id, nome, precoCentavos, disponivel: true })

  const aparencia = {
    ...aparenciaInicial('cardapio', 'acai'),
    tipoDeFundo: 'solido' as const,
    corDeFundo: '#2b071d',
    corDoTexto: '#ead5dc',
    corDosTitulos: '#f7e9d8',
    corDeDestaque: '#f0cdb2',
    corDoBotao: '#321025',
    corDoLink: '#f0cdb2',
    corDaBorda: '#80506b',
    corDoCard: '#3c1028',
    fonte: 'moderna',
    fonteDosTitulos: 'serif',
    titulosEmItalico: true,
    composicao: 'minimalista' as const,
    varianteDoCabecalho: 'transparente' as const,
    varianteDoRodape: 'navegacao' as const,
    estiloDosBotoes: 'pilula' as const,
    larguraDaPagina: 'total' as const,
    larguraMaxima: 1180,
    espacamento: 0,
    raioDaBorda: 15,
    sombra: 'nenhuma' as const,
    contornos: 'nenhum' as const,
    fundoUniforme: true,
    pesoDosTitulos: 400,
    espacoEntreLetras: -4,
  }

  return {
    versao: 1,
    nome: 'Açaí da Thaís',
    tipo: 'cardapio',
    segmento: 'acai',
    paginas: [{
      id: idNovo('pagina'),
      titulo: 'Início',
      slug: '/',
      inicial: true,
      secoes: [
        {
          // Identificador estável do modelo: permite reproduzir o protótipo sem afetar os demais sites.
          id: 'acai-da-thais-inicio',
          titulo: 'Início',
          visivel: true,
          estilo: { alturaDaSecao: 'tela', alinhamentoVertical: 'centro', disposicao: 'a-direita' },
          componentes: [
            componente('titulo', { id: 'acai-da-thais-titulo', titulo: 'Chuva de sabor\nem cada copo.', estilo: { alinhamento: 'esquerda' } }),
            componente('texto', { texto: 'Açaí cremoso, do seu jeito.' }),
            componente('botao', { titulo: 'Ver cardápio ↘', link: '#cardapio', estilo: { corDoBotao: '#f0cdb2' } }),
            componente('fluxo', {
              titulo: '',
              midia: ACAI_MAO_E_COPO,
              fluxo: { ...configDoFluxoPadrao('cascata'), texturaLiquido: ACAI_TEXTURA_LIQUIDO, limites: ACAI_LIMITES, limitesInicio: ACAI_LIMITES_INICIO, corte: 426, movimentoInterno: true, movimentoDesdeColuna: 165, movimentoDesdeLinha: 178 },
            }),
          ],
        },
        {
          id: 'cardapio',
          titulo: 'Cardápio',
          visivel: true,
          componentes: [
            componente('cardapio', {
              titulo: 'Cardápio.',
              subtitulo: 'Escolha seu tamanho e personalize seu copo.',
              texto: 'Escolha seus complementos no pedido, logo abaixo.',
              cardapio: {
                categorias: [{ id: categoriaAcai, nome: 'Açaí' }, { id: categoriaSorvete, nome: 'Sorvetes' }],
                produtos: [
                  produto('acai-300', categoriaAcai, 'Açaí', '300 ml', 1200, ACAI_300),
                  produto('acai-500', categoriaAcai, 'Açaí', '500 ml', 1600, ACAI_500),
                  produto('acai-600', categoriaAcai, 'Açaí', '600 ml', 1900, ACAI_600),
                  produto('sorvete-300', categoriaSorvete, 'Sorvete', '300 ml', 1000, SORVETE),
                  produto('sorvete-500', categoriaSorvete, 'Sorvete', '500 ml', 1400, SORVETE),
                  produto('sorvete-600', categoriaSorvete, 'Sorvete', '600 ml', 1700, SORVETE),
                ],
                complementos: [
                  complemento('leite-condensado', 'Leite condensado', 200),
                  complemento('leite-po', 'Leite em pó', 200),
                  complemento('pacoca', 'Paçoca', 200),
                  complemento('granola', 'Granola', 200),
                  complemento('banana', 'Banana', 200),
                  complemento('morango', 'Morango', 300),
                  complemento('nutella', 'Nutella', 400),
                ],
              },
            }),
          ],
        },
      ],
    }],
    aparencia,
  }
}
