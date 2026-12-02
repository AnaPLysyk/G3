import { createHash, randomUUID } from 'node:crypto'
import type { DestinoDoSalvamento, PortfolioUsuario } from '../compartilhado/contratos.js'
import type { PortfolioDocument } from '../compartilhado/tipos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import { criarPortfolioInicial } from '../compartilhado/banco/repositorio-plataforma.js'
import { criarPortfolioInicialEmBranco } from './banco/semente-portfolio.js'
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

export const LIMITE_DE_SITES_POR_CONTA = 5

const TIPOS_DE_SITE = ['portfolio', 'produto', 'cardapio', 'loja', 'software', 'apresentacao', 'projeto', 'servicos', 'institucional', 'branco']

export interface ExemploDeSite {
  endereco: string
  titulo: string
  tipo: string | null
  destaque: boolean
  // Identifica o dono sem expor o id da conta: sites com o mesmo "dono" formam um carrossel na galeria.
  dono: string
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

  async definirEmExemplos(usuarioId: string, mostrar: boolean, endereco?: string) {
    try {
      await this.repositorio.definirEmExemplos(usuarioId, mostrar, endereco)
    } catch (error: any) {
      if (error.message === 'PORTFOLIO_NAO_ENCONTRADO') {
        throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
      }
      throw error
    }
    return { mostrar }
  }

  async listarExemplos(): Promise<ExemploDeSite[]> {
    // Todo site publicado entra na galeria, a menos que o dono tenha desmarcado "Em exemplos".
    const linhas = await this.repositorio.listarExemplos()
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
        dono: createHash('sha256').update(linha.usuarioId).digest('hex').slice(0, 12),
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

  // Sem endereço, vale o site principal (o mais antigo) da conta.
  async buscarProprio(usuarioId: string, endereco?: string) {
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, endereco)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    return paraADona(portfolio)
  }

  // Resumo de cada site da conta para o seletor "Meus sites": sem o conteúdo completo.
  async listarDaConta(usuarioId: string) {
    const portfolios = await this.repositorio.listarPortfoliosDoUsuario(usuarioId)
    return portfolios.map((portfolio) => {
      const dona = paraADona(portfolio)
      const { nome } = dadosDoEditor(portfolio.conteudo.prototypeState?.ana_portfolio_editor_v106)
      return {
        endereco: dona.endereco,
        nome: (dona.conteudo.website?.nome?.trim() || nome?.trim() || dona.conteudo.profile?.name?.trim() || '').slice(0, 80),
        publicado: dona.publicado,
        alteracoesNaoPublicadas: dona.alteracoesNaoPublicadas,
        emExemplos: dona.emExemplos,
        atualizadoEm: dona.atualizadoEm,
      }
    })
  }

  // Todo site novo nasce em branco e como rascunho; o dono escolhe o tipo e o nome no editor.
  async criarSite(usuarioId: string) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario || usuario.papel === 'administradora') throw new ErroPortfolioUsuario('SITE_NAO_PERMITIDO')
    const atuais = await this.repositorio.listarPortfoliosDoUsuario(usuarioId)
    if (atuais.length >= LIMITE_DE_SITES_POR_CONTA) throw new ErroPortfolioUsuario('LIMITE_DE_SITES')

    const portfolio = criarPortfolioInicial(usuarioId, `site-${randomUUID().slice(0, 8)}`, criarPortfolioInicialEmBranco())
    await this.repositorio.criarPortfolio(portfolio)
    return paraADona(portfolio)
  }

  // A conta sempre fica com pelo menos um site, e o site da administradora nunca é apagado.
  async excluirSite(usuarioId: string, endereco: string) {
    const atuais = await this.repositorio.listarPortfoliosDoUsuario(usuarioId)
    if (!atuais.some((item) => item.endereco === endereco)) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    if (atuais.length <= 1) throw new ErroPortfolioUsuario('ULTIMO_SITE')
    await this.repositorio.excluirPortfolio(usuarioId, endereco)
  }

  // publicar=false grava só o rascunho; publicar=true também atualiza a versão que o visitante vê.
  async salvar(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    publicar: boolean,
    endereco?: string,
  ) {
    return this.gravar(usuarioId, revisaoEsperada, conteudo, publicar ? 'publicar' : 'rascunho', endereco)
  }

  // Tira o site do ar. O rascunho continua intacto e a mesma URL volta ao publicar de novo.
  async despublicar(usuarioId: string, revisaoEsperada: number, endereco?: string) {
    const atual = await this.buscarProprio(usuarioId, endereco)
    return this.gravar(usuarioId, revisaoEsperada, atual.conteudo, 'despublicar', endereco)
  }

  // Publicar o assistente leva só a parte do assistente para a versão pública do site.
  async salvarAssistentePublicado(usuarioId: string, revisaoEsperada: number, conteudo: PortfolioDocument, endereco?: string) {
    return this.gravar(usuarioId, revisaoEsperada, conteudo, 'assistente', endereco)
  }

  private async gravar(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
  ) {
    try {
      const salvo = await this.repositorio.salvarPortfolio(
        usuarioId,
        revisaoEsperada,
        { ...conteudo, prototypeState: sanitizarEstadoVisual(conteudo.prototypeState) },
        destino,
        endereco,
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
