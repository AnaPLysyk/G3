import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from 'react'
import TelaInicial from '../telas/login/TelaInicial'
import ExemplosDeSites from '../telas/exemplos/ExemplosDeSites'
import EditorDeSite from '../telas/editor/EditorDeSite'
import {
  buscarMeuPortfolio,
  definirEmExemplos,
  alterarSenha,
  atualizarNomeDaConta,
  buscarMinhaConta,
  excluirMinhaConta,
  iniciarVinculacaoGoogle,
  limparSessaoLocal,
  listarSessoes,
  portfolioPublicadoExiste,
  revogarSessao,
  sair,
  temSessao,
  type MeuPortfolio,
  type MinhaConta,
  type SessaoAtiva,
} from '../telas/login/sessao'

const refinamentos = '/compartilhado/refinamentos'

// Arquivos carregados sobre o protótipo, na ordem em que sempre foram carregados.
const arquivosDoPrototipo: ReadonlyArray<readonly ['css' | 'js', string, string]> = [
  ['css', 'portfolio-toolbar-so-icones-css', `${refinamentos}/toolbar-so-icones.css`],
  ['js', 'portfolio-toolbar-so-icones-js', `${refinamentos}/toolbar-so-icones.js`],
  ['js', 'portfolio-arrastar-elementos-js', `${refinamentos}/arrastar-elementos.js`],
  ['css', 'portfolio-chat-conversacional-css', '/compartilhado/assistente/chat-conversacional.css'],
  ['js', 'portfolio-chat-conversacional-js', '/compartilhado/assistente/chat-conversacional.js'],
  ['css', 'portfolio-projetos-e-editor-claro-css', `${refinamentos}/projetos-e-editor-claro.css`],
  ['js', 'portfolio-orbita-suave-icone-projetos-js', `${refinamentos}/orbita-suave-icone-projetos.js`],
  ['css', 'portfolio-esfera-aparencia-compacta-css', `${refinamentos}/esfera-aparencia-compacta.css`],
  ['js', 'portfolio-esfera-aparencia-compacta-js', `${refinamentos}/esfera-aparencia-compacta.js`],
  ['js', 'portfolio-orbita-sem-piso-js', `${refinamentos}/orbita-sem-piso.js`],
  ['js', 'portfolio-orbitas-curvas-sem-piso-js', `${refinamentos}/orbitas-curvas-sem-piso.js`],
  ['js', 'portfolio-canvas-respiro-vertical-js', `${refinamentos}/canvas-respiro-vertical.js`],
  ['css', 'portfolio-aparencia-design-system-css', `${refinamentos}/aparencia-design-system.css`],
  ['js', 'portfolio-aparencia-design-system-js', `${refinamentos}/aparencia-design-system.js`],
  ['css', 'portfolio-composicao-de-secao-css', `${refinamentos}/composicao-de-secao.css`],
  ['js', 'portfolio-composicao-de-secao-js', `${refinamentos}/composicao-de-secao.js`],
  ['css', 'portfolio-cta-assistente-discreto-css', `${refinamentos}/cta-assistente-discreto.css`],
  ['js', 'portfolio-cta-balao-lateral-js', `${refinamentos}/cta-balao-lateral.js`],
  ['css', 'portfolio-biblioteca-elementos-do-quadro-css', `${refinamentos}/biblioteca-elementos-do-quadro.css`],
  ['js', 'portfolio-gerador-elementos-do-quadro-js', `${refinamentos}/gerador-elementos-do-quadro.js`],
  ['css', 'portfolio-elementos-gerados-visiveis-css', `${refinamentos}/elementos-gerados-visiveis.css`],
  ['js', 'portfolio-edicao-contextual-de-texto-js', `${refinamentos}/edicao-contextual-de-texto.js`],
  ['css', 'portfolio-cor-unica-do-sistema-css', `${refinamentos}/cor-unica-do-sistema.css`],
  ['js', 'portfolio-sincronizacao-da-cor-js', `${refinamentos}/sincronizacao-da-cor.js`],
  ['css', 'portfolio-icones-livres-css', `${refinamentos}/icones-livres.css`],
  ['js', 'portfolio-icones-livres-js', `${refinamentos}/icones-livres.js`],
  ['css', 'portfolio-robo-e-cta-independentes-css', `${refinamentos}/robo-e-cta-independentes.css`],
  ['js', 'portfolio-robo-e-cta-independentes-js', `${refinamentos}/robo-e-cta-independentes.js`],
  // v199 substitui a pilha experimental v190-v198 por uma única fonte de verdade.
  ['css', 'portfolio-editor-responsividade-css', `${refinamentos}/editor-responsividade.css`],
  ['js', 'portfolio-editor-responsividade-js', `${refinamentos}/editor-responsividade.js`],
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

// O endereço original continua usando o protótipo; contas novas usam o editor genérico.
function QuadroDoPortfolio({ endereco, visitante, abrirEditor }: QuadroProps) {
  // O protótipo traz o conteúdo da Ana. O quadro só aparece depois de carregar o conteúdo
  // solicitado, para não exibir dados ou preferências de outra conta durante a troca.
  const [conteudoDaContaPronto, setConteudoDaContaPronto] = useState(false)

  async function aoCarregar(evento: SyntheticEvent<HTMLIFrameElement>) {
    const quadro = evento.currentTarget
    const janela = quadro.contentWindow as (Window & Record<string, any>) | null
    const doc = quadro.contentDocument
    if (!janela || !doc) return

    if (endereco !== 'ana') {
      setConteudoDaContaPronto(true)
      return
    }

    arquivosDoPrototipo.forEach(([tipo, id, src]) => carregarArquivo(doc, tipo, id, src))

    // A aba mostra o título individual do site publicado, não o da tela inicial.
    if (doc.title) document.title = doc.title

    if (visitante) {
      const estilo = doc.createElement('style')
      estilo.textContent = '#portfolioLock,#editorLogin,#editorBackdrop,[data-sem-conteudo]{display:none!important}'
      doc.head.appendChild(estilo)
    }
    if (visitante || abrirEditor) {
      try {
        await janela.__portfolioLoadFromServer?.(abrirEditor)
        if (visitante) janela.dispatchEvent(new janela.CustomEvent('portfolio:assistant-state'))
        // Se a pessoa clicou em Sair enquanto o conteúdo carregava, o quadro já saiu da página.
        // Abrir o editor agora escreveria dados da conta no armazenamento depois do logout.
        if (abrirEditor && quadro.isConnected) janela.__portfolioAbrirEditor?.()
      } finally {
        setConteudoDaContaPronto(true)
      }
    }
  }

  return (
    <main className="prototype-shell">
      <iframe
        className="prototype-frame"
        src={`${endereco === 'ana' ? '/prototipo.html' : '/site-generico.html'}?portfolio=${encodeURIComponent(endereco)}${abrirEditor ? '&modo=editor' : ''}`}
        title="Portfólio profissional"
        style={{ visibility: conteudoDaContaPronto ? 'visible' : 'hidden' }}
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
  const [painelSeguranca, setPainelSeguranca] = useState(false)
  const [sessoes, setSessoes] = useState<SessaoAtiva[]>([])
  const [senhaAtual, setSenhaAtual] = useState('')
  const [senhaNova, setSenhaNova] = useState('')
  const [conta, setConta] = useState<MinhaConta | null>(null)
  const [nomeEditado, setNomeEditado] = useState('')
  const [confirmacaoExclusao, setConfirmacaoExclusao] = useState('')
  const [mensagemSeguranca, setMensagemSeguranca] = useState('')
  const [processandoSeguranca, setProcessandoSeguranca] = useState(false)
  const temporizador = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('google') === 'vinculado') {
      window.history.replaceState({}, '', '/')
      setMensagemSeguranca('Sua conta Google foi vinculada com segurança.')
      setPainelSeguranca(true)
      listarSessoes().then(setSessoes).catch((falha) => {
        setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível consultar as sessões.')
      })
    }
    buscarMeuPortfolio().then((portfolio) => {
      if (portfolio) return setMeu(portfolio)
      void sair()
      aoSair()
    })
    const atualizarAposPublicacao = (evento: MessageEvent) => {
      if (evento.origin !== window.location.origin || evento.data?.tipo !== 'portfolio-publicado') return
      const portfolio = evento.data.portfolio
      if (typeof portfolio?.endereco === 'string' && typeof portfolio?.publicado === 'boolean') {
        setMeu((atual) => atual ? ({
          ...atual,
          endereco: portfolio.endereco,
          publicado: portfolio.publicado,
          emExemplos: typeof portfolio.emExemplos === 'boolean' ? portfolio.emExemplos : atual.emExemplos,
          alteracoesNaoPublicadas: typeof portfolio.alteracoesNaoPublicadas === 'boolean' ? portfolio.alteracoesNaoPublicadas : atual.alteracoesNaoPublicadas,
        }) : atual)
      }
    }
    window.addEventListener('message', atualizarAposPublicacao)
    // Fechar o editor encerra a sessão dentro do protótipo: a tela inicial volta junto.
    const vigia = window.setInterval(() => !temSessao() && aoSair(), 1500)
    return () => {
      window.removeEventListener('message', atualizarAposPublicacao)
      window.clearInterval(vigia)
    }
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
    if (!atual.publicado) return mostrarAviso('Ainda não publicado. Publique no editor para gerar o link.')
    const link = `${window.location.origin}/p/${atual.endereco}`
    try {
      await navigator.clipboard.writeText(link)
      mostrarAviso(`Link copiado: ${link}`)
    } catch {
      mostrarAviso(link)
    }
  }

  async function alternarEmExemplos() {
    if (!meu) return
    const mostrar = !meu.emExemplos
    setMeu({ ...meu, emExemplos: mostrar })
    if (!(await definirEmExemplos(mostrar))) {
      setMeu({ ...meu, emExemplos: !mostrar })
      return mostrarAviso('Não foi possível mudar essa opção agora. Tente de novo.')
    }
    if (!mostrar) return mostrarAviso('Seu site saiu de Exemplos de sites.')
    mostrarAviso(
      meu.publicado
        ? 'Seu site aparece em Exemplos de sites.'
        : 'Marcado. Seu site aparece em Exemplos assim que for publicado.',
    )
  }

  function sairDaConta() {
    void sair().then((confirmada) => {
      if (!confirmada) {
        sessionStorage.setItem('aviso_logout', 'A sessão foi removida deste navegador, mas não confirmamos a revogação no servidor. Verifique as sessões ativas.')
      }
      aoSair()
    })
  }

  async function abrirPainelSeguranca() {
    const abrir = !painelSeguranca
    setPainelSeguranca(abrir)
    setMensagemSeguranca('')
    if (!abrir) return
    try {
      const dadosDaConta = await buscarMinhaConta()
      setConta(dadosDaConta)
      setNomeEditado(dadosDaConta.nome)
      setSessoes(await listarSessoes())
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível consultar a conta.')
    }
  }

  async function salvarNome(evento: FormEvent) {
    evento.preventDefault()
    setMensagemSeguranca('')
    setProcessandoSeguranca(true)
    try {
      const atualizada = await atualizarNomeDaConta(nomeEditado)
      setConta(atualizada)
      setNomeEditado(atualizada.nome)
      setMensagemSeguranca('Nome atualizado.')
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível atualizar o nome.')
    } finally {
      setProcessandoSeguranca(false)
    }
  }

  async function excluirConta(evento: FormEvent) {
    evento.preventDefault()
    setMensagemSeguranca('')
    setProcessandoSeguranca(true)
    try {
      await excluirMinhaConta(confirmacaoExclusao)
      limparSessaoLocal()
      sessionStorage.setItem('aviso_logout', 'Sua conta e o seu site foram excluídos.')
      aoSair()
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível excluir a conta.')
      setProcessandoSeguranca(false)
    }
  }

  async function conectarGoogle() {
    setMensagemSeguranca('')
    setProcessandoSeguranca(true)
    try {
      const url = await iniciarVinculacaoGoogle()
      window.location.assign(url)
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível iniciar a vinculação Google.')
      setProcessandoSeguranca(false)
    }
  }

  async function encerrarOutraSessao(sessao: SessaoAtiva) {
    setMensagemSeguranca('')
    try {
      await revogarSessao(sessao.id)
      setSessoes((atuais) => atuais.filter((item) => item.id !== sessao.id))
      setMensagemSeguranca('A sessão selecionada foi encerrada.')
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível encerrar a sessão.')
    }
  }

  async function salvarNovaSenha(evento: FormEvent) {
    evento.preventDefault()
    setMensagemSeguranca('')
    if (senhaNova.length < 8) return setMensagemSeguranca('A nova senha precisa ter pelo menos 8 caracteres.')
    setProcessandoSeguranca(true)
    try {
      const resultado = await alterarSenha(senhaAtual, senhaNova)
      sessionStorage.setItem('aviso_logout', resultado.message)
      limparSessaoLocal()
      aoSair()
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível alterar a senha.')
      setProcessandoSeguranca(false)
    }
  }

  if (!meu) return <main className="prototype-shell" />

  return (
    <>
      {meu.endereco === 'ana'
        ? <QuadroDoPortfolio key={meu.endereco} endereco={meu.endereco} visitante={false} abrirEditor />
        : <EditorDeSite portfolio={meu} aoSalvar={setMeu} />}
      <nav className="barra-conta" aria-label="Seu portfólio">
        <span className={meu.publicado ? 'barra-situacao publicado' : 'barra-situacao'}>
          {meu.publicado ? (meu.alteracoesNaoPublicadas ? 'Publicado · rascunho novo' : 'Publicado') : 'Rascunho'}
        </span>
        <button type="button" onClick={compartilhar}>
          Compartilhar
        </button>
        <a href={`/p/${meu.endereco}`} target="_blank" rel="noreferrer">
          Visitar
        </a>
        <label className="barra-exemplos" title="Seu site aparece automaticamente em Exemplos; desmarque para ocultá-lo">
          <input type="checkbox" checked={meu.emExemplos} onChange={alternarEmExemplos} />
          Em exemplos
        </label>
        <button type="button" onClick={abrirPainelSeguranca} aria-expanded={painelSeguranca}>
          Configurações
        </button>
        <button type="button" onClick={sairDaConta}>
          Sair
        </button>
      </nav>
      {painelSeguranca && (
        <section className="barra-conta-seguranca" aria-label="Configurações da conta">
          <div className="barra-seguranca-cabecalho">
            <h2>Configurações da conta</h2>
            <button type="button" onClick={() => setPainelSeguranca(false)} aria-label="Fechar configurações da conta">×</button>
          </div>
          {mensagemSeguranca && <p role="status">{mensagemSeguranca}</p>}
          <form onSubmit={salvarNome}>
            <h3>Dados da conta</h3>
            <label>
              Nome
              <input type="text" autoComplete="name" value={nomeEditado} onChange={(evento) => setNomeEditado(evento.target.value)} minLength={2} maxLength={80} required />
            </label>
            <label>
              E-mail
              <input type="email" value={conta?.email ?? ''} readOnly aria-describedby="dica-email-conta" />
            </label>
            <p id="dica-email-conta">O e-mail identifica a conta e não pode ser alterado por aqui.</p>
            <button type="submit" disabled={processandoSeguranca || !conta || nomeEditado.trim() === conta.nome}>Salvar nome</button>
          </form>
          <h3>Segurança</h3>
          <button type="button" onClick={conectarGoogle} disabled={processandoSeguranca}>
            Conectar conta Google
          </button>
          <h3>Sessões ativas</h3>
          {sessoes.length === 0
            ? <p>Nenhuma sessão ativa encontrada.</p>
            : (
              <ul>
                {sessoes.map((sessao) => (
                  <li key={sessao.id}>
                    <span>
                      {sessao.atual ? 'Esta sessão' : 'Outra sessão'}
                      {sessao.criadoEm ? ` · ${new Date(sessao.criadoEm).toLocaleString('pt-BR')}` : ''}
                    </span>
                    {!sessao.atual && (
                      <button type="button" onClick={() => encerrarOutraSessao(sessao)}>
                        Encerrar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          <form onSubmit={salvarNovaSenha}>
            <h3>Alterar senha</h3>
            <label>
              Senha atual
              <input
                type="password"
                autoComplete="current-password"
                value={senhaAtual}
                onChange={(evento) => setSenhaAtual(evento.target.value)}
                required
              />
            </label>
            <label>
              Nova senha
              <input
                type="password"
                autoComplete="new-password"
                value={senhaNova}
                onChange={(evento) => setSenhaNova(evento.target.value)}
                minLength={8}
                maxLength={128}
                required
              />
            </label>
            <button type="submit" disabled={processandoSeguranca}>
              {processandoSeguranca ? 'Aguarde…' : 'Salvar nova senha'}
            </button>
          </form>
          {conta && conta.papel !== 'administradora' && (
            <form onSubmit={excluirConta} className="barra-zona-de-perigo">
              <h3>Excluir conta</h3>
              <p>Apaga para sempre a sua conta, o seu site (rascunho e publicado) e as suas sessões. Não dá para desfazer.</p>
              <label>
                Para confirmar, digite o e-mail da conta: <strong>{conta.email}</strong>
                <input type="email" autoComplete="off" value={confirmacaoExclusao} onChange={(evento) => setConfirmacaoExclusao(evento.target.value)} required />
              </label>
              <button type="submit" disabled={processandoSeguranca || confirmacaoExclusao.trim().toLowerCase() !== conta.email.toLowerCase()}>
                Excluir minha conta definitivamente
              </button>
            </form>
          )}
        </section>
      )}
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

  if (window.location.pathname.replace(/\/$/, '') === '/exemplos') return <ExemplosDeSites />
  if (endereco) return <PortfolioPublico endereco={decodeURIComponent(endereco)} />
  if (!logada) return <TelaInicial aoEntrar={() => setLogada(true)} />
  return <AreaDoUsuario aoSair={() => setLogada(false)} />
}
