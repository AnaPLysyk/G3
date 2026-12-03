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
/** Domínio das contas dos sites-modelo oficiais da galeria (criadas por `npm run seed:exemplos`). */
export const DOMINIO_DAS_CONTAS_DE_EXEMPLO = 'exemplos.g3.invalid'

export interface LinhaDeExemplo {
  usuarioId: string
  endereco: string
  atualizadoEm: string
  ehAdministradora: boolean
  ehContaDeExemplo: boolean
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

/**
 * Situação de um envio de e-mail, do ponto de vista do servidor.
 * 'aceito' = o provedor recebeu o pedido (201 + messageId); não prova entrega na caixa de entrada.
 * 'rejeitado' = o provedor respondeu com erro HTTP; 'falha' = nem houve resposta (rede, timeout, configuração).
 */
export type SituacaoEnvioEmail = 'aceito' | 'rejeitado' | 'falha'

/** Registro de observabilidade e de limite de envios. Guarda hashes, nunca o endereço ou o IP em texto. */
export interface EventoEnvioEmail {
  emailHash: string
  ipHash?: string
  operacao: string
  situacao: SituacaoEnvioEmail
  categoria?: string
  statusHttp?: number
  codigoProvedor?: string
  mensagemSanitizada?: string
  identificadorProvedor?: string
  correlacao?: string
}

export interface FiltroEventosEnvioEmail {
  emailHash?: string
  ipHash?: string
  desde: string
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

/** Mensagem enviada por um visitante pelo formulário de contato de um site publicado. */
export interface MensagemContato {
  id: string
  portfolioId: string
  nome: string
  email: string
  mensagem: string
  /** Resumo (HMAC) do IP de quem enviou: o IP em texto nunca é guardado. */
  ipHash: string
  criadaEm: string
  /** Vazio enquanto a dona não marcou como lida. */
  lidaEm?: string
  /** Verdadeiro quando o provedor aceitou o e-mail de aviso para a dona. */
  avisoEnviado: boolean
}

export interface FiltroContatos {
  portfolioId?: string
  ipHash?: string
  desde: string
  /** Quando verdadeiro, conta só as mensagens cujo aviso por e-mail foi enviado. */
  apenasComAviso?: boolean
}
