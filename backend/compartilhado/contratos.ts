import type { PortfolioDocument } from './tipos.js'

export type PapelUsuario = 'administradora' | 'usuario'
export type StatusUsuario = 'ativo' | 'bloqueado'

export interface Usuario {
  id: string
  nome: string
  email: string
  senhaHash: string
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

export interface PortfolioUsuario {
  id: string
  usuarioId: string
  endereco: string
  conteudo: PortfolioDocument
  publicado: boolean
  // A dona escolhe se o site aparece na página de exemplos. Fica fora do conteúdo editável
  // de propósito: salvar o site pelo editor nunca desfaz essa escolha.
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
  estadoDoEditor?: string
}

export interface SessaoUsuario {
  id: string
  usuarioId: string
  tokenHash: string
  expiraEm: string
  encerradaEm?: string
}

export interface DadosSessao {
  usuarioId: string
  papel: PapelUsuario
  sessaoId: string
  email: string
}
