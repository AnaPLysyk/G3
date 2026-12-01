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

const TIPOS_DE_SITE = ['portfolio', 'produto', 'cardapio', 'apresentacao', 'projeto']

export interface ExemploDeSite {
  endereco: string
  titulo: string
  tipo: string | null
  destaque: boolean
  atualizadoEm: string
}

// O título do exemplo é o nome que a dona deu ao próprio site, não o nome do cadastro.
function dadosDoEditor(estadoDoEditor?: string): { nome?: string; tipo?: string } {
  if (!estadoDoEditor) return {}
  try {
    const estado = JSON.parse(estadoDoEditor)
    return {
      nome: typeof estado?.identity?.name === 'string' ? estado.identity.name : undefined,
      tipo: typeof estado?.tipo === 'string' ? estado.tipo : undefined,
    }
  } catch {
    return {}
  }
}

export class PortfolioUsuarioService {
  constructor(private readonly repositorio: RepositorioPlataforma) {}

  async definirEmExemplos(usuarioId: string, mostrar: boolean) {
    try {
      await this.repositorio.definirEmExemplos(usuarioId, mostrar)
    } catch (error: any) {
      if (error.message === 'PORTFOLIO_NAO_ENCONTRADO') {
        throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
      }
      throw error
    }
    return { mostrar }
  }

  async listarExemplos(limite = 48): Promise<ExemploDeSite[]> {
    const linhas = await this.repositorio.listarExemplos(limite)
    return linhas.map((linha) => {
      const { nome, tipo } = dadosDoEditor(linha.estadoDoEditor)
      const titulo = (nome?.trim() || linha.nomeDoPerfil?.trim() || 'Site sem nome').slice(0, 80)
      return {
        endereco: linha.endereco,
        titulo,
        tipo: tipo && TIPOS_DE_SITE.includes(tipo) ? tipo : null,
        destaque: linha.ehAdministradora,
        atualizadoEm: linha.atualizadoEm,
      }
    })
  }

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
