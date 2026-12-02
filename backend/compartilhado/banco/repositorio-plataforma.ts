import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import type {
  DestinoDoSalvamento,
  LinhaDeExemplo,
  PortfolioUsuario,
  SessaoUsuario,
  StatusUsuario,
  Usuario,
} from '../contratos.js'
import type { PortfolioDocument } from '../tipos.js'

export interface RepositorioPlataforma {
  buscarUsuarioPorEmail(email: string): Promise<Usuario | undefined>
  buscarUsuarioPorId(id: string): Promise<Usuario | undefined>
  listarUsuarios(): Promise<Usuario[]>
  criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario): Promise<void>
  atualizarEmailUsuario(usuarioId: string, email: string): Promise<void>
  atualizarSenha(usuarioId: string, senhaHash: string): Promise<void>
  atualizarStatusUsuario(usuarioId: string, status: StatusUsuario): Promise<void>
  buscarPortfolioPorUsuario(usuarioId: string): Promise<PortfolioUsuario | undefined>
  buscarPortfolioPublicado(endereco: string): Promise<PortfolioUsuario | undefined>
  salvarPortfolio(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
  ): Promise<PortfolioUsuario>
  definirEmExemplos(usuarioId: string, valor: boolean): Promise<void>
  /** Todos os sites publicados de contas ativas, exceto os que a dona ocultou. */
  listarExemplos(): Promise<LinhaDeExemplo[]>
  criarSessao(sessao: SessaoUsuario): Promise<void>
  sessaoAtiva(sessaoId: string, usuarioId: string): Promise<boolean>
  encerrarSessao(sessaoId: string, usuarioId: string): Promise<void>
  encerrarSessoesDoUsuario(usuarioId: string): Promise<void>
  fechar(): Promise<void>
}

const copiar = <T>(valor: T): T => structuredClone(valor)

// Para o visitante e para a galeria, o "conteúdo" do site é a versão publicada, não o rascunho.
function comVersaoPublicada(portfolio: PortfolioUsuario): PortfolioUsuario {
  const { conteudoPublicado, ...resto } = copiar(portfolio)
  return { ...resto, conteudo: conteudoPublicado ?? resto.conteudo }
}

export class RepositorioPlataformaEmMemoria implements RepositorioPlataforma {
  private usuarios = new Map<string, Usuario>()
  private portfolios = new Map<string, PortfolioUsuario>()
  private sessoes = new Map<string, SessaoUsuario>()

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
    this.portfolios.set(usuario.id, copiar(portfolio))
  }

  async atualizarSenha(usuarioId: string, senhaHash: string) {
    const usuario = this.usuarios.get(usuarioId)
    if (!usuario) return
    this.usuarios.set(usuarioId, { ...usuario, senhaHash })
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

  async buscarPortfolioPorUsuario(usuarioId: string) {
    const portfolio = this.portfolios.get(usuarioId)
    return portfolio ? copiar(portfolio) : undefined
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
  ) {
    const atual = this.portfolios.get(usuarioId)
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
    this.portfolios.set(usuarioId, salvo)
    return copiar(salvo)
  }

  async definirEmExemplos(usuarioId: string, valor: boolean) {
    const atual = this.portfolios.get(usuarioId)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    this.portfolios.set(usuarioId, { ...atual, emExemplos: valor })
  }

  async listarExemplos(): Promise<LinhaDeExemplo[]> {
    const linhas: LinhaDeExemplo[] = []
    for (const portfolio of this.portfolios.values()) {
      const usuario = this.usuarios.get(portfolio.usuarioId)
      const ehAdministradora = usuario?.papel === 'administradora'
      if (!usuario || usuario.status !== 'ativo' || !portfolio.publicado || !portfolio.conteudoPublicado) continue
      if (!portfolio.emExemplos) continue
      linhas.push({
        endereco: portfolio.endereco,
        atualizadoEm: portfolio.atualizadoEm,
        ehAdministradora,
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
    this.sessoes.set(sessao.id, copiar(sessao))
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

  async fechar() {}
}

const mapearUsuario = (linha: any): Usuario => ({
  id: linha.id,
  nome: linha.nome,
  email: linha.email,
  senhaHash: linha.senha_hash,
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
        `INSERT INTO usuarios (id, nome, email, senha_hash, papel, status, criado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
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

  async atualizarEmailUsuario(usuarioId: string, email: string) {
    await this.pool.query('UPDATE usuarios SET email = $2 WHERE id = $1', [usuarioId, email])
  }

  async atualizarStatusUsuario(usuarioId: string, status: StatusUsuario) {
    await this.pool.query('UPDATE usuarios SET status = $2 WHERE id = $1', [usuarioId, status])
  }

  async buscarPortfolioPorUsuario(usuarioId: string) {
    const result = await this.pool.query('SELECT * FROM portfolios WHERE usuario_id = $1', [usuarioId])
    return result.rows[0] ? mapearPortfolio(result.rows[0]) : undefined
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
       WHERE usuario_id = $1 AND revisao = $2
       RETURNING *`,
      [usuarioId, revisaoEsperada, conteudo],
    )
    if (result.rows[0]) return mapearPortfolio(result.rows[0])
    const atual = await this.buscarPortfolioPorUsuario(usuarioId)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    throw new Error('CONFLITO_REVISAO')
  }

  async definirEmExemplos(usuarioId: string, valor: boolean) {
    // Não mexe em revisao nem em conteudo: é uma escolha da dona, separada da edição do site.
    const result = await this.pool.query(
      'UPDATE portfolios SET em_exemplos = $2 WHERE usuario_id = $1',
      [usuarioId, valor],
    )
    if (result.rowCount === 0) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
  }

  async listarExemplos(): Promise<LinhaDeExemplo[]> {
    const result = await this.pool.query(
      `SELECT p.endereco,
              p.atualizado_em,
              (u.papel = 'administradora') AS eh_administradora,
              p.conteudo_publicado->'profile'->>'name' AS nome_do_perfil,
              p.conteudo_publicado->'website'->>'nome' AS nome_do_site,
              p.conteudo_publicado->'website'->>'tipo' AS tipo_do_site,
              p.conteudo_publicado->'prototypeState'->>'ana_portfolio_editor_v106' AS estado_do_editor
         FROM portfolios p
         JOIN usuarios u ON u.id = p.usuario_id
        WHERE p.publicado AND p.conteudo_publicado IS NOT NULL AND u.status = 'ativo' AND p.em_exemplos
        ORDER BY (u.papel = 'administradora') DESC, p.atualizado_em DESC
      `,
    )
    return result.rows.map((linha): LinhaDeExemplo => ({
      endereco: linha.endereco,
      atualizadoEm: linha.atualizado_em.toISOString(),
      ehAdministradora: linha.eh_administradora,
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
