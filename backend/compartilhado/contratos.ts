import type { PortfolioDocument } from './tipos.js'

export type PapelUsuario = 'administradora' | 'usuario'
export type StatusUsuario = 'ativo' | 'bloqueado'

export interface Usuario {
  id: string
  nome: string
  email: string
  senhaHash: string
  emailVerificado?: boolean
  papel: PapelUsuario
  status: StatusUsuario
  criadoEm: string
}

export interface UsuarioPublico {
  id: string
  nome: string
  email: string
  papel: PapelUsuario
  status: StatusUsuario
}

// Para onde um salvamento vai: só o rascunho, o rascunho + a versão publicada, retirar o site do ar,
// ou só a parte do assistente na versão publicada.
export type DestinoDoSalvamento = 'rascunho' | 'publicar' | 'despublicar' | 'assistente'

export interface PortfolioUsuario {
  id: string
  usuarioId: string
  endereco: string
  // Rascunho: é o que a dona edita. O visitante nunca o vê.
  conteudo: PortfolioDocument
  // Versão que o visitante vê. Só existe depois da primeira publicação.
  conteudoPublicado?: PortfolioDocument
  publicado: boolean
  // Começa ativado e fica fora do conteúdo editável: a dona pode ocultar o site,
  // e salvar pelo editor nunca desfaz essa escolha.
  emExemplos: boolean
  revisao: number
  atualizadoEm: string
}

// O mínimo que a página de exemplos precisa de cada site: nada de conteúdo completo.
export interface LinhaDeExemplo {
  endereco: string
  atualizadoEm: string
  ehAdministradora: boolean
  nomeDoPerfil?: string
  nomeDoSite?: string
  tipoDoSite?: string
  estadoDoEditor?: string
}

export interface SessaoUsuario {
  id: string
  usuarioId: string
  tokenHash: string
  expiraEm: string
  criadoEm?: string
  encerradaEm?: string
}

export interface DadosSessao {
  usuarioId: string
  papel: PapelUsuario
  sessaoId: string
  email: string
}

export type TipoCodigoAutenticacao = 'cadastro' | 'login' | 'redefinir_senha'

export interface DesafioCodigoAutenticacao {
  email: string
  tipo: TipoCodigoAutenticacao
  codigoHash: string
  expiraEm: string
  dados?: Record<string, string>
}

export interface ResultadoCodigoAutenticacao {
  valido: boolean
  dados?: Record<string, string>
}

export interface EstadoOAuthGoogle {
  hashEstado: string
  modo: 'login' | 'vincular'
  usuarioId?: string
  verificadorPkce: string
  expiraEm: string
}

export interface PerfilGoogle {
  subject: string
  nome: string
  email: string
}

export interface TicketLoginGoogle {
  hashTicket: string
  usuarioId: string
  expiraEm: string
}
