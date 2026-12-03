import { useRef, useState, type ChangeEvent } from 'react'
import type {
  ComponenteDoSite,
  EstiloDoSite,
  FormatoDeLista,
  PaginaDoSite,
  SecaoDoSite,
  TipoDeComponente,
  TipoDeSite,
} from '../../compartilhado/modelo-site'
import {
  MODELOS_DE_SITE,
  TIPOS_DE_SITE,
  aparenciaInicial,
  criarComponente,
  criarSite,
  idNovo,
  atualizarConteudoDoComponente,
  paletaDoSegmento,
  atualizarExemplosDoSegmento,
  contarExemplos,
  listarExemplos,
  estilosDoTipo,
  aplicarEstiloInicial,
  complementoEAvisoDoRodape,
  estiloDaSecaoComAcabamento,
  estruturaDoSite,
} from '../../compartilhado/modelo-site'
import {
  CAMPOS_NA_PREVIA,
  CATEGORIAS_DE_COMPONENTES,
  ROTULO_COMPONENTE,
  SECOES_PRONTAS,
  SIMBOLO_COMPONENTE,
  TIPOS_COM_FORMATO,
  type SecaoPronta,
  camposDoComponente,
  type CampoDoComponente,
} from './catalogo-de-componentes'
import type { ConfigDoWhatsapp } from '../../compartilhado/pedido'
import { criarSiteG3Institucional } from './modelo-g3-institucional'
import { criarSiteAcaiDaThais } from './modelo-acai-da-thais'
import { importarImagem } from './importar-imagem'
import { FormularioNovoWhatsapp, PainelDeRecursos } from './PainelDeRecursos'
import type { Edicao } from './EditorDeSite'

const PERSONALIZADO = '__personalizado'

function mover<T>(lista: T[], de: number, para: number) {
  if (de === para || para < 0 || para >= lista.length) return lista
  const copia = [...lista]
  const [item] = copia.splice(de, 1)
  copia.splice(para, 0, item)
  return copia
}

function nomeDoComponente(componente: ComponenteDoSite) {
  const nome = componente.titulo.trim() || componente.texto.trim().slice(0, 40)
  return `${ROTULO_COMPONENTE[componente.tipo]}${nome ? ` · ${nome}` : ''}`
}

function copiaComIdsNovos(secao: SecaoDoSite): SecaoDoSite {
  return {
    ...structuredClone(secao),
    id: idNovo('secao'),
    titulo: `${secao.titulo} (cópia)`,
    componentes: secao.componentes.map((componente) => ({ ...structuredClone(componente), id: idNovo('componente') })),
  }
}

function BotaoIcone({ rotulo, simbolo, aoClicar, desabilitado }: {
  rotulo: string
  simbolo: string
  aoClicar: () => void
  desabilitado?: boolean
}) {
  return (
    <button type="button" aria-label={rotulo} title={rotulo} onClick={aoClicar} disabled={desabilitado}>{simbolo}</button>
  )
}

// ---------- Propriedades do elemento: só os campos que pertencem ao tipo selecionado ----------

export function CampoDeImagem({ valor, rotulo, aoMudar, aoErrar }: {
  valor: string
  rotulo: string
  aoMudar: (valor: string) => void
  aoErrar: (mensagem: string) => void
}) {
  const importada = valor.startsWith('data:')
  const [arrastando, definirArrastando] = useState(false)
  async function importar(arquivo: File | undefined) {
    if (!arquivo) return
    try {
      aoMudar(await importarImagem(arquivo))
      aoErrar('')
    } catch (falha) {
      aoErrar(falha instanceof Error ? falha.message : 'Não foi possível importar a imagem.')
    }
  }
  async function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    await importar(arquivo)
  }
  return (
    <div className="campo">
      <span>{rotulo}</span>
      <div
        className={`soltar${arrastando ? ' is-arrastando' : ''}${importada ? ' tem-imagem' : ''}`}
        onDragOver={(evento) => { evento.preventDefault(); definirArrastando(true) }}
        onDragLeave={() => definirArrastando(false)}
        onDrop={(evento) => { evento.preventDefault(); definirArrastando(false); void importar(evento.dataTransfer.files?.[0]) }}
      >
        {importada
          ? <><img className="campo__miniatura" src={valor} alt="" /><small>Imagem importada</small><button type="button" onClick={() => aoMudar('')}>Remover</button></>
          : <span className="soltar__texto"><span aria-hidden="true">⇪</span>Arraste uma imagem aqui ou</span>}
        <label className="botao-arquivo">Importar
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={aoEscolher} />
        </label>
      </div>
      {!importada && <input type="url" aria-label={`${rotulo} — endereço`} value={valor} placeholder="ou cole o endereço https://..." onChange={(evento) => aoMudar(evento.target.value)} />}
    </div>
  )
}

function CampoDeImagens({ valor, aoMudar, aoErrar }: {
  valor: string[]
  aoMudar: (valor: string[]) => void
  aoErrar: (mensagem: string) => void
}) {
  const [endereco, setEndereco] = useState('')
  async function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(evento.target.files ?? [])
    evento.target.value = ''
    try {
      const novas: string[] = []
      for (const arquivo of arquivos) novas.push(await importarImagem(arquivo))
      aoMudar([...valor, ...novas])
      aoErrar('')
    } catch (falha) {
      aoErrar(falha instanceof Error ? falha.message : 'Não foi possível importar a imagem.')
    }
  }
  return (
    <div className="campo">
      <span>Imagens</span>
      <ul className="campo__miniaturas">
        {valor.map((imagem, indice) => (
          <li key={`${indice}-${imagem.slice(-24)}`}>
            <img src={imagem} alt={`Imagem ${indice + 1}`} />
            <button type="button" aria-label={`Remover imagem ${indice + 1}`} onClick={() => aoMudar(valor.filter((_, posicao) => posicao !== indice))}>×</button>
          </li>
        ))}
      </ul>
      <div className="campo__linha">
        <input type="url" aria-label="Adicionar imagem por endereço" value={endereco} placeholder="https://..." onChange={(evento) => setEndereco(evento.target.value)} />
        <button type="button" onClick={() => { if (endereco.trim()) { aoMudar([...valor, endereco.trim()]); setEndereco('') } }}>Adicionar</button>
        <label className="botao-arquivo">Importar
          <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" onChange={aoEscolher} />
        </label>
      </div>
    </div>
  )
}

const FORMATOS: ReadonlyArray<{ valor: FormatoDeLista; rotulo: string }> = [
  { valor: 'grade', rotulo: 'Grade de cards' },
  { valor: 'lista', rotulo: 'Lista horizontal' },
  { valor: 'destaque', rotulo: 'Destaque editorial' },
  { valor: 'carrossel', rotulo: 'Carrossel' },
]

function PropriedadesDoElemento({ edicao, componente, aoErrar }: {
  edicao: Edicao
  componente: ComponenteDoSite
  aoErrar: (mensagem: string) => void
}) {
  const todos = camposDoComponente(componente.tipo, edicao.site.tipo)
  const naPrevia = CAMPOS_NA_PREVIA[componente.tipo] ?? []
  const campos = todos.filter((definicao) => !naPrevia.includes(definicao.chave))
  const camposDeItens = campos.filter((definicao) => definicao.forma === 'itens')
  const camposDoPainel = campos.filter((definicao) => definicao.forma !== 'itens')
  // Qualquer conteúdo digitado tira o elemento da condição de "exemplo"; só o formato não conta.
  const mudar = (parcial: Partial<ComponenteDoSite>) => {
    const conteudoFoiEditado = Object.keys(parcial).some((chave) => !['formato', 'alt', 'decorativa'].includes(chave))
    edicao.atualizarComponente(componente.id, (atual) => {
      if (!atual.exemplo || !conteudoFoiEditado) return { ...atual, ...parcial }
      return atualizarConteudoDoComponente(atual, parcial)
    })
  }
  const mudarEstilo = (parcial: Partial<EstiloDoSite>) =>
    edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, estilo: { ...atual.estilo, ...parcial } }))
  const temImagem = ['imagem', 'gif', 'galeria', 'carrossel', 'produto', 'projeto', 'cartao', 'container', 'depoimento', 'marca-animada'].includes(componente.tipo)
  const estiloAtual = componente.estilo

  function campo(definicao: CampoDoComponente) {
    const { chave, rotulo, forma, dica } = definicao
    if (forma === 'imagem') {
      return <CampoDeImagem key={chave} rotulo={rotulo} valor={componente.midia} aoMudar={(valor) => mudar({ midia: valor })} aoErrar={aoErrar} />
    }
    if (forma === 'imagens') {
      return <CampoDeImagens key={chave} valor={componente.itens} aoMudar={(itens) => mudar({ itens })} aoErrar={aoErrar} />
    }
    if (forma === 'itens') {
      return (
        <label key={chave} className="campo">{rotulo}
          <textarea rows={4} placeholder={dica} value={componente.itens.join('\n')} onChange={(evento) => mudar({ itens: evento.target.value.split('\n').slice(0, 100) })} />
        </label>
      )
    }
    if (forma === 'texto') {
      return (
        <label key={chave} className="campo">{rotulo}
          <textarea rows={3} maxLength={10000} value={componente.texto} onChange={(evento) => mudar({ texto: evento.target.value })} />
        </label>
      )
    }
    if (forma === 'nota') {
      return (
        <label key={chave} className="campo">{rotulo}
          <select value={componente.nota ?? 0} onChange={(evento) => mudar({ nota: Number(evento.target.value) || undefined })}>
            <option value={0}>Sem nota</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
          </select>
        </label>
      )
    }
    const valor = chave === 'link' ? componente.link : chave === 'midia' ? componente.midia : chave === 'preco' ? componente.preco : chave === 'subtitulo' ? (componente.subtitulo ?? '') : componente.titulo
    return (
      <label key={chave} className="campo">{rotulo}
        <input
          type={forma === 'url' ? 'url' : 'text'}
          placeholder={dica}
          maxLength={chave === 'titulo' ? 160 : chave === 'preco' ? 80 : chave === 'subtitulo' ? 300 : undefined}
          value={valor}
          onChange={(evento) => mudar({ [chave]: evento.target.value })}
        />
      </label>
    )
  }

  return (
    <div className="propriedades">
      <div className="propriedades__topo">
        <button type="button" className="voltar" onClick={() => edicao.selecionar(edicao.secao?.id ?? '', '')}>← Seção</button>
        <strong>{ROTULO_COMPONENTE[componente.tipo]}</strong>
      </div>
      {todos.length > camposDoPainel.length && <p className="dica">Clique no texto na prévia para escrever.</p>}
      {camposDoPainel.map(campo)}
      <PainelDeRecursos key={componente.id} edicao={edicao} componente={componente} aoErrar={aoErrar} />
      {camposDeItens.length > 0 && (
        <details className="detalhes">
          <summary>{componente.tipo === 'tabela' ? 'Linhas da tabela' : 'Adicionar ou remover itens'}</summary>
          {camposDeItens.map(campo)}
        </details>
      )}
      {temImagem && (
        <details className="detalhes">
          <summary>Acessibilidade da imagem</summary>
          <label className="marcar"><input type="checkbox" checked={Boolean(componente.decorativa)} onChange={(evento) => mudar({ decorativa: evento.target.checked })} /> Imagem decorativa (leitores de tela a ignoram)</label>
          <label className="campo">Texto alternativo
            <input value={componente.alt ?? ''} maxLength={300} disabled={Boolean(componente.decorativa)} placeholder="Descreva a imagem em poucas palavras" onChange={(evento) => mudar({ alt: evento.target.value })} />
          </label>
        </details>
      )}
      {todos.length > 0 && componente.exemplo && <p className="dica dica--exemplo">Este elemento ainda é um exemplo e não aparece no site publicado. Escreva ou importe algo para ele entrar.</p>}
      <details className="detalhes">
        <summary>Tamanho e espaço</summary>
        <div className="numericos">
          <label className="campo">Largura (%)
            <input type="number" min={10} max={100} value={estiloAtual?.larguraPercentual ?? ''} placeholder="auto" onChange={(evento) => mudarEstilo({ larguraPercentual: evento.target.value ? Math.max(10, Math.min(100, Number(evento.target.value))) : undefined })} />
          </label>
          <label className="campo">Altura (px)
            <input type="number" min={0} max={900} value={estiloAtual?.altura ?? ''} placeholder="auto" onChange={(evento) => mudarEstilo({ altura: evento.target.value ? Math.max(0, Math.min(900, Number(evento.target.value))) : undefined })} />
          </label>
          <label className="campo">Margem interna (px)
            <input type="number" min={0} max={120} value={estiloAtual?.espacamento ?? ''} placeholder="padrão" onChange={(evento) => mudarEstilo({ espacamento: evento.target.value ? Math.max(0, Math.min(120, Number(evento.target.value))) : undefined })} />
          </label>
          {estiloAtual?.posicaoLivre && (
            <>
              <label className="campo">Deslocar na horizontal (px)
                <input type="number" min={-800} max={800} value={estiloAtual.deslocamentoX ?? 0} onChange={(evento) => mudarEstilo({ deslocamentoX: Math.max(-800, Math.min(800, Number(evento.target.value) || 0)) })} />
              </label>
              <label className="campo">Deslocar na vertical (px)
                <input type="number" min={-800} max={800} value={estiloAtual.deslocamentoY ?? 0} onChange={(evento) => mudarEstilo({ deslocamentoY: Math.max(-800, Math.min(800, Number(evento.target.value) || 0)) })} />
              </label>
            </>
          )}
        </div>
      </details>
      {TIPOS_COM_FORMATO.has(componente.tipo) && (
        <fieldset className="formatos">
          <legend>Formato de apresentação</legend>
          {FORMATOS.map((formato) => (
            <button
              key={formato.valor}
              type="button"
              className={`formato formato--${formato.valor}`}
              aria-pressed={(componente.formato ?? 'grade') === formato.valor}
              onClick={() => mudar({ formato: formato.valor })}
            >
              <i aria-hidden="true"><b /><b /><b /></i>
              {formato.rotulo}
            </button>
          ))}
        </fieldset>
      )}
      {todos.length === 0 && <p className="dica">Este elemento não tem conteúdo. Ajuste o visual na aba Aparência.</p>}
    </div>
  )
}

// ---------- Biblioteca: elementos agrupados por categoria ----------

function Biblioteca({ aoEscolher, aoEscolherSecao, aoAdicionarWhatsapp }: {
  aoEscolher: (tipo: TipoDeComponente) => void
  aoEscolherSecao: (pronta: SecaoPronta) => void
  aoAdicionarWhatsapp: (config: ConfigDoWhatsapp) => void
}) {
  // O WhatsApp só é criado depois que o número for informado e validado.
  const [configurandoWhatsapp, definirConfigurandoWhatsapp] = useState(false)
  const [modo, definirModo] = useState<'elementos' | 'secoes'>('elementos')
  const [categoria, definirCategoria] = useState(CATEGORIAS_DE_COMPONENTES[0].rotulo)
  const [busca, definirBusca] = useState('')
  const termo = busca.trim().toLowerCase()
  const atual = CATEGORIAS_DE_COMPONENTES.find((item) => item.rotulo === categoria) ?? CATEGORIAS_DE_COMPONENTES[0]
  const todosOsTipos = CATEGORIAS_DE_COMPONENTES.flatMap((item) => item.tipos)
  const tipos = termo ? todosOsTipos.filter((tipo) => ROTULO_COMPONENTE[tipo].toLowerCase().includes(termo)) : atual.tipos
  if (configurandoWhatsapp) return <FormularioNovoWhatsapp aoAdicionar={aoAdicionarWhatsapp} aoCancelar={() => definirConfigurandoWhatsapp(false)} />
  const prontas = SECOES_PRONTAS.filter((item) => !termo || `${item.rotulo} ${item.descricao}`.toLowerCase().includes(termo))
  return (
    <div className="biblioteca" role="group" aria-label="Biblioteca de elementos">
      <div className="alternar" role="group" aria-label="O que adicionar">
        <button type="button" aria-pressed={modo === 'elementos'} onClick={() => definirModo('elementos')}>Elementos</button>
        <button type="button" aria-pressed={modo === 'secoes'} onClick={() => definirModo('secoes')}>Seções prontas</button>
      </div>
      <input type="search" aria-label="Buscar na biblioteca" placeholder="Buscar (ex.: depoimento, preço, mapa)" value={busca} onChange={(evento) => definirBusca(evento.target.value)} />
      {modo === 'elementos' ? (
        <>
          {!termo && (
            <div className="biblioteca__categorias">
              {CATEGORIAS_DE_COMPONENTES.map((item) => (
                <button key={item.rotulo} type="button" aria-pressed={item.rotulo === atual.rotulo} onClick={() => definirCategoria(item.rotulo)}>{item.rotulo}</button>
              ))}
            </div>
          )}
          <div className="biblioteca__elementos">
            {tipos.map((tipo) => (
              <button key={tipo} type="button" onClick={() => (tipo === 'whatsapp' ? definirConfigurandoWhatsapp(true) : aoEscolher(tipo))}>
                <span aria-hidden="true">{SIMBOLO_COMPONENTE[tipo]}</span>{ROTULO_COMPONENTE[tipo]}
              </button>
            ))}
            {tipos.length === 0 && <p className="dica">Nenhum elemento com esse nome.</p>}
          </div>
        </>
      ) : (
        <ul className="biblioteca__secoes">
          {prontas.map((item) => (
            <li key={item.chave}>
              <button type="button" onClick={() => aoEscolherSecao(item)}>
                <strong>{item.rotulo}</strong>
                <small>{item.descricao}</small>
              </button>
            </li>
          ))}
          {prontas.length === 0 && <li className="dica">Nenhuma seção com esse nome.</li>}
        </ul>
      )}
    </div>
  )
}

// ---------- Painel principal ----------

export default function PainelDeConteudo({ edicao, aoErrar }: { edicao: Edicao; aoErrar: (mensagem: string) => void }) {
  const { site, pagina, secao, componente } = edicao
  const segmentos = MODELOS_DE_SITE[site.tipo].segmentos
  const segmentoConhecido = segmentos.some((item) => item.valor === site.segmento)
  const [personalizado, definirPersonalizado] = useState(Boolean(site.segmento) && !segmentoConhecido)
  const [bibliotecaAberta, definirBibliotecaAberta] = useState(false)
  const arrastando = useRef<{ lista: 'secoes' | 'componentes' | 'paginas'; indice: number } | null>(null)
  const secoes = pagina?.secoes ?? []

  function aplicarModeloG3() {
    const modelo = criarSiteG3Institucional()
    edicao.atualizarSite((atual) => ({ ...modelo, paginas: [{ ...modelo.paginas[0], id: atual.paginas[0]?.id ?? modelo.paginas[0].id }] }))
    definirPersonalizado(false)
    edicao.selecionar('', '')
  }

  function aplicarModeloAcaiDaThais() {
    const modelo = criarSiteAcaiDaThais()
    edicao.atualizarSite((atual) => ({ ...modelo, paginas: [{ ...modelo.paginas[0], id: atual.paginas[0]?.id ?? modelo.paginas[0].id }] }))
    definirPersonalizado(false)
    edicao.selecionar('', '')
  }

  function aplicarModelo(tipo: TipoDeSite, estilo = '') {
    const modelo = criarSite(tipo, '', site.nome, estilo)
    edicao.atualizarSite((atual) => ({
      ...atual,
      tipo,
      segmento: modelo.segmento,
      aparencia: modelo.aparencia,
      paginas: [{ ...modelo.paginas[0], id: atual.paginas[0]?.id ?? modelo.paginas[0].id }],
    }))
    definirPersonalizado(false)
    edicao.selecionar('', '')
  }

  // ----- tipo e segmento: a troca só aplica sugestões visuais e nunca apaga conteúdo sem confirmar -----
  function escolherTipo(evento: ChangeEvent<HTMLSelectElement>) {
    const tipo = evento.target.value as TipoDeSite
    if (!TIPOS_DE_SITE.includes(tipo) || tipo === site.tipo) return
    const temConteudo = site.paginas.some((item) => item.secoes.some((itemSecao) => itemSecao.componentes.length > 0))
    if (temConteudo && !window.confirm('Seu conteúdo será mantido. Aplicar apenas as sugestões de aparência deste tipo?')) {
      evento.target.value = site.tipo
      return
    }
    const modelo = criarSite(tipo, '', site.nome)
    edicao.atualizarSite((atual) => ({
      ...atual,
      tipo,
      segmento: modelo.segmento,
      aparencia: aparenciaInicial(tipo, modelo.segmento),
      paginas: temConteudo ? atual.paginas : modelo.paginas.map((item) => ({ ...item, id: atual.paginas[0]?.id ?? item.id })),
    }))
    definirPersonalizado(false)
    if (!temConteudo) edicao.selecionar(modelo.paginas[0]?.secoes[0]?.id ?? '', '')
  }

  function escolherSegmento(evento: ChangeEvent<HTMLSelectElement>) {
    const valor = evento.target.value
    if (valor === PERSONALIZADO) {
      definirPersonalizado(true)
      edicao.atualizarSite((atual) => ({ ...atual, segmento: '' }))
      return
    }
    definirPersonalizado(false)
    if (site.segmento && site.segmento !== valor && secoes.length > 0
      && !window.confirm('Manter seções e conteúdos, atualizando apenas as sugestões de aparência do segmento?')) {
      evento.target.value = site.segmento
      return
    }
    const sugerida = aparenciaInicial(site.tipo, valor)
    // Textos de exemplo que a pessoa ainda não editou podem acompanhar o novo segmento; o que ela escreveu fica.
    const trocarExemplos = contarExemplos(site) > 0
      && window.confirm('Atualizar os textos de exemplo para este segmento? Só os que você ainda não editou são trocados.')
    edicao.atualizarSite((base) => {
      const atual = trocarExemplos ? atualizarExemplosDoSegmento(base, valor) : base
      return {
      ...atual,
      segmento: valor,
      aparencia: {
        ...atual.aparencia,
        corDeFundo: sugerida.corDeFundo,
        corDoTexto: sugerida.corDoTexto,
        corDosTitulos: sugerida.corDosTitulos,
        corDeDestaque: sugerida.corDeDestaque,
        corDoBotao: sugerida.corDoBotao,
        corDoLink: sugerida.corDoLink,
        corDaBorda: sugerida.corDaBorda,
        corDoCard: sugerida.corDoCard,
        inicioDoDegrade: sugerida.inicioDoDegrade,
        fimDoDegrade: sugerida.fimDoDegrade,
        composicao: sugerida.composicao,
        fonteDosTitulos: sugerida.fonteDosTitulos,
      },
      }
    })
  }

  // ----- páginas -----
  function adicionarPagina() {
    const numero = site.paginas.length + 1
    // Nome sugerido que ainda não existe no menu: melhor que "Página 2" para quem só quer seguir em frente.
    const usados = new Set(site.paginas.map((item) => item.titulo.trim().toLowerCase()))
    const sugestao = ['Sobre', 'Serviços', 'Contato', 'Galeria', 'Preços', 'Novidades', 'Equipe'].find((nome) => !usados.has(nome.toLowerCase()))
    const nova: PaginaDoSite = { id: idNovo('pagina'), titulo: sugestao ?? `Página ${numero}`, slug: `pagina-${numero}-${Math.random().toString(36).slice(2, 5)}`, secoes: [] }
    edicao.atualizarSite((atual) => ({ ...atual, paginas: [...atual.paginas, nova] }))
    edicao.definirPaginaId(nova.id)
    edicao.selecionar('', '')
  }

  function duplicarPagina() {
    if (!pagina) return
    const copia: PaginaDoSite = {
      ...structuredClone(pagina),
      id: idNovo('pagina'),
      titulo: `${pagina.titulo} (cópia)`,
      slug: `${pagina.slug.replace(/^\//, 'inicio')}-copia-${Math.random().toString(36).slice(2, 5)}`,
      inicial: false,
      secoes: pagina.secoes.map(copiaComIdsNovos).map((item, indice) => ({ ...item, titulo: pagina.secoes[indice].titulo })),
    }
    edicao.atualizarSite((atual) => ({ ...atual, paginas: [...atual.paginas, copia] }))
    edicao.definirPaginaId(copia.id)
  }

  function excluirPagina() {
    if (!pagina || site.paginas.length < 2) return
    if (!window.confirm(`Excluir a página "${pagina.titulo}" e tudo o que ela contém?`)) return
    const restantes = site.paginas.filter((item) => item.id !== pagina.id)
    edicao.atualizarSite((atual) => ({ ...atual, paginas: restantes }))
    edicao.definirPaginaId(restantes[0].id)
    edicao.selecionar('', '')
  }

  function mudarPagina(parcial: Partial<PaginaDoSite>) {
    if (!pagina) return
    edicao.atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((item) => {
        if (item.id === pagina.id) return { ...item, ...parcial }
        return parcial.inicial ? { ...item, inicial: false } : item
      }),
    }))
  }

  // ----- seções e elementos -----
  function adicionarSecao() {
    const nova: SecaoDoSite = { id: idNovo('secao'), titulo: 'Nova seção', visivel: true, componentes: [] }
    edicao.atualizarPagina((atual) => ({ ...atual, secoes: [...atual.secoes, nova] }))
    edicao.selecionar(nova.id, '')
  }

  function excluirSecao(alvo: SecaoDoSite) {
    if (!window.confirm(`Excluir a seção "${alvo.titulo}" e os elementos que ela contém?`)) return
    edicao.atualizarPagina((atual) => ({ ...atual, secoes: atual.secoes.filter((item) => item.id !== alvo.id) }))
    if (secao?.id === alvo.id) edicao.selecionar('', '')
  }

  function adicionarElemento(tipo: TipoDeComponente, extra: Partial<ComponenteDoSite> = {}) {
    const novo = { ...criarComponente(tipo), ...extra }
    if (secao) {
      edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, componentes: [...atual.componentes, novo] }))
      edicao.selecionar(secao.id, novo.id)
    } else {
      const nova: SecaoDoSite = { id: idNovo('secao'), titulo: 'Nova seção', visivel: true, componentes: [novo] }
      edicao.atualizarPagina((atual) => ({ ...atual, secoes: [...atual.secoes, nova] }))
      edicao.selecionar(nova.id, novo.id)
    }
    definirBibliotecaAberta(false)
  }

  function adicionarSecaoPronta(pronta: SecaoPronta) {
    const nova: SecaoDoSite = {
      id: idNovo('secao'),
      titulo: pronta.titulo,
      visivel: true,
      componentes: pronta.componentes.map((item) => ({
        ...criarComponente(item.tipo),
        titulo: item.titulo,
        texto: item.texto ?? '',
        subtitulo: item.subtitulo,
        nota: item.nota,
        itens: item.itens ?? [],
      })),
    }
    edicao.atualizarPagina((atual) => ({ ...atual, secoes: [...atual.secoes, nova] }))
    edicao.selecionar(nova.id, '')
    definirBibliotecaAberta(false)
  }

  function excluirElemento(alvo: ComponenteDoSite) {
    if (!secao) return
    edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, componentes: atual.componentes.filter((item) => item.id !== alvo.id) }))
    if (componente?.id === alvo.id) edicao.selecionar(secao.id, '')
  }

  function duplicarElemento(alvo: ComponenteDoSite) {
    if (!secao) return
    const copia: ComponenteDoSite = { ...structuredClone(alvo), id: idNovo('componente'), titulo: alvo.titulo ? `${alvo.titulo} (cópia)` : '' }
    edicao.atualizarSecao(secao.id, (atual) => {
      const posicao = atual.componentes.findIndex((item) => item.id === alvo.id)
      const componentes = [...atual.componentes]
      componentes.splice(posicao + 1, 0, copia)
      return { ...atual, componentes }
    })
    edicao.selecionar(secao.id, copia.id)
  }

  const arrastavel = (lista: 'secoes' | 'componentes', indice: number, aoSoltar: (de: number, para: number) => void) => ({
    draggable: true,
    onDragStart: () => { arrastando.current = { lista, indice } },
    onDragOver: (evento: React.DragEvent) => { if (arrastando.current?.lista === lista) evento.preventDefault() },
    onDrop: (evento: React.DragEvent) => {
      evento.preventDefault()
      const origem = arrastando.current
      arrastando.current = null
      if (origem?.lista === lista) aoSoltar(origem.indice, indice)
    },
  })

  const indiceDaPagina = site.paginas.findIndex((item) => item.id === pagina?.id)
  const reordenarPaginas = (de: number, para: number) =>
    edicao.atualizarSite((atual) => ({ ...atual, paginas: mover(atual.paginas, de, para) }))
  const reordenarSecoes = (de: number, para: number) =>
    edicao.atualizarPagina((atual) => ({ ...atual, secoes: mover(atual.secoes, de, para) }))
  const reordenarElementos = (de: number, para: number) => {
    if (secao) edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, componentes: mover(atual.componentes, de, para) }))
  }

  // O bloco "Site" (logotipo, WhatsApp, tipo e segmento) fica sempre à mão, com ou sem elemento selecionado.
  const mudarRodape = (parcial: { lema?: string; complemento?: string; aviso?: string }) =>
    edicao.atualizarSite((atual) => ({ ...atual, rodape: { esquerda: atual.rodape?.esquerda ?? '', direita: atual.rodape?.direita ?? '', ...atual.rodape, ...parcial } }))
  // Grava o campo (mesmo vazio): é assim que a pessoa desliga o acabamento que um site antigo trazia pelo identificador.
  const mudarAcabamento = (alvo: SecaoDoSite, parcial: Partial<EstiloDoSite>) =>
    edicao.atualizarSecao(alvo.id, (atual) => ({ ...atual, estilo: { ...atual.estilo, ...parcial } }))
  const blocoDoSite = (aberto: boolean) => (
    <details className="detalhes detalhes--site" open={aberto}>
      <summary>Site · logotipo, WhatsApp e tipo</summary>
      <section className="bloco" aria-label="Identificação do site">
          <p className="dica">Clique nos textos da prévia para escrever, inclusive o nome do site.</p>
          <CampoDeImagem rotulo="Logotipo ou foto" valor={site.logo ?? ''} aoMudar={(valor) => edicao.atualizarSite((atual) => ({ ...atual, logo: valor }))} aoErrar={aoErrar} />
          <CampoDeImagem rotulo="Ícone da aba do navegador (opcional)" valor={site.icone ?? ''} aoMudar={(valor) => edicao.atualizarSite((atual) => ({ ...atual, icone: valor }))} aoErrar={aoErrar} />
          <label className="campo">Legenda ao lado do nome (opcional)
            <input maxLength={80} placeholder="Ex.: Engenharia de software" value={site.legenda ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, legenda: evento.target.value || undefined }))} />
          </label>
          <div className="duas-colunas">
            <label className="campo">Botão do cabeçalho (texto)
              <input maxLength={60} placeholder="Ex.: Fale conosco" value={site.chamada?.texto ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, chamada: evento.target.value ? { texto: evento.target.value, link: atual.chamada?.link ?? '' } : undefined }))} />
            </label>
            <label className="campo">Link do botão
              <input type="url" disabled={!site.chamada} maxLength={2048} placeholder={site.chamada ? 'https://...' : 'Escreva o texto primeiro'} value={site.chamada?.link ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => atual.chamada ? { ...atual, chamada: { ...atual.chamada, link: evento.target.value } } : atual)} />
            </label>
          </div>
          <p className="dica">O botão só aparece no site com texto e um link válido (https, mailto, tel ou #seção).</p>
          <div className="duas-colunas">
            <label className="campo">Rodapé, à esquerda
              <input maxLength={80} value={site.rodape?.esquerda ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, rodape: { ...atual.rodape, esquerda: evento.target.value, direita: atual.rodape?.direita ?? '' } }))} />
            </label>
            <label className="campo">Rodapé, à direita
              <input maxLength={80} value={site.rodape?.direita ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, rodape: { ...atual.rodape, esquerda: atual.rodape?.esquerda ?? '', direita: evento.target.value } }))} />
            </label>
          </div>
          {estruturaDoSite(site.aparencia, site.paginas.flatMap((pagina) => pagina.secoes)) === 'loja-de-cardapio' && (
            <>
              <label className="campo">Rodapé da loja: frase abaixo da marca
                <input maxLength={120} placeholder="Em branco: repete o texto da abertura" value={site.rodape?.lema ?? ''} onChange={(evento) => mudarRodape({ lema: evento.target.value || undefined })} />
              </label>
              <div className="duas-colunas">
                <label className="campo">Depois do © e do nome
                  <input maxLength={40} placeholder="Ex.:  · Demonstração" value={complementoEAvisoDoRodape(site).complemento} onChange={(evento) => mudarRodape({ complemento: evento.target.value })} />
                </label>
                <label className="campo">Aviso final
                  <input maxLength={80} placeholder="Ex.: Valores ilustrativos." value={complementoEAvisoDoRodape(site).aviso} onChange={(evento) => mudarRodape({ aviso: evento.target.value })} />
                </label>
              </div>
            </>
          )}
          <label className="campo campo--icone">WhatsApp (com DDD)
            <span className="campo__entrada"><span aria-hidden="true" className="campo__icone">✆</span>
              <input type="tel" inputMode="tel" placeholder="(51) 99999-0000" maxLength={30} value={site.whatsapp ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, whatsapp: evento.target.value }))} />
            </span>
          </label>
          <p className="dica">Vira um botão “Falar no WhatsApp” fixo no seu site.</p>
          <div className="duas-colunas">
            <label className="campo">Tipo
              <select value={site.tipo} onChange={escolherTipo}>
                {TIPOS_DE_SITE.map((tipo) => <option key={tipo} value={tipo}>{MODELOS_DE_SITE[tipo].rotulo}</option>)}
              </select>
            </label>
            <label className="campo">Segmento
              <select value={personalizado ? PERSONALIZADO : site.segmento} onChange={escolherSegmento} disabled={site.tipo === 'branco'}>
                {site.tipo === 'branco' && <option value="">Sem segmento</option>}
                {segmentos.map((item) => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}
                {site.tipo !== 'branco' && <option value={PERSONALIZADO}>Outro (personalizado)…</option>}
              </select>
            </label>
          </div>
          {site.tipo !== 'branco' && (
            <label className="campo">Estilo visual
              <select
                value=""
                onChange={(evento) => {
                  const escolhido = estilosDoTipo(site.tipo).find((item) => item.chave === evento.target.value)
                  evento.target.value = ''
                  if (!escolhido) return
                  if (!window.confirm('Trocar o estilo muda cores, fontes e variações do visual. Seu conteúdo é mantido. Continuar?')) return
                  const base = aparenciaInicial(site.tipo, site.segmento)
                  edicao.atualizarSite((atual) => ({ ...atual, aparencia: aplicarEstiloInicial({ ...atual.aparencia, ...base, movimento: atual.aparencia.movimento }, escolhido, true) }))
                }}
              >
                <option value="">Escolher outro estilo…</option>
                {estilosDoTipo(site.tipo).map((item) => <option key={item.chave} value={item.chave}>{item.rotulo} — {item.descricao}</option>)}
              </select>
            </label>
          )}
          {personalizado && (
            <label className="campo">Nome do seu segmento
              <input value={site.segmento} maxLength={100} placeholder="Ex.: Floricultura" onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, segmento: evento.target.value }))} />
            </label>
          )}
        </section>
    </details>
  )

  // Elementos que ainda são texto de modelo: não aparecem no site publicado até serem editados.
  const exemplos = listarExemplos(site)
  const avisoDeExemplos = exemplos.length > 0 && (
    <details className="detalhes aviso-exemplos">
      <summary>{exemplos.length} {exemplos.length === 1 ? 'elemento ainda é exemplo' : 'elementos ainda são exemplo'} — não aparecem ao publicar</summary>
      <ul>
        {exemplos.slice(0, 30).map((item, indice) => <li key={`${item.secao}-${item.elemento}-${indice}`}><strong>{item.secao}</strong> · {item.elemento}</li>)}
      </ul>
      {exemplos.length > 30 && <p className="dica">E mais {exemplos.length - 30}.</p>}
      <p className="dica">Escreva ou importe algo em cada um para ele entrar no site publicado.</p>
    </details>
  )

  // ----- elemento selecionado: só as propriedades dele -----
  if (secao && componente) {
    return (
      <>
        {blocoDoSite(false)}
        <PropriedadesDoElemento edicao={edicao} componente={componente} aoErrar={aoErrar} />
      </>
    )
  }

  return (
    <div className="conteudo">
      <div className="intro">
        <small>CONTEÚDO DO SITE</small>
        <h2>Estruture e edite seu site</h2>
        <p>Escolha uma seção para editar, organize a ordem e adicione conteúdo próprio.</p>
      </div>
      {site.tipo === 'branco' && site.paginas.every((item) => item.secoes.length === 0) && (
        <section className="bloco modelos" aria-label="Modelos completos">
          <h2>Modelos completos</h2>
          <p className="dica">Sites demonstrativos prontos, feitos com os mesmos recursos disponíveis no editor.</p>
          <ul>
            <li>
              <button type="button" onClick={aplicarModeloG3}>
                <span className="modelo__miniatura modelo__miniatura--institucional" aria-hidden="true" style={{ ['--m1' as string]: '#005862', ['--m2' as string]: '#7fb9b6', ['--m3' as string]: '#050a0b' }}><i /><i /><i /><i /></span>
                G3 Institucional
              </button>
              <span className="modelo__estilos">Marca animada e fragmentos metálicos</span>
            </li>
            <li>
              <button type="button" onClick={aplicarModeloAcaiDaThais}>
                <span className="modelo__miniatura modelo__miniatura--cardapio" aria-hidden="true" style={{ ['--m1' as string]: '#512476', ['--m2' as string]: '#f0cdb2', ['--m3' as string]: '#2b071d' }}><i /><i /><i /><i /></span>
                Açaí da Thaís
              </button>
              <span className="modelo__estilos">Cardápio, pedido e movimento contínuo</span>
            </li>
          </ul>
        </section>
      )}
      {site.tipo === 'branco' && site.paginas.every((item) => item.secoes.length === 0) && (
        <section className="bloco modelos" aria-label="Modelos prontos">
          <h2>Comece por um modelo pronto</h2>
          <p className="dica">Escolha um tipo: o site já nasce com seções, textos e cores de exemplo. Depois é só trocar pelos seus dados.</p>
          <ul>
            {TIPOS_DE_SITE.filter((tipo) => tipo !== 'branco').map((tipo) => {
              const paleta = paletaDoSegmento(tipo, MODELOS_DE_SITE[tipo].segmentos[0]?.valor ?? '')
              return (
                <li key={tipo}>
                  <button type="button" onClick={() => aplicarModelo(tipo)}>
                    <span
                      className={`modelo__miniatura modelo__miniatura--${tipo}`}
                      aria-hidden="true"
                      style={{
                        ['--m1' as string]: paleta?.[0] ?? MODELOS_DE_SITE[tipo].corDeDestaque,
                        ['--m2' as string]: paleta?.[2] ?? MODELOS_DE_SITE[tipo].corDoTexto,
                        ['--m3' as string]: paleta?.[3] ?? MODELOS_DE_SITE[tipo].corDeFundo,
                      }}
                    ><i /><i /><i /><i /></span>
                    {MODELOS_DE_SITE[tipo].rotulo}
                  </button>
                  <span className="modelo__estilos" role="group" aria-label={`Estilos de ${MODELOS_DE_SITE[tipo].rotulo}`}>
                    {estilosDoTipo(tipo).map((estilo) => (
                      <button key={estilo.chave} type="button" title={estilo.descricao} aria-label={`Aplicar estilo ${estilo.rotulo}`} onClick={() => aplicarModelo(tipo, estilo.chave)}>{estilo.rotulo}</button>
                    ))}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {avisoDeExemplos}
      {blocoDoSite(true)}

      <section className="bloco" aria-label="Páginas">
        <div className="bloco__titulo">
          <h2>Páginas</h2>
          <div className="acoes-compactas">
            <BotaoIcone rotulo="Adicionar página" simbolo="+" aoClicar={adicionarPagina} />
            <BotaoIcone rotulo="Duplicar página" simbolo="⧉" aoClicar={duplicarPagina} />
            <BotaoIcone rotulo="Excluir página" simbolo="×" aoClicar={excluirPagina} desabilitado={site.paginas.length < 2} />
          </div>
        </div>
        <select aria-label="Página em edição" value={pagina?.id ?? ''} onChange={(evento) => { edicao.definirPaginaId(evento.target.value); edicao.selecionar('', '') }}>
          {site.paginas.map((item) => <option key={item.id} value={item.id}>{item.titulo || 'Sem nome'}{item.inicial ? ' · inicial' : ''}{item.visivel === false ? ' · oculta' : ''}</option>)}
        </select>
        {pagina && (
          <details className="detalhes">
            <summary>Configurar página</summary>
            <label className="campo">Nome da página
              <input value={pagina.titulo} maxLength={120} onChange={(evento) => mudarPagina({ titulo: evento.target.value })} />
            </label>
            {pagina.slug !== '/' && (
              <>
                <label className="campo">Endereço da página
                  <input value={pagina.slug} maxLength={60} onChange={(evento) => mudarPagina({ slug: evento.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
                </label>
                {(!pagina.slug || site.paginas.some((outra) => outra.id !== pagina.id && outra.slug === pagina.slug)) && (
                  <p className="dica dica--exemplo">{pagina.slug ? 'Já existe outra página com este endereço.' : 'Escreva um endereço para esta página.'} Use só letras minúsculas, números e hífen.</p>
                )}
              </>
            )}
            <div className="acoes-compactas">
              <BotaoIcone rotulo={`Mover a página ${pagina.titulo || 'sem nome'} para cima`} simbolo="↑" aoClicar={() => reordenarPaginas(indiceDaPagina, indiceDaPagina - 1)} desabilitado={indiceDaPagina <= 0} />
              <BotaoIcone rotulo={`Mover a página ${pagina.titulo || 'sem nome'} para baixo`} simbolo="↓" aoClicar={() => reordenarPaginas(indiceDaPagina, indiceDaPagina + 1)} desabilitado={indiceDaPagina < 0 || indiceDaPagina === site.paginas.length - 1} />
            </div>
            <label className="marcar"><input type="checkbox" checked={pagina.visivel !== false} onChange={(evento) => mudarPagina({ visivel: evento.target.checked })} /> Visível no site</label>
            <label className="marcar"><input type="checkbox" checked={pagina.noMenu !== false} onChange={(evento) => mudarPagina({ noMenu: evento.target.checked })} /> Aparece no menu</label>
            <label className="marcar"><input type="checkbox" checked={Boolean(pagina.inicial) || (site.paginas.every((item) => !item.inicial) && site.paginas[0]?.id === pagina.id)} onChange={(evento) => mudarPagina({ inicial: evento.target.checked })} /> Página inicial</label>
          </details>
        )}
      </section>

      <section className="bloco" aria-label="Estrutura da página">
        <div className="bloco__titulo">
          <h2>Seções</h2>
          <div className="acoes-compactas">
            <button type="button" onClick={adicionarSecao}>+ Seção</button>
            <button type="button" aria-expanded={bibliotecaAberta} onClick={() => definirBibliotecaAberta(!bibliotecaAberta)}>+ Elemento</button>
          </div>
        </div>
        {bibliotecaAberta && <Biblioteca aoEscolher={(tipo) => adicionarElemento(tipo)} aoEscolherSecao={adicionarSecaoPronta} aoAdicionarWhatsapp={(whatsapp) => adicionarElemento('whatsapp', { whatsapp, exemplo: false, titulo: 'WhatsApp' })} />}
        {secoes.length === 0 && <p className="dica">Nenhuma seção ainda. Adicione uma seção ou um elemento para começar.</p>}
        <ol className="estrutura" aria-label="Seções da página">
          {secoes.map((item, indice) => (
            <li key={item.id} className={item.id === secao?.id ? 'is-selecionada' : ''} {...arrastavel('secoes', indice, reordenarSecoes)}>
              <div className="linha">
                <span className="alca" aria-hidden="true">⠿</span>
                <button type="button" className="nome" onClick={() => edicao.selecionar(item.id, '')}>
                  <span>{item.titulo || 'Sem nome'}</span>
                  <small>{item.visivel ? `${item.componentes.length} elementos` : 'oculta'}{secoes.filter((outra) => outra.titulo.trim().toLowerCase() === item.titulo.trim().toLowerCase()).length > 1 ? ' · nome repetido no menu' : ''}</small>
                </button>
                <span className="acoes-linha">
                  <BotaoIcone rotulo={`Mover ${item.titulo} para cima`} simbolo="↑" aoClicar={() => reordenarSecoes(indice, indice - 1)} desabilitado={indice === 0} />
                  <BotaoIcone rotulo={`Mover ${item.titulo} para baixo`} simbolo="↓" aoClicar={() => reordenarSecoes(indice, indice + 1)} desabilitado={indice === secoes.length - 1} />
                  <BotaoIcone rotulo={`${item.visivel ? 'Ocultar' : 'Mostrar'} ${item.titulo}`} simbolo={item.visivel ? '◉' : '○'} aoClicar={() => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, visivel: !atual.visivel }))} />
                  <BotaoIcone rotulo={`Duplicar ${item.titulo}`} simbolo="⧉" aoClicar={() => {
                    const copia = copiaComIdsNovos(item)
                    edicao.atualizarPagina((atual) => ({ ...atual, secoes: [...atual.secoes.slice(0, indice + 1), copia, ...atual.secoes.slice(indice + 1)] }))
                    edicao.selecionar(copia.id, '')
                  }} />
                  <BotaoIcone rotulo={`Excluir ${item.titulo}`} simbolo="×" aoClicar={() => excluirSecao(item)} />
                </span>
              </div>
              {item.id === secao?.id && (
                <div className="secao-aberta">
                  <label className="campo">Nome da seção
                    <input value={item.titulo} maxLength={120} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, titulo: evento.target.value }))} />
                  </label>
                  <details className="detalhes">
                    <summary>Detalhes da seção</summary>
                    <label className="campo">Linha acima dos elementos (sobretítulo)
                      <input value={item.sobretitulo ?? ''} maxLength={80} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, sobretitulo: evento.target.value || undefined }))} />
                    </label>
                    <div className="duas-colunas">
                      <label className="campo">Link de rolagem (texto)
                        <input value={item.chamadaDeRolagem?.texto ?? ''} maxLength={80} placeholder="Deslize para escolher" onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, chamadaDeRolagem: evento.target.value ? { texto: evento.target.value, link: atual.chamadaDeRolagem?.link ?? '' } : undefined }))} />
                      </label>
                      <label className="campo">Destino
                        <select disabled={!item.chamadaDeRolagem} value={item.chamadaDeRolagem?.link ?? ''} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => atual.chamadaDeRolagem ? ({ ...atual, chamadaDeRolagem: { ...atual.chamadaDeRolagem, link: evento.target.value } }) : atual)}>
                          <option value="">{item.chamadaDeRolagem ? 'Escolha a seção' : 'Escreva o texto primeiro'}</option>
                          {secoes.filter((outra) => outra.id !== item.id).map((outra) => <option key={outra.id} value={`#${outra.id}`}>{outra.titulo || 'Sem nome'}</option>)}
                        </select>
                      </label>
                    </div>
                    <p className="dica">O link só aparece no site depois que você escolhe o destino.</p>
                    <label className="campo">Nome curto no menu (opcional)
                      <input value={item.rotuloDoMenu ?? ''} maxLength={40} placeholder={item.titulo || 'Usa o nome da seção'} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, rotuloDoMenu: evento.target.value || undefined }))} />
                    </label>
                    <label className="campo">Faixa no pé da seção (opcional)
                      <input value={estiloDaSecaoComAcabamento(item)?.barraInferior ?? ''} maxLength={80} placeholder="Ex.: G3 / Desenvolvimento de software" onChange={(evento) => mudarAcabamento(item, { barraInferior: evento.target.value })} />
                    </label>
                    <label className="campo">Rótulo numerado no lugar do título (opcional)
                      <input value={estiloDaSecaoComAcabamento(item)?.rotuloNumerado ?? ''} maxLength={40} placeholder="Ex.: 01 / A EMPRESA" onChange={(evento) => mudarAcabamento(item, { rotuloNumerado: evento.target.value })} />
                    </label>
                    {estiloDaSecaoComAcabamento(item)?.apresentacao === 'abertura-com-marca' && (
                      <label className="campo">Rótulo pequeno acima do título
                        <input value={estiloDaSecaoComAcabamento(item)?.rotuloSuperior ?? ''} maxLength={60} placeholder="Ex.: G3 / Engenharia de software" onChange={(evento) => mudarAcabamento(item, { rotuloSuperior: evento.target.value })} />
                      </label>
                    )}
                    {estiloDaSecaoComAcabamento(item)?.apresentacao === 'fechamento-em-faixa' && (
                      <div className="duas-colunas">
                        <label className="campo">Crédito à esquerda
                          <input value={estiloDaSecaoComAcabamento(item)?.faixaEsquerda ?? ''} maxLength={60} placeholder="Ex.: G3 © 2026" onChange={(evento) => mudarAcabamento(item, { faixaEsquerda: evento.target.value })} />
                        </label>
                        <label className="campo">Crédito à direita
                          <input value={estiloDaSecaoComAcabamento(item)?.faixaDireita ?? ''} maxLength={60} placeholder="Ex.: Estudo de identidade digital" onChange={(evento) => mudarAcabamento(item, { faixaDireita: evento.target.value })} />
                        </label>
                      </div>
                    )}
                    <label className="marcar"><input type="checkbox" checked={item.noRodape !== false} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, noRodape: evento.target.checked ? undefined : false }))} /> Mostrar no menu do rodapé (quando o rodapé tem atalhos)</label>
                  </details>
                  <ol className="elementos" aria-label="Elementos da seção">
                    {item.componentes.map((filho, posicao) => (
                      <li key={filho.id} {...arrastavel('componentes', posicao, reordenarElementos)}>
                        <span className="alca" aria-hidden="true">⠿</span>
                        <button type="button" className="nome" onClick={() => edicao.selecionar(item.id, filho.id)}>
                          <span aria-hidden="true" className="simbolo">{SIMBOLO_COMPONENTE[filho.tipo]}</span>{nomeDoComponente(filho)}
                        </button>
                        <span className="acoes-linha">
                          <BotaoIcone rotulo="Mover elemento para cima" simbolo="↑" aoClicar={() => reordenarElementos(posicao, posicao - 1)} desabilitado={posicao === 0} />
                          <BotaoIcone rotulo="Mover elemento para baixo" simbolo="↓" aoClicar={() => reordenarElementos(posicao, posicao + 1)} desabilitado={posicao === item.componentes.length - 1} />
                          <BotaoIcone rotulo={`Duplicar ${filho.titulo || ROTULO_COMPONENTE[filho.tipo]}`} simbolo="⧉" aoClicar={() => duplicarElemento(filho)} />
                          <BotaoIcone rotulo={`Excluir ${filho.titulo || ROTULO_COMPONENTE[filho.tipo]}`} simbolo="×" aoClicar={() => excluirElemento(filho)} />
                        </span>
                      </li>
                    ))}
                    {item.componentes.length === 0 && <li className="dica">Seção vazia. Use “+ Elemento”.</li>}
                  </ol>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
