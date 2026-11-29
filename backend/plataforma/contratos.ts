import type { PortfolioDocument } from '../compartilhado/tipos.js'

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
  revisao: number
  atualizadoEm: string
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
