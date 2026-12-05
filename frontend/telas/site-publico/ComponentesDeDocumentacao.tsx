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
