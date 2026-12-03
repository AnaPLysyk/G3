import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  formatarData, listarPlanosComerciais, listarSitesAdministrativos, reativarSite, suspenderSite,
  type PaginaDe, type Plano, type SiteAdministrativo,
} from '../assinatura/assinatura'
import { mensagemDe } from './rotulos'

// Todos os sites da plataforma. Visitar abre o endereço público de sempre (/p/:endereco); suspender e
// reativar valem só para o site, sem tocar na conta nem editar o conteúdo.
export default function AbaSites() {
  const [busca, setBusca] = useState('')
  const [buscaAplicada, setBuscaAplicada] = useState('')
  const [publicacao, setPublicacao] = useState<'' | 'publicado' | 'rascunho'>('')
  const [pagina, setPagina] = useState(1)
  const [resultado, setResultado] = useState<PaginaDe<SiteAdministrativo> | null>(null)
  const [planos, setPlanos] = useState<Plano[]>([])
  const [erro, setErro] = useState('')

  useEffect(() => { listarPlanosComerciais().then(setPlanos).catch(() => undefined) }, [])
  useEffect(() => {
    const espera = setTimeout(() => { setBuscaAplicada(busca); setPagina(1) }, 300)
    return () => clearTimeout(espera)
  }, [busca])

  const carregar = useCallback(() => {
    setErro('')
    listarSitesAdministrativos({ busca: buscaAplicada || undefined, publicacao: publicacao || undefined, pagina })
      .then(setResultado).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível carregar os sites.')))
  }, [buscaAplicada, publicacao, pagina])
  useEffect(carregar, [carregar])

  return (
    <div className="comercial__usuarios">
      <form className="comercial__filtros" role="search" aria-label="Filtrar sites" onSubmit={(evento) => evento.preventDefault()}>
        <label>Buscar por site, endereço ou proprietário<input type="search" value={busca} onChange={(evento) => setBusca(evento.target.value)} maxLength={120} /></label>
        <label>Publicação
          <select value={publicacao} onChange={(evento) => { setPublicacao(evento.target.value as typeof publicacao); setPagina(1) }}>
            <option value="">Todos</option><option value="publicado">Publicados</option><option value="rascunho">Rascunhos</option>
          </select>
        </label>
      </form>
      {erro && <p className="comercial__erro" role="alert">{erro} <button type="button" onClick={carregar}>Tentar de novo</button></p>}
      {!resultado && !erro && <p>Carregando…</p>}
      {resultado && (
        <>
          <p className="comercial__nota" aria-live="polite">{resultado.total} {resultado.total === 1 ? 'site' : 'sites'}.</p>
          {resultado.itens.length === 0 ? <p>Nenhum site encontrado.</p> : (
            <ul className="comercial__clientes" aria-label="Sites da plataforma">
              {resultado.itens.map((site) => <LinhaDoSite key={site.id} site={site} nomeDoPlano={planos.find((plano) => plano.id === site.planoId)?.nome ?? site.planoId} aoMudar={carregar} />)}
            </ul>
          )}
          <nav className="comercial__paginacao" aria-label="Paginação">
            <button type="button" disabled={resultado.pagina <= 1} onClick={() => setPagina(resultado.pagina - 1)}>Anterior</button>
            <span>Página {resultado.pagina} de {resultado.totalDePaginas}</span>
            <button type="button" disabled={resultado.pagina >= resultado.totalDePaginas} onClick={() => setPagina(resultado.pagina + 1)}>Próxima</button>
          </nav>
        </>
      )}
    </div>
  )
}

function LinhaDoSite({ site, nomeDoPlano, aoMudar }: { site: SiteAdministrativo; nomeDoPlano: string; aoMudar: () => void }) {
  const [justificativa, setJustificativa] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setOcupado(true)
    setMensagem('')
    try {
      if (site.suspensoPelaAdministracao) await reativarSite(site.id, justificativa)
      else await suspenderSite(site.id, justificativa)
      setJustificativa('')
      aoMudar()
    } catch (falha) {
      setMensagem(mensagemDe(falha, 'Não foi possível concluir.'))
    } finally {
      setOcupado(false)
    }
  }

  const situacao = site.disponibilidade === 'no_ar' ? 'No ar' : site.publicado ? 'Fora do ar' : 'Rascunho'
  return (
    <li>
      <details className="comercial__cliente">
        <summary>
          <span className="comercial__cliente-nome"><strong>{site.nome}</strong><small>/p/{site.endereco}</small></span>
          <span className="comercial__estado"><small>Proprietário</small>{site.proprietario?.nome ?? '—'}<small>{site.proprietario?.email}</small></span>
          <span className="comercial__estado"><small>Plano</small>{nomeDoPlano}</span>
          <span className="comercial__estado"><small>Tipo</small>{site.tipo}</span>
          <span className="comercial__estado"><small>Publicação</small><span className={`comercial__selo comercial__selo--${site.disponibilidade}`}>{situacao}</span></span>
          <span className="comercial__estado"><small>Atualizado</small>{formatarData(site.atualizadoEm)}</span>
        </summary>
        <div className="comercial__detalhe">
          <p>Criado em {formatarData(site.criadoEm)} · atualizado em {formatarData(site.atualizadoEm)}.</p>
          {site.motivoDaSuspensao && <p>Fora do ar: {site.motivoDaSuspensao}.</p>}
          <div className="comercial__acoes">
            {site.publicado && <a className="comercial__link" href={`/p/${encodeURIComponent(site.endereco)}`} target="_blank" rel="noreferrer">Visitar</a>}
          </div>
          <form onSubmit={enviar}>
            <p>{site.suspensoPelaAdministracao ? 'Reativar remove só a suspensão deste site. Conta bloqueada ou assinatura vencida continuam tirando o site do ar.' : 'Suspender tira só este site do ar. O conteúdo e o endereço ficam guardados e a pessoa continua editando.'}</p>
            <label>Justificativa {site.suspensoPelaAdministracao ? 'da reativação' : 'da suspensão'}
              <input type="text" minLength={5} maxLength={300} value={justificativa} onChange={(evento) => setJustificativa(evento.target.value)} required />
            </label>
            <button type="submit" disabled={ocupado || justificativa.trim().length < 5}>{site.suspensoPelaAdministracao ? 'Reativar site' : 'Suspender site'}</button>
            {mensagem && <p className="comercial__erro" role="alert">{mensagem}</p>}
          </form>
        </div>
      </details>
    </li>
  )
}
