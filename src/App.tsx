import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import TelaInicial from './TelaInicial'
import {
  buscarMeuPortfolio,
  portfolioPublicadoExiste,
  sair,
  temSessao,
  type MeuPortfolio,
} from './sessao'

const refinamentos = '/modulos/compartilhado/refinamentos'

// Arquivos carregados sobre o protótipo, na ordem em que sempre foram carregados.
const arquivosDoPrototipo: ReadonlyArray<readonly ['css' | 'js', string, string]> = [
  ['css', 'portfolio-v163-final-css', `${refinamentos}/v163-final.css`],
  ['js', 'portfolio-v163-runtime-js', `${refinamentos}/v163-runtime.js`],
  ['js', 'portfolio-v163-drag-js', `${refinamentos}/v163-drag.js`],
  ['css', 'portfolio-conversational-chat-css', '/modulos/assistente/conversational-chat.css'],
  ['js', 'portfolio-conversational-chat-js', '/modulos/assistente/conversational-chat.js'],
  ['css', 'portfolio-refinements-v171-css', `${refinamentos}/refinements-v171.css`],
  ['js', 'portfolio-refinements-v171-js', `${refinamentos}/refinements-v171.js`],
  ['css', 'portfolio-refinements-v173-css', `${refinamentos}/refinements-v173.css`],
  ['js', 'portfolio-refinements-v173-js', `${refinamentos}/refinements-v173.js`],
  ['js', 'portfolio-refinements-v175-js', `${refinamentos}/refinements-v175.js`],
  ['js', 'portfolio-refinements-v176-js', `${refinamentos}/refinements-v176.js`],
  ['js', 'portfolio-refinements-v177-js', `${refinamentos}/refinements-v177.js`],
  ['css', 'portfolio-refinements-v178-css', `${refinamentos}/refinements-v178.css`],
  ['js', 'portfolio-refinements-v178-js', `${refinamentos}/refinements-v178.js`],
  ['css', 'portfolio-refinements-v179-css', `${refinamentos}/refinements-v179.css`],
  ['js', 'portfolio-refinements-v179-js', `${refinamentos}/refinements-v179.js`],
  ['css', 'portfolio-refinements-v180-css', `${refinamentos}/refinements-v180.css`],
  ['js', 'portfolio-refinements-v180-js', `${refinamentos}/refinements-v180.js`],
  ['css', 'portfolio-refinements-v181-css', `${refinamentos}/refinements-v181.css`],
  ['js', 'portfolio-refinements-v181-js', `${refinamentos}/refinements-v181.js`],
  ['css', 'portfolio-refinements-v182-css', `${refinamentos}/refinements-v182.css`],
  ['js', 'portfolio-refinements-v182-js', `${refinamentos}/refinements-v182.js`],
  ['css', 'portfolio-refinements-v183-css', `${refinamentos}/refinements-v183.css`],
  ['js', 'portfolio-refinements-v183-js', `${refinamentos}/refinements-v183.js`],
  ['css', 'portfolio-refinements-v184-css', `${refinamentos}/refinements-v184.css`],
  ['js', 'portfolio-refinements-v184-js', `${refinamentos}/refinements-v184.js`],
  ['css', 'portfolio-refinements-v185-css', `${refinamentos}/refinements-v185.css`],
  ['js', 'portfolio-refinements-v185-js', `${refinamentos}/refinements-v185.js`],
  // v199 substitui a pilha experimental v190-v198 por uma única fonte de verdade.
  ['css', 'portfolio-refinements-v199-css', `${refinamentos}/refinements-v199.css`],
  ['js', 'portfolio-refinements-v199-js', `${refinamentos}/refinements-v199.js`],
]

function carregarArquivo(doc: Document, tipo: 'css' | 'js', id: string, src: string) {
  if (doc.getElementById(id)) return

  if (tipo === 'css') {
    const link = doc.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    link.href = src
    doc.head.appendChild(link)
    return
  }

  const script = doc.createElement('script')
  script.id = id
  script.src = src
  doc.body.appendChild(script)
}

interface QuadroProps {
  endereco: string
  // Visitante não vê cadeado nem login: só o portfólio.
  visitante: boolean
  abrirEditor: boolean
}

// O portfólio (e o editor) continuam sendo o protótipo aprovado, carregado em um iframe.
function QuadroDoPortfolio({ endereco, visitante, abrirEditor }: QuadroProps) {
  async function aoCarregar(evento: SyntheticEvent<HTMLIFrameElement>) {
    const janela = evento.currentTarget.contentWindow as (Window & Record<string, any>) | null
    const doc = evento.currentTarget.contentDocument
    if (!janela || !doc) return

    arquivosDoPrototipo.forEach(([tipo, id, src]) => carregarArquivo(doc, tipo, id, src))

    if (visitante) {
      const estilo = doc.createElement('style')
      estilo.textContent = '#portfolioLock,#editorLogin,#editorBackdrop{display:none!important}'
      doc.head.appendChild(estilo)
    }
    if (abrirEditor) {
      await janela.__portfolioLoadFromServer?.(true)
      janela.__portfolioAbrirEditor?.()
    }
  }

  return (
    <main className="prototype-shell">
      <iframe
        className="prototype-frame"
        src={`/prototype-final.html?portfolio=${encodeURIComponent(endereco)}`}
        title="Portfólio profissional"
        onLoad={aoCarregar}
      />
    </main>
  )
}

function PortfolioPublico({ endereco }: { endereco: string }) {
  const [situacao, setSituacao] = useState<'consultando' | 'existe' | 'nao-existe' | 'sem-api'>('consultando')

  useEffect(() => {
    portfolioPublicadoExiste(endereco).then(setSituacao)
  }, [endereco])

  if (situacao === 'consultando') return <main className="prototype-shell" />
  // Sem API (site estático) só a Ana tem conteúdo próprio dentro do protótipo.
  if (situacao === 'nao-existe' || (situacao === 'sem-api' && endereco !== 'ana')) {
    return (
      <main className="inicio-vazio">
        <h1>Portfólio não encontrado</h1>
        <p>Este endereço não existe ou ainda não foi publicado.</p>
        <a href="/">Ir para o Prumo Portfolio</a>
      </main>
    )
  }
  return <QuadroDoPortfolio endereco={endereco} visitante abrirEditor={false} />
}

function AreaDoUsuario({ aoSair }: { aoSair: () => void }) {
  const [meu, setMeu] = useState<MeuPortfolio | null>(null)
  const [aviso, setAviso] = useState('')
  const temporizador = useRef<number | undefined>(undefined)

  useEffect(() => {
    buscarMeuPortfolio().then((portfolio) => {
      if (portfolio) return setMeu(portfolio)
      sair()
      aoSair()
    })
    // Fechar o editor encerra a sessão dentro do protótipo: a tela inicial volta junto.
    const vigia = window.setInterval(() => !temSessao() && aoSair(), 1500)
    return () => window.clearInterval(vigia)
  }, [aoSair])

  function mostrarAviso(texto: string) {
    setAviso(texto)
    window.clearTimeout(temporizador.current)
    temporizador.current = window.setTimeout(() => setAviso(''), 4000)
  }

  async function compartilhar() {
    const atual = await buscarMeuPortfolio()
    if (!atual) return aoSair()
    setMeu(atual)
    if (!atual.publicado) return mostrarAviso('Ainda não publicado. Salve no editor para publicar e gerar o link.')
    const link = `${window.location.origin}/p/${atual.endereco}`
    try {
      await navigator.clipboard.writeText(link)
      mostrarAviso(`Link copiado: ${link}`)
    } catch {
      mostrarAviso(link)
    }
  }

  function sairDaConta() {
    sair()
    aoSair()
  }

  if (!meu) return <main className="prototype-shell" />

  return (
    <>
      <QuadroDoPortfolio endereco={meu.endereco} visitante={false} abrirEditor />
      <nav className="barra-conta" aria-label="Seu portfólio">
        <span className={meu.publicado ? 'barra-situacao publicado' : 'barra-situacao'}>
          {meu.publicado ? 'Publicado' : 'Rascunho'}
        </span>
        <button type="button" onClick={compartilhar}>
          Compartilhar
        </button>
        <a href={`/p/${meu.endereco}`} target="_blank" rel="noreferrer">
          Visitar
        </a>
        <button type="button" onClick={sairDaConta}>
          Sair
        </button>
      </nav>
      {aviso && (
        <p className="barra-aviso" role="status">
          {aviso}
        </p>
      )}
    </>
  )
}

export default function App() {
  const [logada, setLogada] = useState(temSessao())
  const endereco = window.location.pathname.match(/^\/p\/([^/]+)/)?.[1]

  if (endereco) return <PortfolioPublico endereco={decodeURIComponent(endereco)} />
  if (!logada) return <TelaInicial aoEntrar={() => setLogada(true)} />
  return <AreaDoUsuario aoSair={() => setLogada(false)} />
}
