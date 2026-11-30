import type { PortfolioDocument } from '../compartilhado/tipos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'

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
    return portfolio
  }

  async buscarProprio(usuarioId: string) {
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    return portfolio
  }

  async salvar(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    publicado: boolean,
  ) {
    try {
      return await this.repositorio.salvarPortfolio(
        usuarioId,
        revisaoEsperada,
        conteudo,
        publicado,
      )
    } catch (error: any) {
      if (error.message === 'CONFLITO_REVISAO') {
        throw new ErroPortfolioUsuario('CONFLITO_REVISAO')
      }
      throw error
    }
  }
}
