import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { buscarExemplos, type ExemploDeSite } from '../login/sessao'

const rotuloDoTipo: Record<string, string> = {
  portfolio: 'Portfólio',
  produto: 'Produto',
  cardapio: 'Cardápio',
  apresentacao: 'Apresentação',
  projeto: 'Projeto',
}

// Cada tipo de site tem uma cor, usada no brilho do cartão e na prévia enquanto o site carrega.
const corDoTipo: Record<string, string> = {
  portfolio: '#ff7a6b',
  produto: '#3ddcc0',
  cardapio: '#ff8a3d',
  apresentacao: '#a98bff',
  projeto: '#5bd17a',
}
const corPadrao = '#6ea8ff'

// A prévia é o próprio site aberto numa janela de 1280 px e reduzido para caber no cartão.
const LARGURA_DA_PREVIA = 1280
const ALTURA_DA_PREVIA = 800
// Só os primeiros cartões carregam a prévia ao vivo; os demais mostram o desenho até o mouse chegar.
const PREVIAS_AO_VIVO = 12

const comCor = (cor: string) => ({ '--cor': cor }) as CSSProperties

function PreviaDoSite({
  exemplo,
  carregarAutomaticamente,
  cor,
}: {
  exemplo: ExemploDeSite
  carregarAutomaticamente: boolean
  cor: string
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const temporizadores = useRef<number[]>([])
  const [escala, setEscala] = useState(0.3)
  const [visivel, setVisivel] = useState(false)
  const [pronta, setPronta] = useState(false)
  const [ativada, setAtivada] = useState(false)

  useEffect(() => {
    const elemento = caixa.current
    if (!elemento) return
    const medir = () => setEscala(elemento.clientWidth / LARGURA_DA_PREVIA)
    medir()
    const aoMudarTamanho = new ResizeObserver(medir)
    aoMudarTamanho.observe(elemento)
    // Só abre o site quando o cartão chega perto da tela, para a página não carregar tudo de uma vez.
    const aoAparecer = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return
        setVisivel(true)
        if (carregarAutomaticamente) setAtivada(true)
        aoAparecer.disconnect()
      },
      { rootMargin: '200px' },
    )
    aoAparecer.observe(elemento)
    return () => {
      aoMudarTamanho.disconnect()
      aoAparecer.disconnect()
      // clearTimeout e clearInterval compartilham a mesma lista de temporizadores.
      temporizadores.current.forEach((id) => window.clearTimeout(id))
      temporizadores.current = []
    }
  }, [carregarAutomaticamente])

  return (
    <div
      className="exemplo-previa"
      ref={caixa}
      style={comCor(cor)}
      onMouseEnter={() => setAtivada(true)}
    >
      <div className={pronta ? 'exemplo-esqueleto some' : 'exemplo-esqueleto'} aria-hidden="true">
        <span className="exemplo-inicial">{exemplo.titulo.trim().charAt(0).toUpperCase()}</span>
        <i />
        <i />
        <i />
      </div>
      {ativada && visivel && (
        <iframe
          src={`/p/${encodeURIComponent(exemplo.endereco)}`}
          title={`Prévia do site ${exemplo.titulo}`}
          tabIndex={-1}
          aria-hidden="true"
          // O quadro de dentro só fica visível quando o conteúdo da conta chegou
          // (QuadroDoPortfolio). A prévia espera esse sinal em vez de um tempo fixo às cegas;
          // os 2,2 s continuam como teto para o caso de o sinal nunca chegar.
          onLoad={(evento) => {
            const quadro = evento.currentTarget
            const inicio = Date.now()
            const vigia = window.setInterval(() => {
              let pronto = false
              try {
                const interno = quadro.contentDocument?.querySelector('.prototype-frame') as HTMLElement | null
                pronto = interno?.style.visibility === 'visible'
              } catch {
                // Quadro de outra origem não deixa ler o documento: cai no teto de tempo.
              }
              if (!pronto && Date.now() - inicio < 2200) return
              window.clearInterval(vigia)
              temporizadores.current.push(window.setTimeout(() => setPronta(true), pronto ? 400 : 0))
            }, 120)
            temporizadores.current.push(vigia)
          }}
          className={pronta ? 'pronta' : ''}
          style={{ width: LARGURA_DA_PREVIA, height: ALTURA_DA_PREVIA, transform: `scale(${escala})` }}
        />
      )}
    </div>
  )
}

// Um cartão por dono. Quem tem mais de um site publicado ganha setas (ao passar o mouse) e um contador.
function GrupoDeExemplos({ sites, carregarAutomaticamente }: { sites: ExemploDeSite[]; carregarAutomaticamente: boolean }) {
  const [posicao, setPosicao] = useState(0)
  const atual = Math.min(posicao, sites.length - 1)
  const exemplo = sites[atual]
  const cor = (exemplo.tipo && corDoTipo[exemplo.tipo]) || corPadrao

  const anterior = () => setPosicao((atual - 1 + sites.length) % sites.length)
  const proximo = () => setPosicao((atual + 1) % sites.length)

  return (
    <div
      className="exemplo-grupo"
      {...(sites.length > 1 ? { role: 'group', 'aria-label': 'Outros sites desta pessoa' } : {})}
    >
      <a
        key={exemplo.endereco}
        className="exemplo-cartao"
        href={`/p/${encodeURIComponent(exemplo.endereco)}`}
        style={comCor(cor)}
        aria-label={`Abrir o site ${exemplo.titulo}`}
      >
        <div className="exemplo-janela">
          <div className="exemplo-barra" aria-hidden="true">
            <span />
            <span />
            <span />
            <em>{`${window.location.host}/p/${exemplo.endereco}`}</em>
          </div>
          <PreviaDoSite exemplo={exemplo} carregarAutomaticamente={carregarAutomaticamente} cor={cor} />
          <span className="exemplo-abrir" aria-hidden="true">
            Abrir site ↗
          </span>
        </div>
        <div className="exemplo-info">
          <strong>{exemplo.titulo}</strong>
          <span className="exemplo-tipo">
            {exemplo.destaque ? 'Site da equipe' : (exemplo.tipo && rotuloDoTipo[exemplo.tipo]) || 'Site'}
          </span>
        </div>
      </a>
      {sites.length > 1 && (
        <>
          <span className="exemplo-contador">{atual + 1} / {sites.length}</span>
          <button type="button" className="exemplo-seta exemplo-seta-anterior" aria-label="Site anterior" onClick={anterior}>‹</button>
          <button type="button" className="exemplo-seta exemplo-seta-proxima" aria-label="Próximo site" onClick={proximo}>›</button>
        </>
      )}
    </div>
  )
}

// Página pública com todos os sites publicados, exceto os que os donos ocultaram.
export default function ExemplosDeSites() {
  const [exemplos, setExemplos] = useState<ExemploDeSite[] | null>(null)
  const [filtro, setFiltro] = useState('todos')
  const [busca, setBusca] = useState('')

  useEffect(() => {
    document.title = 'Exemplos de sites | Prumo'
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'auto'
    buscarExemplos().then(setExemplos)
    return () => {
      document.body.style.overflow = overflowAnterior
    }
  }, [])

  const tiposPresentes = Array.from(new Set((exemplos ?? []).map((exemplo) => exemplo.tipo).filter(Boolean))) as string[]
  const temDestaques = (exemplos ?? []).some((exemplo) => exemplo.destaque)
  const termoBusca = busca.trim().toLocaleLowerCase('pt-BR')
  const visiveis = (exemplos ?? []).filter((exemplo) => {
    const textoDoExemplo = [exemplo.titulo, exemplo.endereco, exemplo.tipo]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('pt-BR')
    const correspondeAoFiltro =
      filtro === 'todos' || (filtro === 'destaques' ? exemplo.destaque : exemplo.tipo === filtro)
    return correspondeAoFiltro && textoDoExemplo.includes(termoBusca)
  })

  // Sites do mesmo dono ficam juntos, na ordem em que a lista chegou (a equipe primeiro).
  const grupos: ExemploDeSite[][] = []
  for (const exemplo of visiveis) {
    const grupo = grupos.find((sites) => sites[0].dono === exemplo.dono)
    if (grupo) grupo.push(exemplo)
    else grupos.push([exemplo])
  }

  return (
    <main className="exemplos">
      <header className="exemplos-topo">
        <a className="exemplos-voltar" href="/">
          ← Prumo
        </a>
        <h1>
          Sites feitos no <span>Prumo</span>
        </h1>
        <p>Portfólios, cardápios, produtos e apresentações publicados por pessoas como você. Escolha um e veja ao vivo.</p>

        {exemplos && (
          <div className="exemplos-filtros">
            <input
              type="search"
              aria-label="Buscar exemplos por nome ou endereço"
              placeholder="Buscar por nome ou endereço"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
            />
            <select
              aria-label="Filtrar exemplos por tipo"
              value={filtro}
              onChange={(evento) => setFiltro(evento.target.value)}
            >
              <option value="todos">Todos os tipos</option>
              {temDestaques && <option value="destaques">Sites da equipe</option>}
              {tiposPresentes.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {rotuloDoTipo[tipo] ?? tipo}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {exemplos === null ? (
        <p className="exemplos-aviso" role="status">
          Carregando exemplos…
        </p>
      ) : (
        visiveis.length === 0 ? (
          <p className="exemplos-aviso" role="status">
            Nenhum exemplo encontrado.
          </p>
        ) : (
          <ul className="exemplos-lista">
            {grupos.map((sites, indice) => (
              <li key={sites[0].dono} style={{ animationDelay: `${Math.min(indice, 8) * 60}ms` }}>
                <GrupoDeExemplos sites={sites} carregarAutomaticamente={indice < PREVIAS_AO_VIVO} />
              </li>
            ))}
          </ul>
        )
      )}

      <section className="exemplos-convite">
        <div>
          <h2>Quer ver o seu aqui?</h2>
          <p>
            Publique seu site para ele aparecer automaticamente. Você pode ocultá-lo desmarcando <strong>Em exemplos</strong>{' '}
            na barra da sua conta.
          </p>
        </div>
        <a href="/?criar=conta">Criar meu site</a>
      </section>
    </main>
  )
}
