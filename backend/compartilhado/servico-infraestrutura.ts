import { randomUUID } from 'node:crypto'
import type { ConfiguracaoInfraestrutura, EventoDeAuditoriaComercial, ItemInfraestrutura } from './contratos.js'
import type { RepositorioPlataforma } from './banco/repositorio-plataforma.js'

export class ErroInfraestrutura extends Error {
  constructor(public readonly codigo: string, mensagem: string) {
    super(mensagem)
  }
}

const texto = (valor: unknown, campo: string, maximo: number, obrigatorio = true) => {
  const resultado = typeof valor === 'string' ? valor.trim() : ''
  if ((obrigatorio && resultado.length < 2) || resultado.length > maximo) {
    throw new ErroInfraestrutura('CONFIGURACAO_INVALIDA', `${campo} deve ter entre ${obrigatorio ? 2 : 0} e ${maximo} caracteres.`)
  }
  return resultado
}

export class ServicoInfraestrutura {
  constructor(private readonly repositorio: RepositorioPlataforma, private readonly agora = () => new Date()) {}

  buscar() { return this.repositorio.buscarConfiguracaoInfraestrutura() }

  async salvar(administradoraId: string, dados: { itens?: unknown; observacoes?: unknown }): Promise<ConfiguracaoInfraestrutura> {
    if (!Array.isArray(dados.itens) || dados.itens.length < 1 || dados.itens.length > 20) {
      throw new ErroInfraestrutura('CONFIGURACAO_INVALIDA', 'Informe de 1 a 20 componentes da infraestrutura.')
    }
    const ids = new Set<string>()
    const itens = dados.itens.map((bruto): ItemInfraestrutura => {
      if (!bruto || typeof bruto !== 'object') throw new ErroInfraestrutura('CONFIGURACAO_INVALIDA', 'Componente de infraestrutura inválido.')
      const entrada = bruto as Record<string, unknown>
      const idInformado = typeof entrada.id === 'string' ? entrada.id.trim() : ''
      const id = /^[a-zA-Z0-9_-]{2,80}$/.test(idInformado) ? idInformado : randomUUID()
      if (ids.has(id)) throw new ErroInfraestrutura('CONFIGURACAO_INVALIDA', 'Cada componente precisa ter um identificador diferente.')
      ids.add(id)
      return {
        id,
        categoria: texto(entrada.categoria, 'Categoria', 60),
        nome: texto(entrada.nome, 'Nome', 100),
        provedor: texto(entrada.provedor, 'Provedor ou solução', 120),
        descricao: texto(entrada.descricao, 'Descrição', 300),
      }
    })
    const configuracao = {
      itens,
      observacoes: texto(dados.observacoes, 'Observações', 1000, false),
      atualizadoEm: this.agora().toISOString(),
    }
    await this.repositorio.salvarConfiguracaoInfraestrutura(configuracao)
    const evento: EventoDeAuditoriaComercial = {
      id: randomUUID(), administradoraId, acao: 'infraestrutura_alterada', alvo: 'infraestrutura',
      detalhes: { componentes: itens.length }, criadaEm: configuracao.atualizadoEm,
    }
    await this.repositorio.registrarAuditoriaComercial(evento)
    return configuracao
  }
}
