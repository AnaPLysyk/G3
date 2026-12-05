import { useEffect, useRef, useState, type ReactNode } from 'react'

export type PassoVisual = { id: string; descricao: ReactNode; imagem: ReactNode; src: string; alt: string }

// O conteúdo continua sendo os elementos nativos da seção. A imagem fixa é apenas uma representação visual.
export function PalcoDeRolagem({ passos }: { passos: PassoVisual[] }) {
  const [ativo, setAtivo] = useState(0)
  const palco = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = palco.current
    const win = el?.ownerDocument.defaultView
    if (!el || !win) return
    let quadro = 0
    const atualizar = () => {
      quadro = 0
      const alvo = win.innerHeight * .5
      const elementos = [...el.querySelectorAll<HTMLElement>('[data-passo-visual]')]
      let escolhido = 0, distancia = Infinity
      for (const [i, item] of elementos.entries()) {
        const r = item.getBoundingClientRect()
        const d = Math.abs(r.top + r.height / 2 - alvo)
        if (d < distancia) { distancia = d; escolhido = i }
      }
      setAtivo(escolhido)
    }
    const agendar = () => { if (!quadro) quadro = win.requestAnimationFrame(atualizar) }
    win.addEventListener('scroll', agendar, { passive: true })
    win.addEventListener('resize', agendar)
    agendar()
    return () => {
      win.removeEventListener('scroll', agendar)
      win.removeEventListener('resize', agendar)
      if (quadro) win.cancelAnimationFrame(quadro)
    }
  }, [passos.length])
  const atual = passos[Math.min(ativo, passos.length - 1)]
  if (!atual) return null
  return <div ref={palco} className="docs-palco" data-passo-ativo={atual.id}>
    <div className="docs-palco__tela" aria-hidden="true">
      {passos.map(p => <img key={p.id} src={p.src} alt="" className={p.id === atual.id ? 'is-ativa' : ''} loading="lazy" />)}
    </div>
    <ol className="docs-palco__passos">
      {passos.map(p => <li key={p.id} data-passo-visual={p.id} className={p.id === atual.id ? 'is-ativo' : ''}>
        {p.descricao}<div className="docs-palco__inline">{p.imagem}</div>
      </li>)}
    </ol>
  </div>
}

export type OpcaoDownload = { id: string; sistema: string; rotulo: string; arquivo: string; formato: string; link: ReactNode; instrucao: ReactNode; hash: string }
export function SeletorDeDownloads({ opcoes }: { opcoes: OpcaoDownload[] }) {
  const [id, setId] = useState(opcoes[0]?.id)
  const [aviso, setAviso] = useState('')
  const atual = opcoes.find(o => o.id === id) ?? opcoes[0]
  if (!atual) return null
  const copiar = async (el: HTMLButtonElement) => {
    try {
      await el.ownerDocument.defaultView?.navigator.clipboard.writeText(atual.hash)
      setAviso('SHA-256 copiado.')
    } catch { setAviso('Selecione e copie o código manualmente.') }
  }
  return <div className="docs-download">
    <div className="docs-download__opcoes" role="group" aria-label="Escolha seu sistema">
      {[...new Set(opcoes.map(o => o.sistema))].map(sistema => <div key={sistema} className="docs-download__sistema">
        <span>{sistema}</span>{opcoes.filter(o => o.sistema === sistema).map(o =>
          <button key={o.id} type="button" aria-pressed={o.id === atual.id} onClick={() => { setId(o.id); setAviso('') }}>{o.rotulo}<small>{o.formato}</small></button>
        )}
      </div>)}
    </div>
    <div className="docs-download__painel">
      <div className="docs-download__alvo"><div><strong>{atual.sistema} · {atual.rotulo}</strong><code>{atual.arquivo}</code></div>{atual.link}</div>
      {atual.instrucao}
      {atual.hash && <details key={atual.id}><summary>Verificar SHA-256</summary><code className="docs-download__hash">{atual.hash}</code><button type="button" onClick={e=>void copiar(e.currentTarget)}>Copiar SHA-256</button><p role="status">{aviso}</p></details>}
    </div>
  </div>
}

type EstadoDemo = { ativo: boolean; pausado: boolean; livre: boolean; concluido: boolean; indice: number; total: number }
const estadoInicial: EstadoDemo = {ativo:false,pausado:false,livre:false,concluido:false,indice:0,total:0}
const origemDemo = 'https://prumo-qa-docs.onrender.com/demo-app/index.html'

export function DemonstracaoPrumoQa({ tema }: { tema: 'original' | 'claro' }) {
  const quadro = useRef<HTMLIFrameElement>(null)
  const [estado, setEstado] = useState(estadoInicial)
  const [legenda, setLegenda] = useState('')
  const [narra, setNarra] = useState(false)
  const [aviso, setAviso] = useState('')
  const falaAtual = useRef('')
  const voz = useRef(false)
  const enviar = (tipo: string, extra: Record<string, unknown> = {}) => {
    quadro.current?.contentWindow?.postMessage({prumoDemo:1,tipo,...extra},'*')
  }
  useEffect(() => {
    const win = quadro.current?.ownerDocument.defaultView
    if (!win) return
    const receber = (ev: MessageEvent) => {
      // Sandbox sem allow-same-origin: a origem é opaca. Aceitar exclusivamente a janela da demonstração.
      if(ev.source !== quadro.current?.contentWindow || ev.origin !== 'null' || ev.data?.prumoDemo !== 1 || ev.data?.tipo !== 'estado') return
      const m = ev.data, e = m.estado
      if(!e || !Number.isInteger(e.indice) || !Number.isInteger(e.total) || e.total < 1 || e.total > 10000 || e.indice < 0 || e.indice > e.total) return
      setEstado({ativo:e.ativo===true,pausado:e.pausado===true,livre:e.livre===true,concluido:e.concluido===true,indice:e.indice,total:e.total})
      setLegenda(typeof m.texto==='string' ? m.texto.slice(0,2500) : typeof m.legenda==='string' ? m.legenda.slice(0,2500) : '')
      const texto = typeof m.fala==='string' ? m.fala.slice(0,2500) : ''
      if(!voz.current || !e.ativo || e.pausado || !texto) return
      const chave = e.indice + ':' + texto
      if(falaAtual.current===chave) return
      falaAtual.current=chave
      const synth=win.speechSynthesis
      const Voz=win.SpeechSynthesisUtterance
      if(!synth || !Voz || !synth.getVoices().some(v=>/^pt/i.test(v.lang))) {
        setAviso('Não há voz em português disponível neste navegador.')
        enviar('fala-fim',{indice:e.indice})
        return
      }
      synth.cancel()
      const fala=new Voz(texto)
      fala.lang='pt-BR'
      fala.voice=synth.getVoices().find(v=>/^pt-BR/i.test(v.lang)) ?? synth.getVoices().find(v=>/^pt/i.test(v.lang)) ?? null
      fala.onend=fala.onerror=()=>{if(falaAtual.current===chave)enviar('fala-fim',{indice:e.indice})}
      synth.speak(fala)
    }
    win.addEventListener('message',receber)
    return ()=>{win.removeEventListener('message',receber);if(voz.current)win.speechSynthesis?.cancel();voz.current=false}
  },[])
  useEffect(()=>{enviar('tema',{valor:tema==='claro'?'claro':'escuro'})},[tema])
  const pararVoz=()=>{
    falaAtual.current=''
    quadro.current?.ownerDocument.defaultView?.speechSynthesis?.cancel()
  }
  const alternarVoz=()=>{
    const ativa=!narra
    voz.current=ativa;setNarra(ativa);setAviso('')
    if(!ativa)pararVoz()
    enviar('som',{ligado:ativa})
  }
  const pronto=estado.total>0
  const tocando=estado.ativo&&!estado.pausado
  return <div className="docs-demo" data-pronto={pronto?'sim':'nao'}>
    <div className="docs-demo__cabecalho"><span>Prumo QA</span><span className="docs-demo__selo">Dados simulados</span></div>
    <iframe ref={quadro} title="Demonstração interativa do Prumo QA" src={origemDemo}
      sandbox="allow-scripts allow-forms" allow="microphone 'none'; camera 'none'; geolocation 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'"
      referrerPolicy="no-referrer" onLoad={()=>{enviar('tema',{valor:tema==='claro'?'claro':'escuro'});enviar('som',{ligado:voz.current})}} />
    <div className="docs-demo__controles" role="group" aria-label="Controles da demonstração">
      <button type="button" disabled={!pronto} aria-pressed={tocando} onClick={()=>enviar('tocar')}>Robô guia</button>
      <button type="button" disabled={!pronto} aria-pressed={estado.livre} onClick={()=>{pararVoz();enviar('assumir')}}>Eu mexo</button>
      <button type="button" disabled={!pronto} onClick={()=>{if(tocando)pararVoz();enviar('alternar')}}>{tocando?'Pausar':'Reproduzir'}</button>
      <button type="button" disabled={!pronto} onClick={()=>{pararVoz();enviar('reiniciar')}}>Reiniciar</button>
      <button type="button" disabled={!pronto} aria-pressed={narra} onClick={alternarVoz}>{narra?'Desligar voz':'Ativar voz'}</button>
      <progress aria-label="Progresso da apresentação" max={estado.total||1} value={estado.indice}/>
      <span>{pronto?`Etapa ${Math.min(estado.indice+1,estado.total)} de ${estado.total}`:'Carregando demonstração…'}</span>
    </div>
    <p role="status" className="docs-demo__legenda">{aviso || legenda || 'Explore a interface livremente ou inicie a apresentação guiada. Nenhum teste real é executado.'}</p>
    <p className="docs-demo__aviso">Não informe senhas, chaves de API ou dados pessoais. A demonstração usa somente dados fictícios.</p>
  </div>
}
