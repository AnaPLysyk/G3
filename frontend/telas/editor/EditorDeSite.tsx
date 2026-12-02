import { useEffect, useRef, useState } from 'react'
import type {
  ComponenteDoSite,
  PaginaDoSite,
  SecaoDoSite,
  WebsiteDocument,
} from '../../compartilhado/modelo-site'
import { MODELOS_DE_SITE, atualizarConteudoDoComponente, acompanharFundo, obterSite } from '../../compartilhado/modelo-site'
import MarcaPrumo from '../../compartilhado/MarcaPrumo'
import RenderizadorDeSite, { type AlvoDeTexto } from '../site-publico/RenderizadorDeSite'
import { salvarMeuPortfolio, type MeuPortfolio } from '../login/sessao'
import PainelDeConteudo from './PainelDeConteudo'
import PreviaInterativa, { type AcaoDoElemento, type AlvoDeImagem } from './PreviaInterativa'
import { importarImagem } from './importar-imagem'
import { idNovo, type EstiloDoSite } from '../../compartilhado/modelo-site'
import PainelDeAparencia from './PainelDeAparencia'
import './editor-de-site.css'

type AbaEditor = 'conteudo' | 'aparencia' | 'ia'
type Dispositivo = 'computador' | 'tablet' | 'celular'

// Tudo o que os painéis precisam para ler e alterar o site em edição.
export interface Edicao {
  site: WebsiteDocument
  pagina?: PaginaDoSite
  secao?: SecaoDoSite
  componente?: ComponenteDoSite
  atualizarSite: (alterar: (atual: WebsiteDocument) => WebsiteDocument) => void
  atualizarPagina: (alterar: (atual: PaginaDoSite) => PaginaDoSite) => void
  atualizarSecao: (id: string, alterar: (atual: SecaoDoSite) => SecaoDoSite) => void
  atualizarComponente: (id: string, alterar: (atual: ComponenteDoSite) => ComponenteDoSite) => void
  selecionar: (secaoId: string, componenteId: string) => void
  definirPaginaId: (id: string) => void
}

interface Props {
  portfolio: MeuPortfolio
  aoSalvar: (portfolio: MeuPortfolio) => void
  // Avisa quem está em volta se há alterações ainda não salvas (usado ao trocar de site).
  aoMudarAlteracoes?: (alterado: boolean) => void
}

interface Historico {
  anterior: WebsiteDocument[]
  atual: WebsiteDocument
  futuro: WebsiteDocument[]
}

const LIMITE_DO_HISTORICO = 40

// O editor usa a identidade do Prumo e o mesmo tema escolhido na tela inicial; os sites criados não herdam nada disso.
function temaInicial(): 'claro' | 'escuro' {
  try {
    const salvo = localStorage.getItem('prumo-tema')
    if (salvo === 'claro' || salvo === 'escuro') return salvo
  } catch {
    // Sem armazenamento, segue a preferência do navegador.
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro'
}

const NUMERO_DA_ABA: Record<AbaEditor, string> = { conteudo: '01', aparencia: '02', ia: '03' }

function siteDoPortfolio(portfolio: MeuPortfolio) {
  return obterSite(
    portfolio.conteudo?.website,
    portfolio.conteudo?.prototypeState,
    portfolio.conteudo?.profile?.name ?? '',
  )
}

export default function EditorDeSite({ portfolio, aoSalvar, aoMudarAlteracoes }: Props) {
  const [historico, setHistorico] = useState<Historico>(() => ({ anterior: [], atual: siteDoPortfolio(portfolio), futuro: [] }))
  const site = historico.atual
  const [aba, setAba] = useState<AbaEditor>('conteudo')
  const [tema] = useState<'claro' | 'escuro'>(temaInicial)
  const [dispositivo, setDispositivo] = useState<Dispositivo>('computador')
  const [previsualizandoPublicacao, setPrevisualizandoPublicacao] = useState(false)
  const [paginaId, definirPaginaId] = useState(site.paginas.find((item) => item.inicial)?.id ?? site.paginas[0]?.id ?? '')
  const [secaoId, setSecaoId] = useState('')
  const [componenteId, setComponenteId] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  // Instantâneo do que está salvo: serve para avisar sobre alterações não salvas.
  const [textoSalvo, setTextoSalvo] = useState(() => JSON.stringify(site))
  const moldura = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('modo-previa-publicacao', previsualizandoPublicacao)
    return () => document.documentElement.classList.remove('modo-previa-publicacao')
  }, [previsualizandoPublicacao])

  const pagina = site.paginas.find((item) => item.id === paginaId) ?? site.paginas[0]
  const secao = pagina?.secoes.find((item) => item.id === secaoId)
  const componente = secao?.componentes.find((item) => item.id === componenteId)
  const alterado = JSON.stringify(site) !== textoSalvo
  const modelo = MODELOS_DE_SITE[site.tipo]
  const rotuloDoSegmento = modelo.segmentos.find((item) => item.valor === site.segmento)?.rotulo ?? site.segmento

  function atualizarSite(alterar: (atual: WebsiteDocument) => WebsiteDocument) {
    setHistorico((estado) => {
      const proximo = alterar(estado.atual)
      if (proximo === estado.atual) return estado
      return { anterior: [...estado.anterior.slice(-(LIMITE_DO_HISTORICO - 1)), estado.atual], atual: proximo, futuro: [] }
    })
    setMensagem('')
  }

  function desfazer() {
    setHistorico((estado) => estado.anterior.length === 0 ? estado : {
      anterior: estado.anterior.slice(0, -1),
      atual: estado.anterior[estado.anterior.length - 1],
      futuro: [estado.atual, ...estado.futuro],
    })
  }

  function refazer() {
    setHistorico((estado) => estado.futuro.length === 0 ? estado : {
      anterior: [...estado.anterior, estado.atual],
      atual: estado.futuro[0],
      futuro: estado.futuro.slice(1),
    })
  }

  useEffect(() => {
    function aoPressionar(evento: KeyboardEvent) {
      if (!(evento.ctrlKey || evento.metaKey) || evento.altKey || evento.key.toLowerCase() !== 'z') return
      const alvo = evento.target
      if (alvo instanceof HTMLElement && (alvo.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(alvo.tagName))) return
      evento.preventDefault()
      if (evento.shiftKey) refazer()
      else desfazer()
    }
    window.addEventListener('keydown', aoPressionar)
    return () => window.removeEventListener('keydown', aoPressionar)
  }, [])

  useEffect(() => {
    aoMudarAlteracoes?.(alterado)
  }, [alterado])

  useEffect(() => {
    if (!alterado) return
    const avisar = (evento: BeforeUnloadEvent) => { evento.preventDefault() }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [alterado])

  // Esc limpa a seleção (quando não se está digitando em um campo ou texto da prévia).
  useEffect(() => {
    function aoSair(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return
      const alvo = evento.target
      if (alvo instanceof HTMLElement && (alvo.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(alvo.tagName))) return
      setSecaoId('')
      setComponenteId('')
    }
    window.addEventListener('keydown', aoSair)
    return () => window.removeEventListener('keydown', aoSair)
  }, [])

  // Ao escolher um elemento (por exemplo, ao adicioná-lo), a prévia rola até ele.
  useEffect(() => {
    if (!componenteId) return
    moldura.current?.querySelector(`[data-cid="${CSS.escape(componenteId)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [componenteId])

  // Ao escolher uma seção na lista, a prévia rola até ela.
  useEffect(() => {
    if (!secaoId) return
    moldura.current?.querySelector(`[id="${CSS.escape(secaoId)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [secaoId])

  const edicao: Edicao = {
    site,
    pagina,
    secao,
    componente,
    atualizarSite,
    atualizarPagina: (alterar) => atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((item) => item.id === pagina?.id ? alterar(item) : item),
    })),
    atualizarSecao: (id, alterar) => atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((item) => item.id !== pagina?.id ? item : {
        ...item,
        secoes: item.secoes.map((itemSecao) => itemSecao.id === id ? alterar(itemSecao) : itemSecao),
      }),
    })),
    atualizarComponente: (id, alterar) => {
      if (!secao) return
      atualizarSite((atual) => ({
        ...atual,
        paginas: atual.paginas.map((item) => item.id !== pagina?.id ? item : {
          ...item,
          secoes: item.secoes.map((itemSecao) => itemSecao.id !== secao.id ? itemSecao : {
            ...itemSecao,
            componentes: itemSecao.componentes.map((itemComponente) => itemComponente.id === id ? alterar(itemComponente) : itemComponente),
          }),
        }),
      }))
    },
    selecionar: (novaSecao, novoComponente) => { setSecaoId(novaSecao); setComponenteId(novoComponente) },
    definirPaginaId,
  }

  // Cancelar descarta o que não foi salvo e volta ao último documento salvo, depois de confirmar.
  function cancelarAlteracoes() {
    if (!alterado) return
    if (!window.confirm('Descartar as alterações que ainda não foram salvas?')) return
    setHistorico({ anterior: [], atual: JSON.parse(textoSalvo) as WebsiteDocument, futuro: [] })
    setSecaoId('')
    setComponenteId('')
    setErro('')
    setMensagem('')
  }

  // Texto escrito direto na prévia: entra no histórico (desfazer/refazer) como qualquer outra alteração.
  function editarTexto(alvo: AlvoDeTexto, valor: string) {
    const limite = alvo.campo === 'nomeDoSite' || alvo.campo === 'tituloDaSecao' ? 120
      : alvo.campo === 'titulo' ? 160 : alvo.campo === 'texto' ? 10000 : alvo.campo === 'subtitulo' ? 300
      : alvo.campo === 'preco' ? 80 : 500
    // O corte não pode ser silencioso: quem colou um texto grande precisa saber que parte ficou de fora.
    // atualizarSite limpa a mensagem, por isso o aviso é definido depois da atualização.
    const avisarCorte = () => { if (valor.length > limite) setMensagem(`Este campo aceita até ${limite} caracteres. O texto foi reduzido.`) }
    if (alvo.campo === 'nomeDoSite') {
      atualizarSite((atual) => ({ ...atual, nome: valor.slice(0, 120) }))
      avisarCorte()
      return
    }
    atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((itemPagina) => itemPagina.id !== pagina?.id ? itemPagina : {
        ...itemPagina,
        secoes: itemPagina.secoes.map((itemSecao) => {
          if (itemSecao.id !== alvo.secaoId) return itemSecao
          if (alvo.campo === 'tituloDaSecao') return { ...itemSecao, titulo: valor.slice(0, 120) }
          return {
            ...itemSecao,
            componentes: itemSecao.componentes.map((itemComponente) => {
              if (itemComponente.id !== alvo.componenteId) return itemComponente
              // Escrever na prévia tira o elemento da condição de "exemplo".
              if (alvo.campo === 'titulo') return atualizarConteudoDoComponente(itemComponente, { titulo: valor.slice(0, 160) })
              if (alvo.campo === 'texto') return atualizarConteudoDoComponente(itemComponente, { texto: valor.slice(0, 10000) })
              if (alvo.campo === 'subtitulo') return atualizarConteudoDoComponente(itemComponente, { subtitulo: valor.slice(0, 300) })
              if (alvo.campo === 'preco') return atualizarConteudoDoComponente(itemComponente, { preco: valor.slice(0, 80) })
              const itens = [...itemComponente.itens]
              if (alvo.indice !== undefined && alvo.indice < itens.length) itens[alvo.indice] = valor.slice(0, 500)
              return atualizarConteudoDoComponente(itemComponente, { itens })
            }),
          }
        }),
      }),
    }))
    avisarCorte()
  }


  // ---------- ações feitas direto na prévia: mover, ajustar, trocar imagem e botões da barra contextual ----------
  function moverComponente(origem: { secaoId: string; componenteId: string }, destino: { secaoId: string; indice: number }) {
    atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((itemPagina) => {
        if (itemPagina.id !== pagina?.id) return itemPagina
        const elemento = itemPagina.secoes.find((item) => item.id === origem.secaoId)?.componentes.find((item) => item.id === origem.componenteId)
        if (!elemento) return itemPagina
        const semElemento = itemPagina.secoes.map((item) => item.id === origem.secaoId
          ? { ...item, componentes: item.componentes.filter((filho) => filho.id !== elemento.id) }
          : item)
        const secoesNovas = semElemento.map((item) => item.id === destino.secaoId
          ? { ...item, componentes: [...item.componentes.slice(0, destino.indice), elemento, ...item.componentes.slice(destino.indice)] }
          : item)
        const antes = itemPagina.secoes.find((item) => item.id === origem.secaoId)?.componentes.findIndex((filho) => filho.id === elemento.id)
        if (origem.secaoId === destino.secaoId && antes === destino.indice) return itemPagina
        return { ...itemPagina, secoes: secoesNovas }
      }),
    }))
    setSecaoId(destino.secaoId)
    setComponenteId(origem.componenteId)
  }

  function ajustarEstilo(idDaSecao: string, idDoComponente: string, parcial: Partial<EstiloDoSite>) {
    atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((itemPagina) => itemPagina.id !== pagina?.id ? itemPagina : {
        ...itemPagina,
        secoes: itemPagina.secoes.map((item) => item.id !== idDaSecao ? item : {
          ...item,
          componentes: item.componentes.map((filho) => filho.id !== idDoComponente ? filho : { ...filho, estilo: { ...filho.estilo, ...parcial } }),
        }),
      }),
    }))
  }

  function acaoDoElemento(acao: AcaoDoElemento, idDaSecao: string, idDoComponente: string | null) {
    if (acao === 'selecionar-pai') { setSecaoId(idDaSecao); setComponenteId(''); return }
    if (!idDoComponente) {
      edicao.atualizarPagina((atualPagina) => {
        const indice = atualPagina.secoes.findIndex((item) => item.id === idDaSecao)
        const secoes = [...atualPagina.secoes]
        if (indice < 0) return atualPagina
        if (acao === 'subir' || acao === 'descer') {
          const destino = indice + (acao === 'subir' ? -1 : 1)
          if (destino < 0 || destino >= secoes.length) return atualPagina
          ;[secoes[indice], secoes[destino]] = [secoes[destino], secoes[indice]]
        } else if (acao === 'duplicar') {
          const original = secoes[indice]
          secoes.splice(indice + 1, 0, {
            ...structuredClone(original),
            id: idNovo('secao'),
            componentes: original.componentes.map((filho) => ({ ...structuredClone(filho), id: idNovo('componente') })),
          })
        } else if (acao === 'excluir') secoes.splice(indice, 1)
        else if (acao === 'ocultar') secoes[indice] = { ...secoes[indice], visivel: false }
        return { ...atualPagina, secoes }
      })
      if (acao === 'excluir' || acao === 'ocultar') { setSecaoId(''); setComponenteId('') }
      return
    }
    if (acao === 'alternar-livre') {
      const atual = secao?.componentes.find((filho) => filho.id === idDoComponente)?.estilo?.posicaoLivre
      ajustarEstilo(idDaSecao, idDoComponente, atual ? { posicaoLivre: false, deslocamentoX: 0, deslocamentoY: 0 } : { posicaoLivre: true, deslocamentoX: 0, deslocamentoY: 0 })
      return
    }
    const secoes = pagina?.secoes ?? []
    const posicaoDaSecao = secoes.findIndex((item) => item.id === idDaSecao)
    const lista = secoes[posicaoDaSecao]?.componentes ?? []
    const posicao = lista.findIndex((filho) => filho.id === idDoComponente)
    if (posicao < 0) return
    if (acao === 'subir' || acao === 'descer') {
      const destino = posicao + (acao === 'subir' ? -1 : 1)
      if (destino >= 0 && destino < lista.length) return moverComponente({ secaoId: idDaSecao, componenteId: idDoComponente }, { secaoId: idDaSecao, indice: destino })
      // Na ponta da seção, o elemento passa para a seção vizinha.
      const vizinha = secoes[posicaoDaSecao + (acao === 'subir' ? -1 : 1)]
      if (vizinha) moverComponente({ secaoId: idDaSecao, componenteId: idDoComponente }, { secaoId: vizinha.id, indice: acao === 'subir' ? vizinha.componentes.length : 0 })
      return
    }
    if (acao === 'duplicar') {
      const original = lista[posicao]
      const copia = { ...structuredClone(original), id: idNovo('componente'), titulo: original.titulo ? `${original.titulo} (cópia)` : '' }
      edicao.atualizarSecao(idDaSecao, (atual) => ({ ...atual, componentes: [...atual.componentes.slice(0, posicao + 1), copia, ...atual.componentes.slice(posicao + 1)] }))
      setComponenteId(copia.id)
      return
    }
    if (acao === 'excluir') {
      edicao.atualizarSecao(idDaSecao, (atual) => ({ ...atual, componentes: atual.componentes.filter((filho) => filho.id !== idDoComponente) }))
      setComponenteId('')
    }
  }

  async function trocarImagem(alvo: AlvoDeImagem, arquivo: File | null) {
    if (!arquivo && alvo.acao !== 'remover') return
    let endereco = ''
    if (arquivo) {
      try {
        endereco = await importarImagem(arquivo)
        setErro('')
      } catch (falha) {
        setErro(falha instanceof Error ? falha.message : 'Não foi possível importar a imagem.')
        return
      }
    }
    if (alvo.campo === 'logo') {
      atualizarSite((atual) => ({ ...atual, logo: endereco }))
      return
    }
    // Fundo próprio da seção: a foto vira o fundo dela (ou volta a herdar o do site se for removida).
    if (alvo.campo === 'fundoDaSecao') {
      atualizarSite((atual) => {
        const trocado: WebsiteDocument = {
          ...atual,
          paginas: atual.paginas.map((itemPagina) => itemPagina.id !== pagina?.id ? itemPagina : {
            ...itemPagina,
            secoes: itemPagina.secoes.map((item) => {
              if (item.id !== alvo.secaoId) return item
              if (!endereco) {
                const { tipoDeFundo, imagemDeFundo, corSobreposta, opacidadeSobreposta, ...resto } = item.estilo ?? {}
                void tipoDeFundo; void imagemDeFundo; void corSobreposta; void opacidadeSobreposta
                return { ...item, estilo: resto }
              }
              return { ...item, estilo: { ...item.estilo, tipoDeFundo: 'imagem', imagemDeFundo: endereco } }
            }),
          }),
        }
        // Foto nova pode deixar o texto ilegível: o texto da seção acompanha sozinho.
        return acompanharFundo(trocado)
      })
      return
    }
    atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((itemPagina) => itemPagina.id !== pagina?.id ? itemPagina : {
        ...itemPagina,
        secoes: itemPagina.secoes.map((item) => item.id !== alvo.secaoId ? item : {
          ...item,
          componentes: item.componentes.map((filho) => {
            if (filho.id !== alvo.componenteId) return filho
            if (alvo.acao === 'adicionar') {
              if (!endereco) return filho
              return atualizarConteudoDoComponente(filho, { itens: [...filho.itens, endereco] })
            }
            if (alvo.acao === 'remover') {
              return alvo.indice >= 0
                ? { ...filho, itens: filho.itens.filter((_, posicao) => posicao !== alvo.indice) }
                : { ...filho, midia: '' }
            }
            if (alvo.indice >= 0) {
              const itens = filho.itens.map((valor, posicao) => posicao === alvo.indice ? endereco : valor)
              return atualizarConteudoDoComponente(filho, { itens })
            }
            return atualizarConteudoDoComponente(filho, { midia: endereco })
          }),
        }),
      }),
    }))
  }

  // Salvar grava só o rascunho; Publicar grava e também atualiza o site que os visitantes veem.
  async function gravar(publicar: boolean) {
    setSalvando(true)
    setErro('')
    setMensagem('')
    try {
      const atualizado = await salvarMeuPortfolio(portfolio, site, publicar)
      aoSalvar(atualizado)
      // Elementos que ainda são exemplo não vão ao ar: sem conteúdo próprio, a página pública fica em branco.
      const temConteudoProprio = site.paginas.some((itemPagina) => itemPagina.secoes.some((itemSecao) =>
        itemSecao.visivel !== false && itemSecao.componentes.some((itemComponente) => !itemComponente.exemplo)))
      const salvo = atualizado.conteudo.website ?? site
      setHistorico({ anterior: [], atual: salvo, futuro: [] })
      setTextoSalvo(JSON.stringify(salvo))
      setMensagem(publicar
        ? `Alterações salvas e publicadas.${temConteudoProprio ? '' : ' Atenção: o site ainda não tem conteúdo próprio, então a página pública aparece vazia. Escreva ou importe algo nos elementos de exemplo.'}`
        : 'Rascunho salvo. O site publicado não mudou.')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar as alterações.')
    } finally {
      setSalvando(false)
    }
  }

  const nadaParaPublicar = portfolio.publicado && !portfolio.alteracoesNaoPublicadas && !alterado
  const situacaoDoSite = !portfolio.publicado
    ? 'Rascunho · ainda não publicado'
    : portfolio.alteracoesNaoPublicadas || alterado ? 'Rascunho com alterações não publicadas' : 'Publicado'

  const dispositivos = [
    { modo: 'computador', rotulo: 'Computador', icone: '▭' },
    { modo: 'tablet', rotulo: 'Tablet', icone: '◫' },
    { modo: 'celular', rotulo: 'Celular', icone: '▯' },
  ] as const

  return (
    <main className={`site-editor site-editor--${dispositivo}${aba === 'ia' ? ' site-editor--ia' : ''}${previsualizandoPublicacao ? ' site-editor--previsualizacao' : ''}`} data-tema={tema}>
      {aba !== 'ia' && (
        <section className="site-editor__previa" aria-label="Prévia do site">
          <div className="site-editor__moldura" ref={moldura}>
            <RenderizadorDeSite
              key={previsualizandoPublicacao ? 'publicacao' : 'edicao'}
              site={site}
              modoEdicao={!previsualizandoPublicacao}
              paginaId={previsualizandoPublicacao ? undefined : pagina?.id}
              secaoSelecionada={previsualizandoPublicacao ? undefined : secaoId}
              componenteSelecionado={previsualizandoPublicacao ? undefined : componenteId}
              aoSelecionarSecao={previsualizandoPublicacao ? undefined : (id) => edicao.selecionar(id, '')}
              aoSelecionarComponente={previsualizandoPublicacao ? undefined : (idDaSecao, idDoComponente) => edicao.selecionar(idDaSecao, idDoComponente)}
              aoEditarTexto={previsualizandoPublicacao ? undefined : editarTexto}
            />
          </div>
          {!previsualizandoPublicacao && (
            <PreviaInterativa
              moldura={moldura}
              site={site}
              paginaId={pagina?.id}
              secaoId={secaoId}
              componenteId={componenteId}
              aoSelecionar={(idDaSecao, idDoComponente) => edicao.selecionar(idDaSecao, idDoComponente)}
              aoMover={moverComponente}
              aoAjustarEstilo={ajustarEstilo}
              aoAcao={acaoDoElemento}
              aoImagem={(alvo, arquivo) => { void trocarImagem(alvo, arquivo) }}
            />
          )}
          <div className="site-editor__ferramentas" role="toolbar" aria-label="Ferramentas da prévia">
            {!previsualizandoPublicacao && (
              <div role="group" aria-label="Histórico de alterações">
                <button type="button" onClick={desfazer} disabled={!historico.anterior.length} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">↶</button>
                <button type="button" onClick={refazer} disabled={!historico.futuro.length} title="Refazer (Ctrl+Shift+Z)" aria-label="Refazer">↷</button>
              </div>
            )}
            <div role="group" aria-label="Modo de visualização">
              <button
                type="button"
                aria-label={previsualizandoPublicacao ? 'Voltar à edição' : 'Ver prévia da publicação'}
                title={previsualizandoPublicacao ? 'Voltar à edição' : 'Ver prévia da publicação'}
                onClick={() => setPrevisualizandoPublicacao(!previsualizandoPublicacao)}
              >{previsualizandoPublicacao ? '✎' : '◉'}</button>
            </div>
            <div role="group" aria-label="Tamanho da prévia">
              {dispositivos.map((item) => (
                <button key={item.modo} type="button" aria-pressed={dispositivo === item.modo} aria-label={item.rotulo} title={item.rotulo} onClick={() => setDispositivo(item.modo)}>{item.icone}</button>
              ))}
            </div>
          </div>
        </section>
      )}

      <aside className="site-editor__lateral" aria-label="Área de edição">
        <header className="site-editor__cabecalho">
          <MarcaPrumo compacta />
          <div>
            <small>MEU SITE</small>
            <h1>{site.nome || 'Seu site'}</h1>
            {alterado
              ? <p className="site-editor__pendente" role="status">● Alterações não salvas</p>
              : <p className="site-editor__situacao">{situacaoDoSite}</p>}
          </div>
        </header>

        <nav className="site-editor__abas" aria-label="Áreas do editor">
          {(['conteudo', 'aparencia', 'ia'] as const).map((item) => (
            <button key={item} type="button" aria-pressed={aba === item} onClick={() => setAba(item)}>
              <span aria-hidden="true">{NUMERO_DA_ABA[item]}</span> {item === 'conteudo' ? 'Conteúdo' : item === 'aparencia' ? 'Aparência' : 'IA'}
            </button>
          ))}
        </nav>

        <div className="site-editor__corpo-lateral">
          {mensagem && <p className="site-editor__mensagem" role="status">{mensagem}</p>}
          {erro && <p className="site-editor__erro" role="alert">{erro}</p>}
          <section className="site-editor__painel" aria-label={aba === 'conteudo' ? 'Conteúdo' : aba === 'aparencia' ? 'Aparência' : 'Inteligência artificial'}>
            {aba === 'conteudo' && <PainelDeConteudo edicao={edicao} aoErrar={setErro} />}
            {aba === 'aparencia' && <PainelDeAparencia edicao={edicao} aoErrar={setErro} />}
            {aba === 'ia' && (
              <div className="site-editor__ia">
                <iframe
                  title="Configurações de IA do site"
                  src={`/prototipo.html?portfolio=${encodeURIComponent(portfolio.endereco)}&modo=ia`}
                  loading="lazy"
                />
              </div>
            )}
          </section>
        </div>

        <footer className="site-editor__rodape">
          <button type="button" className="site-editor__cancelar" onClick={cancelarAlteracoes} disabled={!alterado}>
            <span aria-hidden="true">✕</span> Cancelar
          </button>
          <button type="button" className="site-editor__salvar" onClick={() => gravar(false)} disabled={salvando || !alterado} aria-label="Salvar rascunho">
            <span aria-hidden="true">✓</span> Salvar
          </button>
          <button type="button" className="site-editor__botao-principal" onClick={() => gravar(true)} disabled={salvando || nadaParaPublicar} aria-label={salvando ? 'Salvando' : 'Publicar'}>
            <span aria-hidden="true">↗</span> {salvando ? 'Salvando…' : 'Publicar'}
          </button>
        </footer>
      </aside>
    </main>
  )
}
