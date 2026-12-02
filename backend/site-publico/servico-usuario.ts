import type { DestinoDoSalvamento, PortfolioUsuario } from '../compartilhado/contratos.js'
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

// Compara dois conteúdos sem depender da ordem das chaves (o PostgreSQL pode reordená-las).
function textoEstavel(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(textoEstavel).join(',')}]`
  if (valor && typeof valor === 'object') {
    const registro = valor as Record<string, unknown>
    return `{${Object.keys(registro).sort().map((chave) => `${JSON.stringify(chave)}:${textoEstavel(registro[chave])}`).join(',')}}`
  }
  return JSON.stringify(valor) ?? 'null'
}

// A dona recebe o rascunho e a informação de que ele já está (ou não) no ar; a versão publicada
// em si não precisa ir junto.
function paraADona(portfolio: PortfolioUsuario) {
  const { conteudoPublicado, ...resto } = comEstadoVisualSeguro(portfolio)
  const alteracoesNaoPublicadas = !conteudoPublicado || textoEstavel(resto.conteudo) !== textoEstavel(conteudoPublicado)
  return { ...resto, alteracoesNaoPublicadas }
}

export class ErroPortfolioUsuario extends Error {
  constructor(public readonly codigo: string) {
    super(codigo)
  }
}

const TIPOS_DE_SITE = ['portfolio', 'produto', 'cardapio', 'loja', 'software', 'apresentacao', 'projeto', 'servicos', 'institucional', 'branco']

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

  async listarExemplos(): Promise<ExemploDeSite[]> {
    // A galeria é curada: só o portfólio da administradora e os sites-modelo oficiais. Os demais sites
    // publicados continuam no ar pelo próprio endereço, apenas não entram na lista.
    const linhas = (await this.repositorio.listarExemplos()).filter((linha) => linha.ehAdministradora || linha.ehContaDeExemplo)
    return linhas.map((linha) => {
      const { nome, tipo } = dadosDoEditor(linha.estadoDoEditor)
      const nomeDoSite = linha.nomeDoSite?.trim() || nome?.trim()
      const tipoDoSite = linha.tipoDoSite || tipo
      const titulo = (nomeDoSite || linha.nomeDoPerfil?.trim() || 'Site sem nome').slice(0, 80)
      return {
        endereco: linha.endereco,
        titulo,
        tipo: tipoDoSite && TIPOS_DE_SITE.includes(tipoDoSite) ? tipoDoSite : null,
        destaque: linha.ehAdministradora,
        atualizadoEm: linha.atualizadoEm,
      }
    })
  }

  async buscarPublicado(endereco: string) {
    // O repositório já devolve a versão publicada no lugar do rascunho.
    const portfolio = await this.repositorio.buscarPortfolioPublicado(endereco)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    return comEstadoVisualSeguro(portfolio)
  }

  async buscarProprio(usuarioId: string) {
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    return paraADona(portfolio)
  }

  // publicar=false grava só o rascunho; publicar=true também atualiza a versão que o visitante vê.
  async salvar(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    publicar: boolean,
  ) {
    return this.gravar(usuarioId, revisaoEsperada, conteudo, publicar ? 'publicar' : 'rascunho')
  }

  // Tira o site do ar. O rascunho continua intacto e a mesma URL volta ao publicar de novo.
  async despublicar(usuarioId: string, revisaoEsperada: number) {
    const atual = await this.buscarProprio(usuarioId)
    return this.gravar(usuarioId, revisaoEsperada, atual.conteudo, 'despublicar')
  }

  // Publicar o assistente leva só a parte do assistente para a versão pública do site.
  async salvarAssistentePublicado(usuarioId: string, revisaoEsperada: number, conteudo: PortfolioDocument) {
    return this.gravar(usuarioId, revisaoEsperada, conteudo, 'assistente')
  }

  private async gravar(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
  ) {
    try {
      const salvo = await this.repositorio.salvarPortfolio(
        usuarioId,
        revisaoEsperada,
        { ...conteudo, prototypeState: sanitizarEstadoVisual(conteudo.prototypeState) },
        destino,
      )
      return paraADona(salvo)
    } catch (error: any) {
      if (error.message === 'CONFLITO_REVISAO') {
        throw new ErroPortfolioUsuario('CONFLITO_REVISAO')
      }
      throw error
    }
  }
}
