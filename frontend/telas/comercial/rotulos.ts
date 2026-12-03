import type { SituacaoDaAssinatura, StatusDaConta } from '../assinatura/assinatura'

// Textos usados em mais de uma aba da central administrativa.
export const SITUACAO: Record<SituacaoDaAssinatura, string> = {
  sem_assinatura: 'Sem assinatura', pendente: 'Aguardando pagamento', ativa: 'Ativa', vencida: 'Vencida', cancelada: 'Cancelada',
}
export const ORIGEM: Record<string, string> = { assinatura: 'Assinatura', cortesia: 'Cortesia', administradora: 'Administradora', trial: 'Período gratuito', nenhuma: 'Sem acesso para publicar' }
export const STATUS_DO_PAGAMENTO = { pendente: 'Aguardando aviso', informado: 'Aguardando conferência', pago: 'Confirmado', falhou: 'Não concluído', estornado: 'Estornado' } as const
export const STATUS_DA_CONTA: Record<StatusDaConta, string> = { ativo: 'Conta ativa', bloqueado: 'Conta bloqueada', removido: 'Conta removida' }

export const mensagemDe = (falha: unknown, padrao: string) => (falha instanceof Error ? falha.message : padrao)

export const dataEHora = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
