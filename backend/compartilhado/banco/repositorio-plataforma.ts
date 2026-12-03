import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import type {
  DestinoDoSalvamento,
  LinhaDeExemplo,
  PortfolioUsuario,
  DesafioCodigoAutenticacao,
  EstadoOAuthGoogle,
  EventoEnvioEmail,
  FiltroContatos,
  FiltroEventosEnvioEmail,
  MensagemContato,
  PerfilGoogle,
  ResultadoCodigoAutenticacao,
  SessaoUsuario,
  StatusUsuario,
  TicketLoginGoogle,
  TipoCodigoAutenticacao,
  Usuario,
} from '../contratos.js'
import { DOMINIO_DAS_CONTAS_DE_EXEMPLO } from '../contratos.js'
import type { PortfolioDocument } from '../tipos.js'

export interface RepositorioPlataforma {
  buscarUsuarioPorEmail(email: string): Promise<Usuario | undefined>
  buscarUsuarioPorId(id: string): Promise<Usuario | undefined>
  listarUsuarios(): Promise<Usuario[]>
  criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario): Promise<void>
  atualizarEmailUsuario(usuarioId: string, email: string): Promise<void>
  atualizarSenha(usuarioId: string, senhaHash: string): Promise<void>
  atualizarNomeUsuario(usuarioId: string, nome: string): Promise<void>
  /** Apaga a conta e tudo que é dela (site, sessões, vínculo Google). No PostgreSQL o ON DELETE CASCADE faz o resto. */
  excluirUsuario(usuarioId: string): Promise<void>
  atualizarStatusUsuario(usuarioId: string, status: StatusUsuario): Promise<void>
  /** Sem endereço, devolve o site mais antigo da conta (o principal). */
  buscarPortfolioPorUsuario(usuarioId: string, endereco?: string): Promise<PortfolioUsuario | undefined>
  /** Todos os sites da conta, do mais antigo para o mais novo. */
  listarPortfoliosDoUsuario(usuarioId: string): Promise<PortfolioUsuario[]>
  criarPortfolio(portfolio: PortfolioUsuario): Promise<void>
  excluirPortfolio(usuarioId: string, endereco: string): Promise<void>
  buscarPortfolioPublicado(endereco: string): Promise<PortfolioUsuario | undefined>
  salvarPortfolio(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
  ): Promise<PortfolioUsuario>
  definirEmExemplos(usuarioId: string, valor: boolean, endereco?: string): Promise<void>
  /** Todos os sites publicados de contas ativas, exceto os que o dono ocultou. */
  listarExemplos(): Promise<LinhaDeExemplo[]>
  criarSessao(sessao: SessaoUsuario): Promise<void>
  sessaoAtiva(sessaoId: string, usuarioId: string): Promise<boolean>
  listarSessoes(usuarioId: string): Promise<SessaoUsuario[]>
  encerrarSessao(sessaoId: string, usuarioId: string): Promise<void>
  encerrarSessoesDoUsuario(usuarioId: string): Promise<void>
  criarCodigoAutenticacao(desafio: DesafioCodigoAutenticacao): Promise<boolean>
  verificarCodigoAutenticacao(
    email: string,
    tipo: TipoCodigoAutenticacao,
    codigoHash: string,
  ): Promise<ResultadoCodigoAutenticacao>
  redefinirSenhaComCodigo(email: string, codigoHash: string, senhaHash: string): Promise<string | undefined>
  removerCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao): Promise<void>
  /** Limites de tentativa e de envio ficam no banco: reiniciar o serviço não zera a proteção. */
  registrarTentativaAutenticacao(chave: string): Promise<void>
  contarTentativasAutenticacao(chave: string, janelaMs: number): Promise<number>
  limparTentativasAutenticacao(chave: string): Promise<void>
  registrarEventoEnvioEmail(evento: EventoEnvioEmail): Promise<void>
  contarEventosEnvioEmail(filtro: FiltroEventosEnvioEmail): Promise<number>
  /** Formulário de contato dos sites publicados. Apagar o site apaga as mensagens dele. */
  criarContato(contato: MensagemContato): Promise<void>
  buscarContato(id: string): Promise<MensagemContato | undefined>
  /** Mais recentes primeiro. `total` ignora a paginação. */
  listarContatos(portfolioId: string, limite: number, deslocamento: number): Promise<{ itens: MensagemContato[]; total: number }>
  contarContatos(filtro: FiltroContatos): Promise<number>
  definirContatoLido(id: string, lida: boolean): Promise<MensagemContato | undefined>
  marcarAvisoDeContatoEnviado(id: string): Promise<void>
  buscarUsuarioPorGoogle(subject: string): Promise<Usuario | undefined>
  vincularGoogle(usuarioId: string, subject: string, email: string): Promise<void>
  criarUsuarioGoogleComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario, subject: string): Promise<void>
  criarEstadoOAuthGoogle(estado: EstadoOAuthGoogle): Promise<void>
  consumirEstadoOAuthGoogle(hashEstado: string): Promise<EstadoOAuthGoogle | undefined>
  criarTicketLoginGoogle(ticket: TicketLoginGoogle): Promise<void>
  consumirTicketLoginGoogle(hashTicket: string): Promise<string | undefined>
  fechar(): Promise<void>
}

const copiar = <T>(valor: T): T => structuredClone(valor)

// Mesma retenção usada nas tabelas do PostgreSQL, para os dois repositórios se comportarem igual.
const RETENCAO_TENTATIVAS_MS = 24 * 60 * 60 * 1000
const RETENCAO_EVENTOS_ENVIO_MS = 7 * 24 * 60 * 60 * 1000

// Para o visitante e para a galeria, o "conteúdo" do site é a versão publicada, não o rascunho.
function comVersaoPublicada(portfolio: PortfolioUsuario): PortfolioUsuario {
  const { conteudoPublicado, ...resto } = copiar(portfolio)
  return { ...resto, conteudo: conteudoPublicado ?? resto.conteudo }
}

export class RepositorioPlataformaEmMemoria implements RepositorioPlataforma {
  private usuarios = new Map<string, Usuario>()
  private portfolios = new Map<string, PortfolioUsuario>()
  private sessoes = new Map<string, SessaoUsuario>()
  private codigos = new Map<string, DesafioCodigoAutenticacao & { tentativas: number; criadoEm: string; consumido: boolean }>()
  private identidadesGoogle = new Map<string, { usuarioId: string; email: string }>()
  private estadosGoogle = new Map<string, EstadoOAuthGoogle & { consumido: boolean }>()
  private ticketsGoogle = new Map<string, TicketLoginGoogle & { consumido: boolean }>()
  private tentativasAutenticacao = new Map<string, number[]>()
  private eventosEnvioEmail: (EventoEnvioEmail & { criadoEm: number })[] = []
  private contatos = new Map<string, MensagemContato>()

  async buscarUsuarioPorEmail(email: string) {
    const usuario = [...this.usuarios.values()].find((item) => item.email === email)
    return usuario ? copiar(usuario) : undefined
  }

  async buscarUsuarioPorId(id: string) {
    const usuario = this.usuarios.get(id)
    return usuario ? copiar(usuario) : undefined
  }

  async listarUsuarios() {
    return [...this.usuarios.values()].map(copiar)
  }

  async criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario) {
    if (await this.buscarUsuarioPorEmail(usuario.email)) throw new Error('EMAIL_EM_USO')
    if ([...this.portfolios.values()].some((item) => item.endereco === portfolio.endereco)) {
      throw new Error('ENDERECO_EM_USO')
    }
    this.usuarios.set(usuario.id, copiar(usuario))
    this.portfolios.set(portfolio.id, copiar(portfolio))
  }

  async atualizarSenha(usuarioId: string, senhaHash: string) {
    const usuario = this.usuarios.get(usuarioId)
    if (!usuario) return
    this.usuarios.set(usuarioId, { ...usuario, senhaHash })
  }

  async atualizarNomeUsuario(usuarioId: string, nome: string) {
    const usuario = this.usuarios.get(usuarioId)
    if (usuario) this.usuarios.set(usuarioId, { ...usuario, nome })
  }

  async excluirUsuario(usuarioId: string) {
    this.usuarios.delete(usuarioId)
    for (const [chave, portfolio] of this.portfolios) {
      if (portfolio.usuarioId !== usuarioId) continue
      this.portfolios.delete(chave)
      this.apagarContatosDoPortfolio(portfolio.id)
    }
    for (const [chave, sessao] of this.sessoes) if (sessao.usuarioId === usuarioId) this.sessoes.delete(chave)
    for (const [chave, identidade] of this.identidadesGoogle) if (identidade.usuarioId === usuarioId) this.identidadesGoogle.delete(chave)
  }

  async atualizarEmailUsuario(usuarioId: string, email: string) {
    const usuario = this.usuarios.get(usuarioId)
    if (!usuario) return
    if (await this.buscarUsuarioPorEmail(email)) throw new Error('EMAIL_EM_USO')
    this.usuarios.set(usuarioId, { ...usuario, email })
  }

  async atualizarStatusUsuario(usuarioId: string, status: StatusUsuario) {
    const usuario = this.usuarios.get(usuarioId)
    if (!usuario) return
    this.usuarios.set(usuarioId, { ...usuario, status })
  }

  private acharPortfolio(usuarioId: string, endereco?: string) {
    return [...this.portfolios.values()].find(
      (item) => item.usuarioId === usuarioId && (!endereco || item.endereco === endereco),
    )
  }

  async buscarPortfolioPorUsuario(usuarioId: string, endereco?: string) {
    const portfolio = this.acharPortfolio(usuarioId, endereco)
    return portfolio ? copiar(portfolio) : undefined
  }

  async listarPortfoliosDoUsuario(usuarioId: string) {
    return [...this.portfolios.values()].filter((item) => item.usuarioId === usuarioId).map(copiar)
  }

  async criarPortfolio(portfolio: PortfolioUsuario) {
    if ([...this.portfolios.values()].some((item) => item.endereco === portfolio.endereco)) {
      throw new Error('ENDERECO_EM_USO')
    }
    this.portfolios.set(portfolio.id, copiar(portfolio))
  }

  async excluirPortfolio(usuarioId: string, endereco: string) {
    const portfolio = this.acharPortfolio(usuarioId, endereco)
    if (!portfolio) return
    this.portfolios.delete(portfolio.id)
    this.apagarContatosDoPortfolio(portfolio.id)
  }

  private apagarContatosDoPortfolio(portfolioId: string) {
    for (const [id, contato] of this.contatos) if (contato.portfolioId === portfolioId) this.contatos.delete(id)
  }

  async buscarPortfolioPublicado(endereco: string) {
    const portfolio = [...this.portfolios.values()].find(
      (item) => item.endereco === endereco && item.publicado && item.conteudoPublicado,
    )
    return portfolio ? comVersaoPublicada(portfolio) : undefined
  }

  async salvarPortfolio(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
  ) {
    const atual = this.acharPortfolio(usuarioId, endereco)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    if (atual.revisao !== revisaoEsperada) throw new Error('CONFLITO_REVISAO')
    const salvo: PortfolioUsuario = {
      ...atual,
      conteudo: copiar(conteudo),
      revisao: atual.revisao + 1,
      atualizadoEm: new Date().toISOString(),
    }
    if (destino === 'publicar') {
      salvo.conteudoPublicado = copiar(conteudo)
      salvo.publicado = true
    } else if (destino === 'despublicar') {
      salvo.conteudoPublicado = undefined
      salvo.publicado = false
    } else if (destino === 'assistente' && atual.conteudoPublicado) {
      salvo.conteudoPublicado = { ...copiar(atual.conteudoPublicado), assistant: copiar(conteudo.assistant) }
    }
    this.portfolios.set(atual.id, salvo)
    return copiar(salvo)
  }

  async definirEmExemplos(usuarioId: string, valor: boolean, endereco?: string) {
    const atual = this.acharPortfolio(usuarioId, endereco)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    this.portfolios.set(atual.id, { ...atual, emExemplos: valor })
  }

  async listarExemplos(): Promise<LinhaDeExemplo[]> {
    const linhas: LinhaDeExemplo[] = []
    for (const portfolio of this.portfolios.values()) {
      const usuario = this.usuarios.get(portfolio.usuarioId)
      const ehAdministradora = usuario?.papel === 'administradora'
      if (!usuario || usuario.status !== 'ativo' || !portfolio.publicado || !portfolio.conteudoPublicado) continue
      if (!portfolio.emExemplos) continue
      linhas.push({
        usuarioId: portfolio.usuarioId,
        endereco: portfolio.endereco,
        atualizadoEm: portfolio.atualizadoEm,
        ehAdministradora,
        ehContaDeExemplo: usuario.email.endsWith(`@${DOMINIO_DAS_CONTAS_DE_EXEMPLO}`),
        nomeDoPerfil: portfolio.conteudoPublicado.profile?.name,
        nomeDoSite: portfolio.conteudoPublicado.website?.nome,
        tipoDoSite: portfolio.conteudoPublicado.website?.tipo,
        estadoDoEditor: portfolio.conteudoPublicado.prototypeState?.ana_portfolio_editor_v106,
      })
    }
    return linhas
      .sort((a, b) => Number(b.ehAdministradora) - Number(a.ehAdministradora) || b.atualizadoEm.localeCompare(a.atualizadoEm))
  }

  async criarSessao(sessao: SessaoUsuario) {
    this.sessoes.set(sessao.id, copiar({ ...sessao, criadoEm: sessao.criadoEm ?? new Date().toISOString() }))
  }

  async sessaoAtiva(sessaoId: string, usuarioId: string) {
    const sessao = this.sessoes.get(sessaoId)
    return Boolean(
      sessao &&
        sessao.usuarioId === usuarioId &&
        !sessao.encerradaEm &&
        new Date(sessao.expiraEm).getTime() > Date.now(),
    )
  }

  async listarSessoes(usuarioId: string) {
    return [...this.sessoes.values()]
      .filter((sessao) => sessao.usuarioId === usuarioId && !sessao.encerradaEm && new Date(sessao.expiraEm).getTime() > Date.now())
      .sort((a, b) => (b.criadoEm ?? '').localeCompare(a.criadoEm ?? ''))
      .map(copiar)
  }

  async encerrarSessao(sessaoId: string, usuarioId: string) {
    const sessao = this.sessoes.get(sessaoId)
    if (sessao?.usuarioId === usuarioId) {
      this.sessoes.set(sessaoId, { ...sessao, encerradaEm: new Date().toISOString() })
    }
  }

  async encerrarSessoesDoUsuario(usuarioId: string) {
    for (const [id, sessao] of this.sessoes) {
      if (sessao.usuarioId === usuarioId && !sessao.encerradaEm) {
        this.sessoes.set(id, { ...sessao, encerradaEm: new Date().toISOString() })
      }
    }
  }

  async criarCodigoAutenticacao(desafio: DesafioCodigoAutenticacao) {
    for (const [chave, atual] of this.codigos) {
      if (new Date(atual.expiraEm).getTime() <= Date.now()) this.codigos.delete(chave)
    }
    const chave = `${desafio.email}:${desafio.tipo}`
    const atual = this.codigos.get(chave)
    if (atual && Date.now() - new Date(atual.criadoEm).getTime() < 60_000) return false
    this.codigos.set(chave, { ...copiar(desafio), tentativas: 0, criadoEm: new Date().toISOString(), consumido: false })
    return true
  }

  async verificarCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao, codigoHash: string) {
    const chave = `${email}:${tipo}`
    const desafio = this.codigos.get(chave)
    if (!desafio || desafio.consumido || new Date(desafio.expiraEm).getTime() <= Date.now() || desafio.tentativas >= 5) {
      return { valido: false }
    }
    desafio.tentativas += 1
    if (desafio.codigoHash !== codigoHash) return { valido: false }
    desafio.consumido = true
    return { valido: true, dados: copiar(desafio.dados) }
  }

  async redefinirSenhaComCodigo(email: string, codigoHash: string, senhaHash: string) {
    const desafio = this.codigos.get(`${email}:redefinir_senha`)
    if (!desafio || desafio.consumido || new Date(desafio.expiraEm).getTime() <= Date.now() || desafio.tentativas >= 5) {
      return undefined
    }

    desafio.tentativas += 1
    if (desafio.codigoHash !== codigoHash) return undefined
    desafio.consumido = true

    const usuario = [...this.usuarios.values()].find(
      (item) => item.email === email && item.status === 'ativo' && item.emailVerificado !== false,
    )
    if (!usuario) return undefined

    this.usuarios.set(usuario.id, { ...usuario, senhaHash })
    for (const [id, sessao] of this.sessoes) {
      if (sessao.usuarioId === usuario.id && !sessao.encerradaEm) {
        this.sessoes.set(id, { ...sessao, encerradaEm: new Date().toISOString() })
      }
    }
    return usuario.email
  }

  async removerCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao) {
    this.codigos.delete(`${email}:${tipo}`)
  }

  async registrarTentativaAutenticacao(chave: string) {
    const agora = Date.now()
    const recentes = (this.tentativasAutenticacao.get(chave) ?? []).filter(
      (instante) => agora - instante < RETENCAO_TENTATIVAS_MS,
    )
    recentes.push(agora)
    this.tentativasAutenticacao.set(chave, recentes)
  }

  async contarTentativasAutenticacao(chave: string, janelaMs: number) {
    const agora = Date.now()
    return (this.tentativasAutenticacao.get(chave) ?? []).filter((instante) => agora - instante < janelaMs).length
  }

  async limparTentativasAutenticacao(chave: string) {
    this.tentativasAutenticacao.delete(chave)
  }

  async registrarEventoEnvioEmail(evento: EventoEnvioEmail) {
    const agora = Date.now()
    this.eventosEnvioEmail = this.eventosEnvioEmail.filter(
      (item) => agora - item.criadoEm < RETENCAO_EVENTOS_ENVIO_MS,
    )
    this.eventosEnvioEmail.push({ ...copiar(evento), criadoEm: agora })
  }

  async contarEventosEnvioEmail(filtro: FiltroEventosEnvioEmail) {
    const desde = new Date(filtro.desde).getTime()
    return this.eventosEnvioEmail.filter((item) =>
      item.criadoEm > desde &&
      (!filtro.emailHash || item.emailHash === filtro.emailHash) &&
      (!filtro.ipHash || item.ipHash === filtro.ipHash),
    ).length
  }

  async criarContato(contato: MensagemContato) {
    this.contatos.set(contato.id, copiar(contato))
  }

  async buscarContato(id: string) {
    const contato = this.contatos.get(id)
    return contato ? copiar(contato) : undefined
  }

  async listarContatos(portfolioId: string, limite: number, deslocamento: number) {
    const todos = [...this.contatos.values()]
      .filter((contato) => contato.portfolioId === portfolioId)
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
    return { itens: todos.slice(deslocamento, deslocamento + limite).map(copiar), total: todos.length }
  }

  async contarContatos(filtro: FiltroContatos) {
    const desde = new Date(filtro.desde).getTime()
    return [...this.contatos.values()].filter((contato) =>
      new Date(contato.criadaEm).getTime() > desde &&
      (!filtro.portfolioId || contato.portfolioId === filtro.portfolioId) &&
      (!filtro.ipHash || contato.ipHash === filtro.ipHash) &&
      (!filtro.apenasComAviso || contato.avisoEnviado),
    ).length
  }

  async definirContatoLido(id: string, lida: boolean) {
    const contato = this.contatos.get(id)
    if (!contato) return undefined
    contato.lidaEm = lida ? new Date().toISOString() : undefined
    return copiar(contato)
  }

  async marcarAvisoDeContatoEnviado(id: string) {
    const contato = this.contatos.get(id)
    if (contato) contato.avisoEnviado = true
  }

  async buscarUsuarioPorGoogle(subject: string) {
    const identidade = this.identidadesGoogle.get(subject)
    return identidade ? this.buscarUsuarioPorId(identidade.usuarioId) : undefined
  }

  async vincularGoogle(usuarioId: string, subject: string, email: string) {
    const existente = this.identidadesGoogle.get(subject)
    if (existente && existente.usuarioId !== usuarioId) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
    if ([...this.identidadesGoogle.entries()].some(([id, identidade]) => id !== subject && identidade.usuarioId === usuarioId)) {
      throw new Error('IDENTIDADE_GOOGLE_EM_USO')
    }
    this.identidadesGoogle.set(subject, { usuarioId, email })
  }

  async criarUsuarioGoogleComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario, subject: string) {
    if (this.identidadesGoogle.has(subject)) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
    await this.criarUsuarioComPortfolio(usuario, portfolio)
    this.identidadesGoogle.set(subject, { usuarioId: usuario.id, email: usuario.email })
  }

  async criarEstadoOAuthGoogle(estado: EstadoOAuthGoogle) {
    for (const [hash, atual] of this.estadosGoogle) {
      if (new Date(atual.expiraEm).getTime() <= Date.now()) this.estadosGoogle.delete(hash)
    }
    this.estadosGoogle.set(estado.hashEstado, { ...copiar(estado), consumido: false })
  }

  async consumirEstadoOAuthGoogle(hashEstado: string) {
    const estado = this.estadosGoogle.get(hashEstado)
    if (!estado || estado.consumido || new Date(estado.expiraEm).getTime() <= Date.now()) return undefined
    estado.consumido = true
    const { consumido: _consumido, ...resultado } = estado
    return copiar(resultado)
  }

  async criarTicketLoginGoogle(ticket: TicketLoginGoogle) {
    for (const [hash, atual] of this.ticketsGoogle) {
      if (new Date(atual.expiraEm).getTime() <= Date.now()) this.ticketsGoogle.delete(hash)
    }
    this.ticketsGoogle.set(ticket.hashTicket, { ...copiar(ticket), consumido: false })
  }

  async consumirTicketLoginGoogle(hashTicket: string) {
    const ticket = this.ticketsGoogle.get(hashTicket)
    if (!ticket || ticket.consumido || new Date(ticket.expiraEm).getTime() <= Date.now()) return undefined
    ticket.consumido = true
    return ticket.usuarioId
  }

  async fechar() {}
}

const mapearUsuario = (linha: any): Usuario => ({
  id: linha.id,
  nome: linha.nome,
  email: linha.email,
  senhaHash: linha.senha_hash,
  emailVerificado: linha.email_verificado !== false,
  papel: linha.papel,
  status: linha.status,
  criadoEm: linha.criado_em.toISOString(),
})

const mapearPortfolio = (linha: any): PortfolioUsuario => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  endereco: linha.endereco,
  conteudo: linha.conteudo,
  conteudoPublicado: linha.conteudo_publicado ?? undefined,
  publicado: linha.publicado,
  emExemplos: Boolean(linha.em_exemplos),
  revisao: linha.revisao,
  atualizadoEm: linha.atualizado_em.toISOString(),
})

const mapearContato = (linha: any): MensagemContato => ({
  id: linha.id,
  portfolioId: linha.portfolio_id,
  nome: linha.nome,
  email: linha.email,
  mensagem: linha.mensagem,
  ipHash: linha.ip_hash,
  criadaEm: linha.criada_em.toISOString(),
  lidaEm: linha.lida_em ? linha.lida_em.toISOString() : undefined,
  avisoEnviado: linha.aviso_enviado,
})

export class RepositorioPlataformaPostgres implements RepositorioPlataforma {
  private readonly pool: Pool

  constructor(databaseUrl: string) {
    this.pool = new Pool({ connectionString: databaseUrl, max: 5 })
    // O Neon fecha conexões ociosas ao suspender; sem este handler o Node derruba o processo.
    this.pool.on('error', (erro) => console.error('Conexão ociosa com o PostgreSQL encerrada:', erro.message))
  }

  async buscarUsuarioPorEmail(email: string) {
    const result = await this.pool.query('SELECT * FROM usuarios WHERE email = $1', [email])
    return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
  }

  async buscarUsuarioPorId(id: string) {
    const result = await this.pool.query('SELECT * FROM usuarios WHERE id = $1', [id])
    return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
  }

  async listarUsuarios() {
    const result = await this.pool.query('SELECT * FROM usuarios ORDER BY criado_em')
    return result.rows.map(mapearUsuario)
  }

  async criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `INSERT INTO usuarios (id, nome, email, senha_hash, email_verificado, papel, status, criado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [usuario.id, usuario.nome, usuario.email, usuario.senhaHash, usuario.emailVerificado !== false, usuario.papel, usuario.status, usuario.criadoEm],
      )
      await client.query(
        `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          portfolio.id,
          portfolio.usuarioId,
          portfolio.endereco,
          portfolio.conteudo,
          portfolio.conteudoPublicado ?? null,
          portfolio.publicado,
          portfolio.emExemplos,
          portfolio.revisao,
          portfolio.atualizadoEm,
        ],
      )
      await client.query('COMMIT')
    } catch (error: any) {
      await client.query('ROLLBACK')
      if (error.code === '23505') throw new Error('EMAIL_OU_ENDERECO_EM_USO')
      throw error
    } finally {
      client.release()
    }
  }

  async atualizarSenha(usuarioId: string, senhaHash: string) {
    await this.pool.query('UPDATE usuarios SET senha_hash = $2 WHERE id = $1', [usuarioId, senhaHash])
  }

  async atualizarNomeUsuario(usuarioId: string, nome: string) {
    await this.pool.query('UPDATE usuarios SET nome = $2 WHERE id = $1', [usuarioId, nome])
  }

  async excluirUsuario(usuarioId: string) {
    await this.pool.query('DELETE FROM usuarios WHERE id = $1', [usuarioId])
  }

  async atualizarEmailUsuario(usuarioId: string, email: string) {
    await this.pool.query('UPDATE usuarios SET email = $2 WHERE id = $1', [usuarioId, email])
  }

  async atualizarStatusUsuario(usuarioId: string, status: StatusUsuario) {
    await this.pool.query('UPDATE usuarios SET status = $2 WHERE id = $1', [usuarioId, status])
  }

  async buscarPortfolioPorUsuario(usuarioId: string, endereco?: string) {
    const result = await this.pool.query(
      `SELECT * FROM portfolios WHERE usuario_id = $1 AND ($2::text IS NULL OR endereco = $2)
       ORDER BY criado_em, id LIMIT 1`,
      [usuarioId, endereco ?? null],
    )
    return result.rows[0] ? mapearPortfolio(result.rows[0]) : undefined
  }

  async listarPortfoliosDoUsuario(usuarioId: string) {
    const result = await this.pool.query('SELECT * FROM portfolios WHERE usuario_id = $1 ORDER BY criado_em, id', [usuarioId])
    return result.rows.map(mapearPortfolio)
  }

  async criarPortfolio(portfolio: PortfolioUsuario) {
    try {
      await this.pool.query(
        `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [portfolio.id, portfolio.usuarioId, portfolio.endereco, portfolio.conteudo, portfolio.conteudoPublicado ?? null,
          portfolio.publicado, portfolio.emExemplos, portfolio.revisao, portfolio.atualizadoEm],
      )
    } catch (error: any) {
      if (error.code === '23505') throw new Error('ENDERECO_EM_USO')
      throw error
    }
  }

  async excluirPortfolio(usuarioId: string, endereco: string) {
    await this.pool.query('DELETE FROM portfolios WHERE usuario_id = $1 AND endereco = $2', [usuarioId, endereco])
  }

  async buscarPortfolioPublicado(endereco: string) {
    const result = await this.pool.query(
      'SELECT * FROM portfolios WHERE endereco = $1 AND publicado = true AND conteudo_publicado IS NOT NULL',
      [endereco],
    )
    return result.rows[0] ? comVersaoPublicada(mapearPortfolio(result.rows[0])) : undefined
  }

  async salvarPortfolio(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
  ) {
    // Cada destino muda só o que precisa: o rascunho (conteudo) sempre; a versão publicada só ao publicar.
    const alteracoesDaPublicacao: Record<DestinoDoSalvamento, string> = {
      rascunho: '',
      publicar: ', conteudo_publicado = $3, publicado = true',
      despublicar: ', conteudo_publicado = NULL, publicado = false',
      assistente: `, conteudo_publicado = CASE WHEN conteudo_publicado IS NULL THEN NULL
                     ELSE jsonb_set(conteudo_publicado, '{assistant}', $3::jsonb -> 'assistant') END`,
    }
    const result = await this.pool.query(
      `UPDATE portfolios
       SET conteudo = $3, revisao = revisao + 1, atualizado_em = NOW()${alteracoesDaPublicacao[destino]}
       WHERE id = (SELECT id FROM portfolios WHERE usuario_id = $1 AND ($4::text IS NULL OR endereco = $4)
                   ORDER BY criado_em, id LIMIT 1)
         AND revisao = $2
       RETURNING *`,
      [usuarioId, revisaoEsperada, conteudo, endereco ?? null],
    )
    if (result.rows[0]) return mapearPortfolio(result.rows[0])
    const atual = await this.buscarPortfolioPorUsuario(usuarioId, endereco)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    throw new Error('CONFLITO_REVISAO')
  }

  async definirEmExemplos(usuarioId: string, valor: boolean, endereco?: string) {
    // Não mexe em revisao nem em conteudo: é uma escolha da dona, separada da edição do site.
    const result = await this.pool.query(
      `UPDATE portfolios SET em_exemplos = $2
        WHERE id = (SELECT id FROM portfolios WHERE usuario_id = $1 AND ($3::text IS NULL OR endereco = $3)
                    ORDER BY criado_em, id LIMIT 1)`,
      [usuarioId, valor, endereco ?? null],
    )
    if (result.rowCount === 0) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
  }

  async listarExemplos(): Promise<LinhaDeExemplo[]> {
    const result = await this.pool.query(
      `SELECT p.endereco,
              p.usuario_id,
              p.atualizado_em,
              (u.papel = 'administradora') AS eh_administradora,
              (u.email LIKE $1) AS eh_conta_de_exemplo,
              p.conteudo_publicado->'profile'->>'name' AS nome_do_perfil,
              p.conteudo_publicado->'website'->>'nome' AS nome_do_site,
              p.conteudo_publicado->'website'->>'tipo' AS tipo_do_site,
              p.conteudo_publicado->'prototypeState'->>'ana_portfolio_editor_v106' AS estado_do_editor
         FROM portfolios p
         JOIN usuarios u ON u.id = p.usuario_id
        WHERE p.publicado AND p.conteudo_publicado IS NOT NULL AND u.status = 'ativo' AND p.em_exemplos
        ORDER BY (u.papel = 'administradora') DESC, p.atualizado_em DESC
      `,
      [`%@${DOMINIO_DAS_CONTAS_DE_EXEMPLO}`],
    )
    return result.rows.map((linha): LinhaDeExemplo => ({
      usuarioId: linha.usuario_id,
      endereco: linha.endereco,
      atualizadoEm: linha.atualizado_em.toISOString(),
      ehAdministradora: linha.eh_administradora,
      ehContaDeExemplo: linha.eh_conta_de_exemplo,
      nomeDoPerfil: linha.nome_do_perfil ?? undefined,
      nomeDoSite: linha.nome_do_site ?? undefined,
      tipoDoSite: linha.tipo_do_site ?? undefined,
      estadoDoEditor: linha.estado_do_editor ?? undefined,
    }))
  }

  async criarSessao(sessao: SessaoUsuario) {
    await this.pool.query(
      `INSERT INTO sessoes (id, usuario_id, token_hash, expiracao)
       VALUES ($1, $2, $3, $4)`,
      [sessao.id, sessao.usuarioId, sessao.tokenHash, sessao.expiraEm],
    )
  }

  async listarSessoes(usuarioId: string) {
    const result = await this.pool.query(
      `SELECT id, usuario_id, token_hash, expiracao, criado_em, encerrada_em
         FROM sessoes
        WHERE usuario_id = $1 AND encerrada_em IS NULL AND expiracao > NOW()
        ORDER BY criado_em DESC`,
      [usuarioId],
    )
    return result.rows.map((linha): SessaoUsuario => ({
      id: linha.id,
      usuarioId: linha.usuario_id,
      tokenHash: linha.token_hash,
      expiraEm: linha.expiracao.toISOString(),
      criadoEm: linha.criado_em.toISOString(),
      encerradaEm: linha.encerrada_em?.toISOString(),
    }))
  }

  async sessaoAtiva(sessaoId: string, usuarioId: string) {
    const result = await this.pool.query(
      `SELECT 1 FROM sessoes
       WHERE id = $1 AND usuario_id = $2 AND encerrada_em IS NULL AND expiracao > NOW()`,
      [sessaoId, usuarioId],
    )
    return result.rowCount === 1
  }

  async encerrarSessao(sessaoId: string, usuarioId: string) {
    await this.pool.query(
      'UPDATE sessoes SET encerrada_em = NOW() WHERE id = $1 AND usuario_id = $2',
      [sessaoId, usuarioId],
    )
  }

  async encerrarSessoesDoUsuario(usuarioId: string) {
    await this.pool.query(
      'UPDATE sessoes SET encerrada_em = NOW() WHERE usuario_id = $1 AND encerrada_em IS NULL',
      [usuarioId],
    )
  }

  async criarCodigoAutenticacao(desafio: DesafioCodigoAutenticacao) {
    await this.pool.query('DELETE FROM codigos_autenticacao WHERE expira_em <= NOW()')
    const result = await this.pool.query(
      `INSERT INTO codigos_autenticacao
         (email, tipo, codigo_hash, dados, expira_em, enviado_em, tentativas, consumido_em)
       VALUES ($1, $2, $3, $4, $5, NOW(), 0, NULL)
       ON CONFLICT (email, tipo) DO UPDATE
         SET codigo_hash = EXCLUDED.codigo_hash,
             dados = EXCLUDED.dados,
             expira_em = EXCLUDED.expira_em,
             enviado_em = NOW(),
             tentativas = 0,
             consumido_em = NULL
       WHERE codigos_autenticacao.enviado_em <= NOW() - INTERVAL '60 seconds'
       RETURNING email`,
      [desafio.email, desafio.tipo, desafio.codigoHash, desafio.dados ?? null, desafio.expiraEm],
    )
    return result.rowCount === 1
  }

  async verificarCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao, codigoHash: string) {
    const result = await this.pool.query(
      `UPDATE codigos_autenticacao
          SET tentativas = tentativas + 1,
              consumido_em = CASE WHEN codigo_hash = $3 THEN NOW() ELSE consumido_em END
        WHERE email = $1 AND tipo = $2 AND expira_em > NOW()
          AND consumido_em IS NULL AND tentativas < 5
        RETURNING dados, (codigo_hash = $3) AS valido`,
      [email, tipo, codigoHash],
    )
    const linha = result.rows[0]
    return linha?.valido
      ? { valido: true, dados: linha.dados ?? undefined }
      : { valido: false }
  }

  async redefinirSenhaComCodigo(email: string, codigoHash: string, senhaHash: string) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const resultadoCodigo = await client.query(
        `SELECT codigo_hash, tentativas
           FROM codigos_autenticacao
          WHERE email = $1 AND tipo = 'redefinir_senha'
            AND expira_em > NOW() AND consumido_em IS NULL
          FOR UPDATE`,
        [email],
      )
      const codigo = resultadoCodigo.rows[0]
      if (!codigo || codigo.tentativas >= 5) {
        await client.query('COMMIT')
        return undefined
      }

      await client.query(
        `UPDATE codigos_autenticacao SET tentativas = tentativas + 1
          WHERE email = $1 AND tipo = 'redefinir_senha'`,
        [email],
      )
      if (codigo.codigo_hash !== codigoHash) {
        await client.query('COMMIT')
        return undefined
      }

      const usuario = await client.query(
        `UPDATE usuarios SET senha_hash = $2
          WHERE email = $1 AND status = 'ativo' AND email_verificado = TRUE
          RETURNING id`,
        [email, senhaHash],
      )
      await client.query(
        `UPDATE codigos_autenticacao SET consumido_em = NOW()
          WHERE email = $1 AND tipo = 'redefinir_senha'`,
        [email],
      )
      const linha = usuario.rows[0]
      if (!linha) {
        await client.query('COMMIT')
        return undefined
      }

      await client.query(
        'UPDATE sessoes SET encerrada_em = NOW() WHERE usuario_id = $1 AND encerrada_em IS NULL',
        [linha.id],
      )
      await client.query('COMMIT')
      return email
    } catch (erro) {
      await client.query('ROLLBACK')
      throw erro
    } finally {
      client.release()
    }
  }

  async removerCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao) {
    await this.pool.query('DELETE FROM codigos_autenticacao WHERE email = $1 AND tipo = $2', [email, tipo])
  }

  async registrarTentativaAutenticacao(chave: string) {
    await this.pool.query("DELETE FROM tentativas_autenticacao WHERE criado_em <= NOW() - INTERVAL '1 day'")
    await this.pool.query('INSERT INTO tentativas_autenticacao (chave) VALUES ($1)', [chave])
  }

  async contarTentativasAutenticacao(chave: string, janelaMs: number) {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM tentativas_autenticacao
        WHERE chave = $1 AND criado_em > NOW() - make_interval(secs => $2::double precision / 1000)`,
      [chave, janelaMs],
    )
    return result.rows[0].total as number
  }

  async limparTentativasAutenticacao(chave: string) {
    await this.pool.query('DELETE FROM tentativas_autenticacao WHERE chave = $1', [chave])
  }

  async registrarEventoEnvioEmail(evento: EventoEnvioEmail) {
    await this.pool.query("DELETE FROM eventos_envio_email WHERE criado_em <= NOW() - INTERVAL '7 days'")
    await this.pool.query(
      `INSERT INTO eventos_envio_email
         (email_hash, ip_hash, operacao, situacao, categoria, status_http, codigo_provedor,
          mensagem_sanitizada, identificador_provedor, correlacao)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        evento.emailHash,
        evento.ipHash ?? null,
        evento.operacao,
        evento.situacao,
        evento.categoria ?? null,
        evento.statusHttp ?? null,
        evento.codigoProvedor ?? null,
        evento.mensagemSanitizada ?? null,
        evento.identificadorProvedor ?? null,
        evento.correlacao ?? null,
      ],
    )
  }

  async contarEventosEnvioEmail(filtro: FiltroEventosEnvioEmail) {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM eventos_envio_email
        WHERE criado_em > $1
          AND ($2::text IS NULL OR email_hash = $2)
          AND ($3::text IS NULL OR ip_hash = $3)`,
      [filtro.desde, filtro.emailHash ?? null, filtro.ipHash ?? null],
    )
    return result.rows[0].total as number
  }

  async criarContato(contato: MensagemContato) {
    await this.pool.query(
      `INSERT INTO mensagens_contato (id, portfolio_id, nome, email, mensagem, ip_hash, criada_em, aviso_enviado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [contato.id, contato.portfolioId, contato.nome, contato.email, contato.mensagem, contato.ipHash, contato.criadaEm, contato.avisoEnviado],
    )
  }

  async buscarContato(id: string) {
    const result = await this.pool.query('SELECT * FROM mensagens_contato WHERE id = $1', [id])
    return result.rows[0] ? mapearContato(result.rows[0]) : undefined
  }

  async listarContatos(portfolioId: string, limite: number, deslocamento: number) {
    const itens = await this.pool.query(
      'SELECT * FROM mensagens_contato WHERE portfolio_id = $1 ORDER BY criada_em DESC, id LIMIT $2 OFFSET $3',
      [portfolioId, limite, deslocamento],
    )
    const total = await this.pool.query('SELECT COUNT(*)::int AS total FROM mensagens_contato WHERE portfolio_id = $1', [portfolioId])
    return { itens: itens.rows.map(mapearContato), total: total.rows[0].total as number }
  }

  async contarContatos(filtro: FiltroContatos) {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM mensagens_contato
        WHERE criada_em > $1
          AND ($2::uuid IS NULL OR portfolio_id = $2)
          AND ($3::text IS NULL OR ip_hash = $3)
          AND ($4::boolean IS NOT TRUE OR aviso_enviado)`,
      [filtro.desde, filtro.portfolioId ?? null, filtro.ipHash ?? null, filtro.apenasComAviso ?? null],
    )
    return result.rows[0].total as number
  }

  async definirContatoLido(id: string, lida: boolean) {
    const result = await this.pool.query(
      'UPDATE mensagens_contato SET lida_em = CASE WHEN $2::boolean THEN NOW() ELSE NULL END WHERE id = $1 RETURNING *',
      [id, lida],
    )
    return result.rows[0] ? mapearContato(result.rows[0]) : undefined
  }

  async marcarAvisoDeContatoEnviado(id: string) {
    await this.pool.query('UPDATE mensagens_contato SET aviso_enviado = TRUE WHERE id = $1', [id])
  }

  async buscarUsuarioPorGoogle(subject: string) {
    const result = await this.pool.query(
      `SELECT u.* FROM usuarios u
         JOIN identidades_externas i ON i.usuario_id = u.id
        WHERE i.provedor = 'google' AND i.id_externo = $1`,
      [subject],
    )
    return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
  }

  async vincularGoogle(usuarioId: string, subject: string, email: string) {
    try {
      await this.pool.query(
        `INSERT INTO identidades_externas (provedor, id_externo, usuario_id, email)
         VALUES ('google', $1, $2, $3)
         ON CONFLICT (provedor, id_externo) DO NOTHING`,
        [subject, usuarioId, email],
      )
      const result = await this.pool.query(
        `SELECT usuario_id FROM identidades_externas
          WHERE provedor = 'google' AND id_externo = $1`,
        [subject],
      )
      if (result.rows[0]?.usuario_id !== usuarioId) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
    } catch (error: any) {
      if (error.code === '23505') throw new Error('IDENTIDADE_GOOGLE_EM_USO')
      throw error
    }
  }

  async criarUsuarioGoogleComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario, subject: string) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `INSERT INTO usuarios (id, nome, email, senha_hash, email_verificado, papel, status, criado_em)
         VALUES ($1, $2, $3, $4, TRUE, $5, $6, $7)`,
        [usuario.id, usuario.nome, usuario.email, usuario.senhaHash, usuario.papel, usuario.status, usuario.criadoEm],
      )
      await client.query(
        `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          portfolio.id,
          portfolio.usuarioId,
          portfolio.endereco,
          portfolio.conteudo,
          portfolio.conteudoPublicado ?? null,
          portfolio.publicado,
          portfolio.emExemplos,
          portfolio.revisao,
          portfolio.atualizadoEm,
        ],
      )
      await client.query(
        `INSERT INTO identidades_externas (provedor, id_externo, usuario_id, email)
         VALUES ('google', $1, $2, $3)`,
        [subject, usuario.id, usuario.email],
      )
      await client.query('COMMIT')
    } catch (error: any) {
      await client.query('ROLLBACK')
      if (error.code === '23505') throw new Error('IDENTIDADE_GOOGLE_OU_EMAIL_EM_USO')
      throw error
    } finally {
      client.release()
    }
  }

  async criarEstadoOAuthGoogle(estado: EstadoOAuthGoogle) {
    await this.pool.query('DELETE FROM estados_oauth_google WHERE expira_em <= NOW()')
    await this.pool.query(
      `INSERT INTO estados_oauth_google (hash_estado, modo, usuario_id, verificador_pkce, expira_em)
       VALUES ($1, $2, $3, $4, $5)`,
      [estado.hashEstado, estado.modo, estado.usuarioId ?? null, estado.verificadorPkce, estado.expiraEm],
    )
  }

  async consumirEstadoOAuthGoogle(hashEstado: string) {
    const result = await this.pool.query(
      `UPDATE estados_oauth_google SET consumido_em = NOW()
        WHERE hash_estado = $1 AND consumido_em IS NULL AND expira_em > NOW()
        RETURNING hash_estado, modo, usuario_id, verificador_pkce, expira_em`,
      [hashEstado],
    )
    const linha = result.rows[0]
    return linha
      ? {
          hashEstado: linha.hash_estado,
          modo: linha.modo,
          usuarioId: linha.usuario_id ?? undefined,
          verificadorPkce: linha.verificador_pkce,
          expiraEm: linha.expira_em.toISOString(),
        } satisfies EstadoOAuthGoogle
      : undefined
  }

  async criarTicketLoginGoogle(ticket: TicketLoginGoogle) {
    await this.pool.query('DELETE FROM tickets_login_google WHERE expira_em <= NOW()')
    await this.pool.query(
      `INSERT INTO tickets_login_google (hash_ticket, usuario_id, expira_em)
       VALUES ($1, $2, $3)`,
      [ticket.hashTicket, ticket.usuarioId, ticket.expiraEm],
    )
  }

  async consumirTicketLoginGoogle(hashTicket: string) {
    const result = await this.pool.query(
      `UPDATE tickets_login_google SET consumido_em = NOW()
        WHERE hash_ticket = $1 AND consumido_em IS NULL AND expira_em > NOW()
        RETURNING usuario_id`,
      [hashTicket],
    )
    return result.rows[0]?.usuario_id
  }

  async fechar() {
    await this.pool.end()
  }
}

export const criarRepositorioPlataforma = (): RepositorioPlataforma =>
  process.env.DATABASE_URL
    ? new RepositorioPlataformaPostgres(process.env.DATABASE_URL)
    : new RepositorioPlataformaEmMemoria()

export const criarPortfolioInicial = (
  usuarioId: string,
  endereco: string,
  conteudo: PortfolioDocument,
  publicado = false,
): PortfolioUsuario => ({
  id: randomUUID(),
  usuarioId,
  endereco,
  conteudo: copiar(conteudo),
  // Quem já nasce publicado (a administradora) começa com a versão publicada igual ao rascunho.
  conteudoPublicado: publicado ? copiar(conteudo) : undefined,
  publicado,
  emExemplos: true,
  revisao: 1,
  atualizadoEm: new Date().toISOString(),
})
