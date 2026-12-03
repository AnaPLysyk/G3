// Números reais da própria API, guardados na memória do processo: latência, taxa de erros e incidentes.
// Reiniciar o serviço zera tudo, e a tela de infraestrutura avisa isso. Para saber se o serviço inteiro
// caiu é preciso um monitor externo (ver docs/INFRAESTRUTURA.md), porque um processo parado não se enxerga.

const JANELA_MS = 15 * 60 * 1000
const LIMITE_DE_REQUISICOES = 2000
const LIMITE_DE_INCIDENTES = 50

interface Requisicao { em: number; duracaoMs: number; status: number }
export interface Incidente { id: number; tipo: string; descricao: string; em: string }

export class Monitoramento {
  readonly iniciadoEm = new Date()
  private requisicoes: Requisicao[] = []
  private incidentesRegistrados: Incidente[] = []
  private proximoIncidente = 1

  registrarRequisicao(duracaoMs: number, status: number) {
    this.requisicoes.push({ em: Date.now(), duracaoMs, status })
    if (this.requisicoes.length > LIMITE_DE_REQUISICOES) this.requisicoes.shift()
    // Erro de servidor entra como incidente; 4xx é erro de quem chamou e não conta.
    if (status >= 500) this.registrarIncidente('erro_5xx', `Resposta ${status} do servidor.`)
  }

  // Repetições seguidas do mesmo problema viram um registro só por minuto, para a lista não virar ruído.
  registrarIncidente(tipo: string, descricao: string) {
    const ultimo = this.incidentesRegistrados[0]
    if (ultimo && ultimo.tipo === tipo && ultimo.descricao === descricao && Date.now() - Date.parse(ultimo.em) < 60_000) return
    this.incidentesRegistrados.unshift({ id: this.proximoIncidente++, tipo, descricao, em: new Date().toISOString() })
    if (this.incidentesRegistrados.length > LIMITE_DE_INCIDENTES) this.incidentesRegistrados.pop()
  }

  incidentes() {
    return [...this.incidentesRegistrados]
  }

  resumoDasRequisicoes() {
    const corte = Date.now() - JANELA_MS
    const recentes = this.requisicoes.filter((requisicao) => requisicao.em >= corte)
    const duracoes = recentes.map((requisicao) => requisicao.duracaoMs).sort((a, b) => a - b)
    const erros = recentes.filter((requisicao) => requisicao.status >= 500).length
    return {
      janelaMinutos: JANELA_MS / 60_000,
      total: recentes.length,
      errosDeServidor: erros,
      taxaDeErros: recentes.length ? erros / recentes.length : null,
      latenciaMediaMs: duracoes.length ? Math.round(duracoes.reduce((soma, valor) => soma + valor, 0) / duracoes.length) : null,
      latenciaP95Ms: duracoes.length ? Math.round(duracoes[Math.min(duracoes.length - 1, Math.floor(duracoes.length * 0.95))]) : null,
    }
  }
}
