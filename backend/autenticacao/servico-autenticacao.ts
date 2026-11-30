import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { portfolioSeed } from '../site-publico/banco/semente-portfolio.js'
import type { PapelUsuario, StatusUsuario, Usuario, UsuarioPublico } from '../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import { criarPortfolioInicial } from '../compartilhado/banco/repositorio-plataforma.js'

const scrypt = promisify(scryptCallback)
const LIMITE_TENTATIVAS = 5
const JANELA_TENTATIVAS_MS = 15 * 60 * 1000

export class ErroAutenticacao extends Error {
  constructor(public readonly codigo: string) {
    super(codigo)
  }
}

const normalizarEmail = (email: string) => email.trim().toLowerCase()
const usuarioPublico = (usuario: Usuario): UsuarioPublico => ({
  id: usuario.id,
  nome: usuario.nome,
  email: usuario.email,
  papel: usuario.papel,
  status: usuario.status,
})

export const criarHashSenha = async (senha: string) => {
  const salt = randomBytes(16)
  const hash = (await scrypt(senha, salt, 64)) as Buffer
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`
}

export const conferirSenha = async (senha: string, senhaHash: string) => {
  const [algoritmo, saltHex, hashHex] = senhaHash.split('$')
  if (algoritmo !== 'scrypt' || !saltHex || !hashHex) return false
  const esperado = Buffer.from(hashHex, 'hex')
  const recebido = (await scrypt(senha, Buffer.from(saltHex, 'hex'), esperado.length)) as Buffer
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado)
}

export class AutenticacaoService {
  private tentativas = new Map<string, number[]>()

  constructor(private readonly repositorio: RepositorioPlataforma) {}

  private verificarLimite(chave: string) {
    const agora = Date.now()
    const recentes = (this.tentativas.get(chave) ?? []).filter(
      (instante) => agora - instante < JANELA_TENTATIVAS_MS,
    )
    this.tentativas.set(chave, recentes)
    if (recentes.length >= LIMITE_TENTATIVAS) throw new ErroAutenticacao('MUITAS_TENTATIVAS')
  }

  private registrarFalha(chave: string) {
    this.tentativas.set(chave, [...(this.tentativas.get(chave) ?? []), Date.now()])
  }

  async cadastrar(nome: string, email: string, senha: string, ip: string) {
    const chave = `cadastro:${ip}`
    this.verificarLimite(chave)
    this.registrarFalha(chave)
    const emailNormalizado = normalizarEmail(email)
    if (await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)) {
      throw new ErroAutenticacao('EMAIL_EM_USO')
    }

    const usuario = await this.criarUsuario(nome, emailNormalizado, senha, 'usuario')
    const endereco = `${nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'portfolio'}-${usuario.id.slice(0, 8)}`
    const conteudo = structuredClone(portfolioSeed)
    conteudo.profile.name = nome.trim()
    conteudo.profile.email = emailNormalizado
    conteudo.profile.github = ''
    conteudo.profile.linkedin = ''
    conteudo.profile.whatsapp = ''
    conteudo.assistant = {
      greeting: `Olá! Sou o assistente virtual de ${nome.trim()}.`,
      suggestions: ['Experiência profissional', 'Projetos', 'Competências', 'Contato'],
      contexts: [],
      identity: {
        name: `Assistente de ${nome.trim().split(' ')[0]}`,
        avatarUrl: '',
        welcomeMessage: `Olá! Sou o assistente virtual de ${nome.trim()}. Posso responder sobre este portfólio.`,
        tone: 'profissional',
        suggestions: ['Experiência profissional', 'Projetos', 'Competências', 'Contato'],
        unknownMessage: 'Não encontrei essa informação no conteúdo público deste portfólio.',
        visible: true,
      },
      flows: [],
      testCases: [],
    }

    await this.repositorio.criarUsuarioComPortfolio(
      usuario,
      criarPortfolioInicial(usuario.id, endereco, conteudo),
    )
    return { usuario: usuarioPublico(usuario), endereco }
  }

  async autenticar(email: string, senha: string, ip: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `login:${ip}:${emailNormalizado}`
    this.verificarLimite(chave)
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    const valido = usuario && (await conferirSenha(senha, usuario.senhaHash))

    if (!valido) {
      this.registrarFalha(chave)
      throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    }
    if (usuario.status !== 'ativo') throw new ErroAutenticacao('USUARIO_BLOQUEADO')

    this.tentativas.delete(chave)
    return usuarioPublico(usuario)
  }

  async registrarSessaoAssinada(
    id: string,
    usuarioId: string,
    token: string,
    expiraEm: string,
  ) {
    await this.repositorio.criarSessao({
      id,
      usuarioId,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiraEm,
    })
  }

  async alterarSenha(usuarioId: string, senhaAtual: string, senhaNova: string) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario || !(await conferirSenha(senhaAtual, usuario.senhaHash))) {
      throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    }
    await this.repositorio.atualizarSenha(usuarioId, await criarHashSenha(senhaNova))
    await this.repositorio.encerrarSessoesDoUsuario(usuarioId)
  }

  async garantirAdministradora(nome: string, email: string, senha: string) {
    const emailNormalizado = normalizarEmail(email)
    const existente = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (existente) {
      if (existente.papel !== 'administradora') {
        throw new Error('O ADMIN_EMAIL já pertence a uma conta comum.')
      }
      if (!(await conferirSenha(senha, existente.senhaHash))) {
        await this.repositorio.atualizarSenha(existente.id, await criarHashSenha(senha))
        await this.repositorio.encerrarSessoesDoUsuario(existente.id)
      }
      return
    }
    const usuario = await this.criarUsuario(nome, emailNormalizado, senha, 'administradora')
    await this.repositorio.criarUsuarioComPortfolio(
      usuario,
      criarPortfolioInicial(usuario.id, 'ana', portfolioSeed, true),
    )
  }

  async listarUsuarios() {
    return (await this.repositorio.listarUsuarios()).map(usuarioPublico)
  }

  async alterarStatus(usuarioId: string, status: StatusUsuario) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario) throw new ErroAutenticacao('USUARIO_NAO_ENCONTRADO')
    if (usuario.papel === 'administradora') throw new ErroAutenticacao('ADMIN_NAO_PODE_SER_BLOQUEADA')
    await this.repositorio.atualizarStatusUsuario(usuarioId, status)
    if (status === 'bloqueado') await this.repositorio.encerrarSessoesDoUsuario(usuarioId)
  }

  private async criarUsuario(nome: string, email: string, senha: string, papel: PapelUsuario): Promise<Usuario> {
    return {
      id: randomUUID(),
      nome: nome.trim(),
      email,
      senhaHash: await criarHashSenha(senha),
      papel,
      status: 'ativo',
      criadoEm: new Date().toISOString(),
    }
  }
}
