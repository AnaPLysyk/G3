import { useCallback, useEffect, useState } from 'react'
import {
  definirPapelDaConta, formatarData, listarAdministradores, listarPlanosComerciais, listarUsuarios,
  type Administradora, type ClienteComercial, type FiltroDeUsuarios, type PaginaDe, type Plano,
} from '../assinatura/assinatura'
import LinhaDoCliente from './LinhaDoCliente'
import { mensagemDe, SITUACAO, STATUS_DA_CONTA } from './rotulos'

type Resultado = PaginaDe<ClienteComercial> & { contagemPorPlano: Record<string, number> }

// Todas as contas cadastradas, com busca, filtros e paginação feitos no servidor.
export default function AbaUsuarios({ planoInicial }: { planoInicial?: string }) {
  const [filtro, setFiltro] = useState<FiltroDeUsuarios>({ plano: planoInicial, pagina: 1 })
  const [busca, setBusca] = useState('')
  const [planos, setPlanos] = useState<Plano[]>([])
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [erro, setErro] = useState('')
  const [administradoras, setAdministradoras] = useState<Administradora[]>([])
  const [avisoDasAdministradoras, setAvisoDasAdministradoras] = useState('')

  useEffect(() => { listarPlanosComerciais().then(setPlanos).catch(() => undefined) }, [])
  // A busca por texto espera a pessoa parar de digitar, para não chamar a API a cada letra.
  useEffect(() => {
    const espera = setTimeout(() => setFiltro((atual) => (atual.busca === (busca || undefined) ? atual : { ...atual, busca: busca || undefined, pagina: 1 })), 300)
    return () => clearTimeout(espera)
  }, [busca])

  const carregar = useCallback(() => {
    setErro('')
    listarUsuarios(filtro).then(setResultado).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível carregar os usuários.')))
  }, [filtro])
  useEffect(carregar, [carregar])

  const carregarAdministradoras = useCallback(() => { listarAdministradores().then(setAdministradoras).catch(() => undefined) }, [])
  useEffect(carregarAdministradoras, [carregarAdministradoras])
  const aposMudanca = () => { carregar(); carregarAdministradoras() }

  // Desmarcar exige o motivo (fica no histórico com o nome de quem fez). A conta é desconectada e volta a ser cliente.
  async function removerAdministracao(conta: Administradora) {
    const motivo = window.prompt(`Por que ${conta.nome} deixa de ser administrador(a)? (mínimo de 5 caracteres)`)?.trim()
    if (!motivo) return
    setAvisoDasAdministradoras('')
    try {
      await definirPapelDaConta(conta.id, 'usuario', motivo)
      setAvisoDasAdministradoras(`${conta.nome} deixou de ser administrador(a) e voltou para a lista de usuários, com assinatura e pagamento.`)
      aposMudanca()
    } catch (falha) {
      setAvisoDasAdministradoras(mensagemDe(falha, 'Não foi possível alterar o papel.'))
    }
  }

  const mudar = (campo: keyof FiltroDeUsuarios, valor: string) => setFiltro((atual) => ({ ...atual, [campo]: valor || undefined, pagina: 1 }))

  return (
    <div className="comercial__usuarios">
      <section className="comercial__administradoras" aria-label="Administradores">
        <h3>Administradores</h3>
        <p className="comercial__nota">Veem e configuram o Comercial, e cada ajuste fica no Histórico com o nome de quem fez. Não recebem assinatura, plano nem pagamento. Para incluir alguém, abra a conta na lista abaixo e use "Tornar administrador(a)".</p>
        <ul>
          {administradoras.map((conta) => (
            <li key={conta.id}>
              <span><strong>{conta.nome}</strong> <small>{conta.email} · desde {formatarData(conta.criadoEm)}</small></span>
              {conta.principal ? <span className="comercial__selo comercial__selo--assinatura">Principal</span> : <button type="button" onClick={() => void removerAdministracao(conta)} aria-label={`Remover administração de ${conta.nome}`}>Remover administração</button>}
            </li>
          ))}
        </ul>
        {avisoDasAdministradoras && <p role="status" className="comercial__nota">{avisoDasAdministradoras}</p>}
      </section>

      <form className="comercial__filtros" role="search" aria-label="Filtrar usuários" onSubmit={(evento) => evento.preventDefault()}>
        <label>Buscar por nome ou e-mail<input type="search" value={busca} onChange={(evento) => setBusca(evento.target.value)} maxLength={120} /></label>
        <label>Plano
          <select value={filtro.plano ?? ''} onChange={(evento) => mudar('plano', evento.target.value)}>
            <option value="">Todos</option>
            {planos.map((plano) => <option key={plano.id} value={plano.id}>{plano.nome}{resultado?.contagemPorPlano[plano.id] ? ` (${resultado.contagemPorPlano[plano.id]})` : ''}</option>)}
          </select>
        </label>
        <label>Conta
          <select value={filtro.statusDaConta ?? ''} onChange={(evento) => mudar('statusDaConta', evento.target.value)}>
            <option value="">Ativas e bloqueadas</option>
            {Object.entries(STATUS_DA_CONTA).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select>
        </label>
        <details className="comercial__mais-filtros">
          <summary>Mais filtros</summary>
          <div className="comercial__filtros">
        <label>Assinatura
          <select value={filtro.situacao ?? ''} onChange={(evento) => mudar('situacao', evento.target.value)}>
            <option value="">Todas</option>
            {Object.entries(SITUACAO).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select>
        </label>
        <label>Vencimento
          <select value={filtro.vencimento ?? ''} onChange={(evento) => mudar('vencimento', evento.target.value)}>
            <option value="">Qualquer</option>
            <option value="vencidos">Já venceu</option>
            <option value="vencem_em_7_dias">Vence em 7 dias</option>
          </select>
        </label>
          </div>
        </details>
      </form>

      {erro && <p className="comercial__erro" role="alert">{erro} <button type="button" onClick={carregar}>Tentar de novo</button></p>}
      {!resultado && !erro && <p>Carregando…</p>}
      {resultado && (
        <>
          <p className="comercial__nota" aria-live="polite">{resultado.total} {resultado.total === 1 ? 'conta' : 'contas'}{filtro.plano ? ` no plano ${planos.find((plano) => plano.id === filtro.plano)?.nome ?? filtro.plano}` : ''}.</p>
          {resultado.itens.length === 0 ? <p>Nenhuma conta encontrada com esses filtros.</p> : (
            <ul className="comercial__clientes" aria-label="Usuários">
              {resultado.itens.map((cliente) => <LinhaDoCliente key={cliente.id} cliente={cliente} aoMudar={aposMudanca} />)}
            </ul>
          )}
          <nav className="comercial__paginacao" aria-label="Paginação">
            <button type="button" disabled={resultado.pagina <= 1} onClick={() => setFiltro((atual) => ({ ...atual, pagina: resultado.pagina - 1 }))}>Anterior</button>
            <span>Página {resultado.pagina} de {resultado.totalDePaginas}</span>
            <button type="button" disabled={resultado.pagina >= resultado.totalDePaginas} onClick={() => setFiltro((atual) => ({ ...atual, pagina: resultado.pagina + 1 }))}>Próxima</button>
          </nav>
        </>
      )}
    </div>
  )
}
