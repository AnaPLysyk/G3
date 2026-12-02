import { createHash, createHmac, randomBytes, randomInt, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { criarPortfolioInicialEmBranco, portfolioSeed } from '../site-publico/banco/semente-portfolio.js'
import type { PapelUsuario, PerfilGoogle, StatusUsuario, Usuario, UsuarioPublico } from '../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import { criarPortfolioInicial } from '../compartilhado/banco/repositorio-plataforma.js'
import { BrevoEmailSender, type EnviadorEmail, type TipoEmailAutenticacao } from './servico-email.js'

const scrypt = promisify(scryptCallback)
const LIMITE_TENTATIVAS = Number(process.env.AUTH_LIMITE_TENTATIVAS) > 0 ? Number(process.env.AUTH_LIMITE_TENTATIVAS) : 5
const JANELA_TENTATIVAS_MS = 15 * 60 * 1000
const DURACAO_CODIGO_MS = 10 * 60 * 1000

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

  constructor(
    private readonly repositorio: RepositorioPlataforma,
    private readonly enviadorEmail: EnviadorEmail = new BrevoEmailSender(),
    private readonly gerarCodigo: () => string = () => randomInt(0, 1_000_000).toString().padStart(6, '0'),
  ) {}

  private verificarLimite(chave: string) {
    const agora = Date.now()
    const recentes = (this.tentativas.get(chave) ?? []).filter(
      (instante) => agora - instante < JANELA_TENTATIVAS_MS,
    )
    this.tentativas.set(chave, recentes)
    if (recentes.length >= LIMITE_TENTATIVAS) throw new ErroAutenticacao('MUITAS_TENTATIVAS')
  }

  private registrarTentativa(chave: string) {
    this.tentativas.set(chave, [...(this.tentativas.get(chave) ?? []), Date.now()])
  }

  private hashCodigo(email: string, tipo: string, codigo: string) {
    const segredo = process.env.JWT_SECRET ?? 'local-development-jwt-secret-only'
    return createHmac('sha256', segredo).update(`${email}:${tipo}:${codigo}`).digest('hex')
  }

  private async solicitarCodigo(
    email: string,
    tipo: 'cadastro' | 'login' | 'redefinir_senha',
    tipoEmail: TipoEmailAutenticacao,
    dados?: Record<string, string>,
  ) {
    if (!this.enviadorEmail.estaConfigurado()) throw new ErroAutenticacao('EMAIL_NAO_CONFIGURADO')
    const codigo = this.gerarCodigo()
    const criado = await this.repositorio.criarCodigoAutenticacao({
      email,
      tipo,
      codigoHash: this.hashCodigo(email, tipo, codigo),
      dados,
      expiraEm: new Date(Date.now() + DURACAO_CODIGO_MS).toISOString(),
    })
    if (!criado) return

    try {
      await this.enviadorEmail.enviar({ para: email, tipo: tipoEmail, codigo })
    } catch (erro) {
      await this.repositorio.removerCodigoAutenticacao(email, tipo)
      const codigoErro = erro instanceof Error ? erro.message.split(':')[0] : 'ERRO_DESCONHECIDO'
      console.error(`Falha no envio de e-mail de autenticação pelo Brevo: ${codigoErro}`)
      throw new ErroAutenticacao('EMAIL_ENVIO_FALHOU')
    }
  }

  async solicitarCadastro(nome: string, email: string, senha: string, ip: string) {
    const chave = `cadastro:${ip}`
    this.verificarLimite(chave)
    this.registrarTentativa(chave)
    const emailNormalizado = normalizarEmail(email)
    if (!this.enviadorEmail.estaConfigurado()) throw new ErroAutenticacao('EMAIL_NAO_CONFIGURADO')
    if (await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)) return

    const senhaHash = await criarHashSenha(senha)
    await this.solicitarCodigo(emailNormalizado, 'cadastro', 'confirmar-cadastro', {
      nome: nome.trim(),
      senhaHash,
    })
  }

  async confirmarCadastro(email: string, codigo: string) {
    const emailNormalizado = normalizarEmail(email)
    const desafio = await this.repositorio.verificarCodigoAutenticacao(
      emailNormalizado,
      'cadastro',
      this.hashCodigo(emailNormalizado, 'cadastro', codigo),
    )
    if (!desafio.valido || !desafio.dados?.nome || !desafio.dados.senhaHash) {
      throw new ErroAutenticacao('CODIGO_INVALIDO')
    }

    const usuario = await this.criarUsuario(
      desafio.dados.nome,
      emailNormalizado,
      desafio.dados.senhaHash,
      'usuario',
    )
    usuario.emailVerificado = true
    const endereco = this.criarEnderecoPortfolio(usuario.nome, usuario.id)
    const portfolio = criarPortfolioInicial(usuario.id, endereco, criarPortfolioInicialEmBranco())
    try {
      await this.repositorio.criarUsuarioComPortfolio(usuario, portfolio)
    } catch (erro) {
      if (!(erro instanceof Error) || !['EMAIL_EM_USO', 'ENDERECO_EM_USO', 'EMAIL_OU_ENDERECO_EM_USO'].includes(erro.message)) {
        throw erro
      }
      throw new ErroAutenticacao('CODIGO_INVALIDO')
    }
    return usuarioPublico(usuario)
  }

  async autenticar(email: string, senha: string, ip: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `login:${ip}:${emailNormalizado}`
    this.verificarLimite(chave)
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    let senhaValida = false
    if (usuario) {
      senhaValida = await conferirSenha(senha, usuario.senhaHash)
    } else {
      await scrypt(senha, Buffer.alloc(16), 64)
    }

    if (!usuario || !senhaValida) {
      this.registrarTentativa(chave)
      throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    }
    if (usuario.status !== 'ativo') throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    if (usuario.emailVerificado === false) throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')

    this.tentativas.delete(chave)
    return usuarioPublico(usuario)
  }

  async solicitarCodigoLogin(email: string, ip: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `codigo-login:${ip}`
    this.verificarLimite(chave)
    this.registrarTentativa(chave)
    if (!this.enviadorEmail.estaConfigurado()) throw new ErroAutenticacao('EMAIL_NAO_CONFIGURADO')
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (!usuario || usuario.status !== 'ativo' || usuario.emailVerificado === false) return
    await this.solicitarCodigo(emailNormalizado, 'login', 'codigo-login')
  }

  async autenticarComCodigo(email: string, codigo: string, ip: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `verificar-login:${ip}`
    this.verificarLimite(chave)
    this.registrarTentativa(chave)
    const desafio = await this.repositorio.verificarCodigoAutenticacao(
      emailNormalizado,
      'login',
      this.hashCodigo(emailNormalizado, 'login', codigo),
    )
    if (!desafio.valido) throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (!usuario || usuario.status !== 'ativo' || usuario.emailVerificado === false) {
      throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    }
    return usuarioPublico(usuario)
  }

  async solicitarRedefinicaoSenha(email: string, ip: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `redefinir-senha:${ip}`
    this.verificarLimite(chave)
    this.registrarTentativa(chave)
    if (!this.enviadorEmail.estaConfigurado()) throw new ErroAutenticacao('EMAIL_NAO_CONFIGURADO')
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (!usuario || usuario.status !== 'ativo' || usuario.emailVerificado === false) return
    await this.solicitarCodigo(emailNormalizado, 'redefinir_senha', 'redefinir-senha')
  }

  async redefinirSenha(email: string, codigo: string, senhaNova: string, ip: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `confirmar-redefinicao:${ip}`
    this.verificarLimite(chave)
    this.registrarTentativa(chave)
    const emailNotificacao = await this.repositorio.redefinirSenhaComCodigo(
      emailNormalizado,
      this.hashCodigo(emailNormalizado, 'redefinir_senha', codigo),
      await criarHashSenha(senhaNova),
    )
    if (!emailNotificacao) throw new ErroAutenticacao('CODIGO_INVALIDO')
    return this.enviarNotificacaoSenha(emailNotificacao)
  }

  async registrarSessaoAssinada(id: string, usuarioId: string, token: string, expiraEm: string) {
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
    return this.enviarNotificacaoSenha(usuario.email)
  }

  private async enviarNotificacaoSenha(email: string) {
    try {
      if (!this.enviadorEmail.estaConfigurado()) throw new Error('EMAIL_NAO_CONFIGURADO')
      await this.enviadorEmail.enviar({ para: email, tipo: 'senha-alterada' })
      return true
    } catch (erro) {
      const codigoErro = erro instanceof Error ? erro.message.split(':')[0] : 'ERRO_DESCONHECIDO'
      console.error(`Falha no envio da notificação de alteração de senha pelo Brevo: ${codigoErro}`)
      return false
    }
  }

  async autenticarGoogle(perfil: PerfilGoogle) {
    let usuario = await this.repositorio.buscarUsuarioPorGoogle(perfil.subject)
    if (usuario) {
      if (usuario.status !== 'ativo') throw new ErroAutenticacao('USUARIO_BLOQUEADO')
      return usuarioPublico(usuario)
    }

    usuario = await this.repositorio.buscarUsuarioPorEmail(perfil.email)
    if (usuario) {
      if (usuario.status !== 'ativo') throw new ErroAutenticacao('USUARIO_BLOQUEADO')
      if (usuario.emailVerificado === false) throw new ErroAutenticacao('CONTA_NAO_VERIFICADA')
      await this.repositorio.vincularGoogle(usuario.id, perfil.subject, perfil.email)
      return usuarioPublico(usuario)
    }

    const novo = await this.criarUsuario(
      perfil.nome,
      normalizarEmail(perfil.email),
      await criarHashSenha(randomBytes(32).toString('base64url')),
      'usuario',
    )
    novo.emailVerificado = true
    const portfolio = criarPortfolioInicial(
      novo.id,
      this.criarEnderecoPortfolio(novo.nome, novo.id),
      criarPortfolioInicialEmBranco(),
    )
    try {
      await this.repositorio.criarUsuarioGoogleComPortfolio(novo, portfolio, perfil.subject)
    } catch (erro) {
      if (!(erro instanceof Error) || ![
        'IDENTIDADE_GOOGLE_OU_EMAIL_EM_USO',
        'IDENTIDADE_GOOGLE_EM_USO',
        'EMAIL_OU_ENDERECO_EM_USO',
        'EMAIL_EM_USO',
      ].includes(erro.message)) {
        throw erro
      }
      const contaCriadaDuranteLogin = await this.repositorio.buscarUsuarioPorEmail(novo.email)
      if (!contaCriadaDuranteLogin) throw new ErroAutenticacao('GOOGLE_CONTA_NAO_CRIADA')
      await this.repositorio.vincularGoogle(contaCriadaDuranteLogin.id, perfil.subject, perfil.email)
      return usuarioPublico(contaCriadaDuranteLogin)
    }
    return usuarioPublico(novo)
  }

  async vincularContaGoogle(usuarioId: string, perfil: PerfilGoogle) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario || usuario.status !== 'ativo') throw new ErroAutenticacao('USUARIO_BLOQUEADO')
    if (usuario.email !== normalizarEmail(perfil.email)) throw new ErroAutenticacao('EMAIL_GOOGLE_DIFERENTE')
    await this.repositorio.vincularGoogle(usuarioId, perfil.subject, perfil.email)
  }

  async garantirAdministradora(nome: string, email: string, senha: string) {
    const emailNormalizado = normalizarEmail(email)
    let existente = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (existente) {
      if (existente.papel !== 'administradora') {
        throw new Error('O ADMIN_EMAIL já pertence a uma conta comum.')
      }
      return
    }

    const administradoras = (await this.repositorio.listarUsuarios()).filter(
      (usuario) => usuario.papel === 'administradora',
    )
    if (administradoras.length > 1) throw new Error('Existe mais de uma conta administradora.')
    existente = administradoras[0]
    if (existente) {
      await this.repositorio.atualizarEmailUsuario(existente.id, emailNormalizado)
      return
    }

    const usuario = await this.criarUsuario(nome, emailNormalizado, await criarHashSenha(senha), 'administradora')
    usuario.emailVerificado = true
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

  private criarEnderecoPortfolio(nome: string, usuarioId: string) {
    const base = nome.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 60)
      .replace(/^-|-$/g, '') || 'portfolio'
    return `${base}-${usuarioId.slice(0, 8)}`
  }

  private async criarUsuario(nome: string, email: string, senhaHash: string, papel: PapelUsuario): Promise<Usuario> {
    return {
      id: randomUUID(),
      nome: nome.trim().slice(0, 120),
      email,
      senhaHash,
      emailVerificado: true,
      papel,
      status: 'ativo',
      criadoEm: new Date().toISOString(),
    }
  }
}
