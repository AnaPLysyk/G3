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
const vozesGravadas = ['dora','cronista','rainha','alex','santa'] as const
type VozGravada = typeof vozesGravadas[number]
function hashDaNarracao(texto: string) { let h=0x811c9dc5; for(let i=0;i<texto.length;i++){h^=texto.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,'0') }

export function DemonstracaoPrumoQa({ tema }: { tema: 'original' | 'claro' }) {
  const quadro = useRef<HTMLIFrameElement>(null)
  const [estado, setEstado] = useState(estadoInicial)
  const [tentativa,setTentativa]=useState(0)
  const [demorou,setDemorou]=useState(false)
  const [legenda, setLegenda] = useState('')
  const [narra, setNarra] = useState(false)
  const [aviso, setAviso] = useState('')
  const falaAtual = useRef('')
  const voz = useRef(false)
  const audio = useRef<HTMLAudioElement>(null)
  const [vozEscolhida,setVozEscolhida]=useState<VozGravada>('dora')
  const [volume,setVolume]=useState(100)
  const [velocidade,setVelocidade]=useState(1)
  const preferencias=useRef({voz:vozEscolhida,volume,velocidade})
  const ultimaFala=useRef<{texto:string;chave:string;indice:number}|null>(null)
  const geracao=useRef(0)
  const estadoAtual=useRef(estadoInicial)
  const enviar = (tipo: string, extra: Record<string, unknown> = {}) => {
    quadro.current?.contentWindow?.postMessage({prumoDemo:1,tipo,...extra},'*')
  }
  const calar=()=>{geracao.current++;falaAtual.current='';const a=audio.current;if(a){a.onended=a.onerror=null;a.pause();a.removeAttribute('src');a.load()}quadro.current?.ownerDocument.defaultView?.speechSynthesis?.cancel()}
  const narrar=(f:{texto:string;chave:string;indice:number})=>{
    calar();const seq=geracao.current;falaAtual.current=f.indice+':'+f.texto;const win=quadro.current?.ownerDocument.defaultView;const a=audio.current;if(!win||!a)return
    const fim=()=>{if(seq===geracao.current)enviar('fala-fim',{indice:f.indice})}
    let alternativa=false
    const fallback=()=>{if(seq!==geracao.current||alternativa)return;alternativa=true;a.onended=a.onerror=null;a.pause();const synth=win.speechSynthesis;const Voz=win.SpeechSynthesisUtterance;const v=synth?.getVoices().find(v=>/^pt-BR/i.test(v.lang))??synth?.getVoices().find(v=>/^pt/i.test(v.lang));if(!synth||!Voz||!v){setAviso('Narração indisponível neste navegador. A apresentação continua com legendas.');fim();return}setAviso('Áudio original indisponível; usando a voz do navegador.');const u=new Voz(f.texto);u.voice=v;u.lang=v.lang;u.volume=preferencias.current.volume/100;u.rate=preferencias.current.velocidade;u.onend=u.onerror=fim;synth.speak(u)}
    a.volume=preferencias.current.volume/100;a.playbackRate=preferencias.current.velocidade;a.onended=fim;a.onerror=fallback;a.src='https://prumo-qa-docs.onrender.com/narracao/'+preferencias.current.voz+'/'+hashDaNarracao(f.chave)+'.mp3';a.play().catch(fallback)
  }
  useEffect(() => {
    const win = quadro.current?.ownerDocument.defaultView
    if (!win) return
    const receber = (ev: MessageEvent) => {
      // Sandbox sem allow-same-origin: a origem é opaca. Aceitar exclusivamente a janela da demonstração.
      if(ev.source !== quadro.current?.contentWindow || ev.origin !== 'null' || ev.data?.prumoDemo !== 1 || ev.data?.tipo !== 'estado') return
      const m = ev.data, e = m.estado
      if(!e || !Number.isInteger(e.indice) || !Number.isInteger(e.total) || e.total < 1 || e.total > 10000 || e.indice < 0 || e.indice > e.total) return
      const novo={ativo:e.ativo===true,pausado:e.pausado===true,livre:e.livre===true,concluido:e.concluido===true,indice:e.indice,total:e.total}
      estadoAtual.current=novo;setEstado(novo)
      setLegenda(typeof m.texto==='string' ? m.texto.slice(0,2500) : typeof m.legenda==='string' ? m.legenda.slice(0,2500) : '')
      const texto=typeof m.fala==='string'?m.fala.slice(0,2500):''
      if(texto)ultimaFala.current={texto,chave:typeof m.chave==='string'?m.chave.slice(0,4000):texto,indice:e.indice}
      if(!novo.ativo||novo.pausado){if(falaAtual.current)calar();return}
      const f=ultimaFala.current
      if(voz.current&&f&&f.indice===e.indice&&falaAtual.current!==f.indice+':'+f.texto)narrar(f)
    }
    win.addEventListener('message',receber)
    return ()=>{win.removeEventListener('message',receber);calar();win.speechSynthesis?.cancel();voz.current=false}
  },[])
  useEffect(()=>{enviar('tema',{valor:tema==='claro'?'claro':'escuro'})},[tema])
  const pararVoz=calar
  const atualizarAudio=(novaVoz:VozGravada,novoVolume:number,novaVelocidade:number)=>{preferencias.current={voz:novaVoz,volume:novoVolume,velocidade:novaVelocidade};setVozEscolhida(novaVoz);setVolume(novoVolume);setVelocidade(novaVelocidade);if(audio.current){audio.current.volume=novoVolume/100;audio.current.playbackRate=novaVelocidade}}
  const alternarVoz=()=>{
    const ativa=!narra
    voz.current=ativa;setNarra(ativa);setAviso('')
    if(!ativa)pararVoz()
    enviar('som',{ligado:ativa})
    if(ativa&&estadoAtual.current.ativo&&!estadoAtual.current.pausado&&ultimaFala.current?.indice===estadoAtual.current.indice)narrar(ultimaFala.current)
  }
  const pronto=estado.total>0
  useEffect(()=>{if(pronto)return;const win=quadro.current?.ownerDocument.defaultView;if(!win)return;const id=win.setTimeout(()=>setDemorou(true),18000);return()=>win.clearTimeout(id)},[pronto,tentativa])
  const tentarNovamente=()=>{pararVoz();estadoAtual.current=estadoInicial;setEstado(estadoInicial);setDemorou(false);setAviso('');setLegenda('');setTentativa(v=>v+1)}
  const tocando=estado.ativo&&!estado.pausado
  return <div className="docs-demo" data-pronto={pronto?'sim':'nao'}>
    <div className="docs-demo__cabecalho"><span>Prumo QA</span><span className="docs-demo__selo">Dados simulados</span></div>
    <div className="docs-demo__janela"><iframe key={tentativa} ref={quadro} title="Demonstração interativa do Prumo QA" src={origemDemo}
      sandbox="allow-scripts allow-forms" allow="microphone 'none'; camera 'none'; geolocation 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'"
      referrerPolicy="no-referrer" onLoad={()=>{enviar('tema',{valor:tema==='claro'?'claro':'escuro'});enviar('som',{ligado:voz.current})}} />
    {!pronto&&<div className="docs-demo__carregamento" role="status"><strong>{demorou?'A demonstração está demorando para responder.':'Carregando o aplicativo demonstrativo…'}</strong><span>{demorou?'Tente novamente ou abra a demonstração original.':'Preparando os dados simulados e as etapas da apresentação.'}</span>{demorou&&<><button type="button" onClick={tentarNovamente}>Tentar novamente</button><a href="https://prumo-qa-docs.onrender.com/demo.html" target="_blank" rel="noopener noreferrer">Abrir demonstração original</a></>}</div>}</div>
    <audio ref={audio} preload="none" aria-hidden="true" />
    <div className="docs-demo__controles" role="group" aria-label="Controles da demonstração">
      <button type="button" disabled={!pronto} aria-pressed={tocando} onClick={()=>enviar('tocar')}>Robô guia</button>
      <button type="button" disabled={!pronto} aria-pressed={estado.livre} onClick={()=>{pararVoz();enviar('assumir')}}>Eu mexo</button>
      <button type="button" disabled={!pronto} onClick={()=>{if(tocando)pararVoz();enviar('alternar')}}>{tocando?'Pausar':'Reproduzir'}</button>
      <button type="button" disabled={!pronto} onClick={()=>{pararVoz();enviar('reiniciar')}}>Reiniciar</button>
      <button type="button" disabled={!pronto} aria-pressed={narra} onClick={alternarVoz}>{narra?'Desligar voz':'Ativar voz'}</button>
      <progress aria-label="Progresso da apresentação" max={estado.total||1} value={estado.indice}/>
      <span>{pronto?`Etapa ${Math.min(estado.indice+1,estado.total)} de ${estado.total}`:'Carregando demonstração…'}</span>
    </div>
    <div className="docs-demo__audio"><label>Voz da narração<select aria-label="Voz da narração" value={vozEscolhida} onChange={e=>{atualizarAudio(e.target.value as VozGravada,volume,velocidade);if(narra&&estado.ativo&&!estado.pausado&&ultimaFala.current?.indice===estado.indice)narrar(ultimaFala.current)}}>{vozesGravadas.map(v=><option key={v} value={v}>{v[0].toUpperCase()+v.slice(1)}</option>)}</select></label><label>Volume da voz <input aria-label="Volume da voz" type="range" min={0} max={100} value={volume} onChange={e=>atualizarAudio(vozEscolhida,Number(e.target.value),velocidade)}/><span>{volume}%</span></label><label>Velocidade<select aria-label="Velocidade da voz" value={velocidade} onChange={e=>atualizarAudio(vozEscolhida,volume,Number(e.target.value))}>{[.75,1,1.25,1.5,2].map(v=><option key={v} value={v}>{v}×</option>)}</select></label></div>
    <p role="status" className="docs-demo__legenda">{aviso || legenda || 'Explore a interface livremente ou inicie a apresentação guiada. Nenhum teste real é executado.'}</p>
    <p className="docs-demo__aviso">Não informe senhas, chaves de API ou dados pessoais. A demonstração usa somente dados fictícios.</p>
  </div>
}
