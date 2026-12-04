import { useCallback, useEffect, useState } from 'react'
import {
  confirmarPagamento, formatarData, formatarReais, listarClientesComerciais, recusarPagamento,
  type ClienteComercial, type PagamentoDaConta,
} from '../assinatura/assinatura'
import { mensagemDe, STATUS_DO_PAGAMENTO } from './rotulos'

type Linha = PagamentoDaConta & { cliente: ClienteComercial }
const FILTROS = [['', 'Todos'], ['informado', 'Aguardando conferência'], ['pendente', 'Aguardando aviso'], ['pago', 'Confirmados'], ['falhou', 'Recusados'], ['estornado', 'Estornados']] as const

// Todas as cobranças num lugar só. Confirmar exige a referência bancária conferida no extrato:
// o clique da pessoa ou um comprovante nunca confirmam pagamento.
export default function AbaPagamentos() {
  const [clientes, setClientes] = useState<ClienteComercial[] | null>(null)
  const [filtro, setFiltro] = useState('informado')
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const carregar = useCallback(() => {
    listarClientesComerciais().then(setClientes).catch((falha) => setMensagem(mensagemDe(falha, 'Não foi possível carregar os pagamentos.')))
  }, [])
  useEffect(carregar, [carregar])

  async function decidir(id: string, confirmar: boolean) {
    setMensagem('')
    const texto = confirmar ? 'Referência bancária do Pix conferido no extrato (mínimo de 3 caracteres):' : 'Justificativa da recusa (mínimo de 5 caracteres):'
    const resposta = window.prompt(texto)?.trim()
    if (!resposta) return
    setOcupado(true)
    try {
      if (confirmar) await confirmarPagamento(id, resposta)
      else await recusarPagamento(id, resposta)
      carregar()
    } catch (falha) {
      setMensagem(mensagemDe(falha, 'Não foi possível concluir.'))
    } finally {
      setOcupado(false)
    }
  }

  if (!clientes) return <p>{mensagem || 'Carregando…'}</p>
  const linhas: Linha[] = clientes.flatMap((cliente) => cliente.pagamentos.map((pagamento) => ({ ...pagamento, cliente })))
    .filter((linha) => !filtro || linha.status === filtro)
    .sort((a, b) => (b.pagoEm ?? b.informadoEm ?? b.criadoEm).localeCompare(a.pagoEm ?? a.informadoEm ?? a.criadoEm))
  return (
    <div className="comercial__usuarios">
      <form className="comercial__filtros" aria-label="Filtrar pagamentos" onSubmit={(evento) => evento.preventDefault()}>
        <label>Situação
          <select value={filtro} onChange={(evento) => setFiltro(evento.target.value)}>
            {FILTROS.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select>
        </label>
      </form>
      {mensagem && <p className="comercial__erro" role="alert">{mensagem}</p>}
      {linhas.length === 0 ? <p>Nenhum pagamento nesta situação.</p> : (
        <ul className="comercial__clientes" aria-label="Pagamentos">
          {linhas.map((linha) => (
            <li className="comercial__plano comercial__linha-pagamento" key={linha.id}>
              <span><strong>{linha.cliente.nome}</strong><small> {linha.cliente.email}</small></span>
              <span>{formatarReais(linha.valorCentavos)}</span>
              <span className={`comercial__selo ${linha.status === 'informado' ? 'comercial__selo--pendente' : ''}`}>{STATUS_DO_PAGAMENTO[linha.status]}</span>
              <span>{formatarData(linha.pagoEm ?? linha.informadoEm ?? linha.criadoEm)}</span>
              <small>Proposta: {linha.planoNome ?? linha.planoId ?? 'Plano não identificado'}</small>
              <small>Aceite: {linha.aceiteAssinaturaEm ? formatarData(linha.aceiteAssinaturaEm) : 'registro anterior ao aceite separado'}</small>
              {linha.nomePagador && <small>Pagador informado: <strong>{linha.nomePagador}</strong></small>}
              {linha.txid && <small>Cobrança {linha.txid}</small>}
              {linha.referenciaBancaria && <small>Ref. bancária {linha.referenciaBancaria}</small>}
              {linha.status === 'informado' && (
                <span className="comercial__acoes">
                  <button type="button" disabled={ocupado} onClick={() => decidir(linha.id, true)}>Confirmar recebimento</button>
                  <button type="button" disabled={ocupado} onClick={() => decidir(linha.id, false)}>Recusar</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
