import type { PortfolioDocument } from '../compartilhado/tipos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import { sanitizarEstadoVisual } from './sanitizar-estado-visual.js'

// Duas barreiras: ao salvar (nada sujo entra) e ao ler (limpa também o que foi salvo antes
// do filtro existir). A cópia evita alterar o objeto guardado no repositório.
function comEstadoVisualSeguro<T extends { conteudo: PortfolioDocument }>(portfolio: T): T {
  return {
    ...portfolio,
    conteudo: {
      ...portfolio.conteudo,
      prototypeState: sanitizarEstadoVisual(portfolio.conteudo.prototypeState),
    },
  }
}

export class ErroPortfolioUsuario extends Error {
  constructor(public readonly codigo: string) {
    super(codigo)
  }
}

export class PortfolioUsuarioService {
  constructor(private readonly repositorio: RepositorioPlataforma) {}

  async buscarPublicado(endereco: string) {
    const portfolio = await this.repositorio.buscarPortfolioPublicado(endereco)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    return comEstadoVisualSeguro(portfolio)
  }

  async buscarProprio(usuarioId: string) {
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    return comEstadoVisualSeguro(portfolio)
  }

  async salvar(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    publicado: boolean,
  ) {
    try {
      const salvo = await this.repositorio.salvarPortfolio(
        usuarioId,
        revisaoEsperada,
        { ...conteudo, prototypeState: sanitizarEstadoVisual(conteudo.prototypeState) },
        publicado,
      )
      return comEstadoVisualSeguro(salvo)
    } catch (error: any) {
      if (error.message === 'CONFLITO_REVISAO') {
        throw new ErroPortfolioUsuario('CONFLITO_REVISAO')
      }
      throw error
    }
  }
}
