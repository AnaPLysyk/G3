import type { SyntheticEvent } from 'react'

function loadAsset(doc: Document, type: 'css' | 'js', id: string, src: string) {
  if (doc.getElementById(id)) return

  if (type === 'css') {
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

function applyFinalHtmlPatches(event: SyntheticEvent<HTMLIFrameElement>) {
  const frame = event.currentTarget
  const doc = frame.contentDocument
  if (!doc) return

  // A base visual continua sendo o HTML final v161.
  // Estes arquivos restauram exatamente os ajustes incrementais v162/v163.
  loadAsset(doc, 'css', 'portfolio-v163-final-css', '/modulos/compartilhado/refinamentos/v163-final.css')
  loadAsset(doc, 'js', 'portfolio-v163-runtime-js', '/modulos/compartilhado/refinamentos/v163-runtime.js')
  loadAsset(doc, 'js', 'portfolio-v163-drag-js', '/modulos/compartilhado/refinamentos/v163-drag.js')
  loadAsset(doc, 'css', 'portfolio-conversational-chat-css', '/modulos/assistente/conversational-chat.css')
  loadAsset(doc, 'js', 'portfolio-conversational-chat-js', '/modulos/assistente/conversational-chat.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v171-css', '/modulos/compartilhado/refinamentos/refinements-v171.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v171-js', '/modulos/compartilhado/refinamentos/refinements-v171.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v173-css', '/modulos/compartilhado/refinamentos/refinements-v173.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v173-js', '/modulos/compartilhado/refinamentos/refinements-v173.js')
  loadAsset(doc, 'js', 'portfolio-refinements-v175-js', '/modulos/compartilhado/refinamentos/refinements-v175.js')
  loadAsset(doc, 'js', 'portfolio-refinements-v176-js', '/modulos/compartilhado/refinamentos/refinements-v176.js')
  loadAsset(doc, 'js', 'portfolio-refinements-v177-js', '/modulos/compartilhado/refinamentos/refinements-v177.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v178-css', '/modulos/compartilhado/refinamentos/refinements-v178.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v178-js', '/modulos/compartilhado/refinamentos/refinements-v178.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v179-css', '/modulos/compartilhado/refinamentos/refinements-v179.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v179-js', '/modulos/compartilhado/refinamentos/refinements-v179.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v180-css', '/modulos/compartilhado/refinamentos/refinements-v180.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v180-js', '/modulos/compartilhado/refinamentos/refinements-v180.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v181-css', '/modulos/compartilhado/refinamentos/refinements-v181.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v181-js', '/modulos/compartilhado/refinamentos/refinements-v181.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v182-css', '/modulos/compartilhado/refinamentos/refinements-v182.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v182-js', '/modulos/compartilhado/refinamentos/refinements-v182.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v183-css', '/modulos/compartilhado/refinamentos/refinements-v183.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v183-js', '/modulos/compartilhado/refinamentos/refinements-v183.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v184-css', '/modulos/compartilhado/refinamentos/refinements-v184.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v184-js', '/modulos/compartilhado/refinamentos/refinements-v184.js')
  loadAsset(doc, 'css', 'portfolio-refinements-v185-css', '/modulos/compartilhado/refinamentos/refinements-v185.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v185-js', '/modulos/compartilhado/refinamentos/refinements-v185.js')
  // v199 substitui a pilha experimental v190-v198 por uma única fonte de verdade.
  loadAsset(doc, 'css', 'portfolio-refinements-v199-css', '/modulos/compartilhado/refinamentos/refinements-v199.css')
  loadAsset(doc, 'js', 'portfolio-refinements-v199-js', '/modulos/compartilhado/refinamentos/refinements-v199.js')
}

export default function App() {
  return (
    <main className="prototype-shell">
      <iframe
        className="prototype-frame"
        src="/prototype-final.html"
        title="Portfólio profissional de Ana Paula de Lima Lysyk"
        onLoad={applyFinalHtmlPatches}
      />
    </main>
  )
}
