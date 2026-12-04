import { useState } from 'react'
import { criarComponente,idNovo, type ComponenteDoSite,type TipoDeComponente } from '../../compartilhado/modelo-site'
import { CATEGORIAS_DE_COMPONENTES,ROTULO_COMPONENTE,SIMBOLO_COMPONENTE,SECOES_PRONTAS,montarSecaoPronta,type SecaoPronta } from './catalogo-de-componentes'
import { FormularioNovoWhatsapp } from './PainelDeRecursos'
import type { Edicao } from './EditorDeSite'
import TrilhoVisual from './TrilhoVisual'

function MiniElemento({tipo}:{tipo:TipoDeComponente}) {
  const midia=['imagem','gif','video','galeria','carrossel','marca-animada','fluxo'].includes(tipo)
  const grade=['cartao','container','colunas','grade','catalogo','produto','planos','equipe','depoimento','projeto'].includes(tipo)
  return <svg viewBox="0 0 52 35" aria-hidden="true" className="mini-elemento" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    {tipo==='titulo'?<><path d="M15 9h22M26 9v17M21 26h10" strokeWidth="2.3"/></>:tipo==='texto'||tipo==='lista'?<><path d="M8 9h35M8 15h29M8 21h35M8 27h20"/></>:tipo==='botao'||tipo==='link'||tipo==='cta-fixo'||tipo==='contato'?<><rect x="7" y="11" width="38" height="14" rx="3"/><path d="M14 18h14m5-3 3 3-3 3"/></>:midia?<><rect x="7" y="5" width="38" height="25" rx="2"/>{tipo==='video'||tipo==='gif'?<path d="m23 11 10 7-10 7z"/>:tipo==='fluxo'||tipo==='marca-animada'?<><ellipse cx="26" cy="18" rx="16" ry="6" transform="rotate(-24 26 18)"/><circle cx="26" cy="18" r="5"/></>:<><path d="m8 25 10-9 8 7 8-12 10 13"/><circle cx="16" cy="11" r="2"/></>}</>:grade?<><rect x="6" y="6" width="18" height="23" rx="2"/><rect x="28" y="6" width="18" height="23" rx="2"/><path d="M10 12h10m-10 5h7m15-5h10m-10 5h7"/></>:tipo==='grafico'||tipo==='indicadores'?<><path d="M7 5v24h38M14 25V16h5v9m5 0V8h5v17m5 0V12h5v13"/></>:tipo==='tabela'||tipo==='cardapio'?<><rect x="6" y="5" width="40" height="25" rx="2"/><path d="M6 13h40M6 21h40M21 5v25M34 5v25"/></>:tipo==='formulario'?<><rect x="9" y="5" width="34" height="7" rx="1"/><rect x="9" y="15" width="34" height="7" rx="1"/><path d="M9 28h16"/></>:<text x="26" y="24" textAnchor="middle" fill="currentColor" stroke="none" fontSize="20">{SIMBOLO_COMPONENTE[tipo]}</text>}
  </svg>
}
export default function BibliotecaRapida({edicao,aoConteudo,aoMovimento}:{edicao:Edicao;aoConteudo:()=>void;aoMovimento:()=>void}) {
  const [categoria,setCategoria]=useState(CATEGORIAS_DE_COMPONENTES[0].rotulo)
  const [whatsapp,setWhatsapp]=useState(false)
  const atual=CATEGORIAS_DE_COMPONENTES.find(c=>c.rotulo===categoria)??CATEGORIAS_DE_COMPONENTES[0]
  const inserir=(tipo:TipoDeComponente,extra:Partial<ComponenteDoSite>={})=>{
    if(!edicao.pagina)return
    const novo={...criarComponente(tipo),...extra}
    if(edicao.secao){
      const id=edicao.secao.id
      edicao.atualizarSecao(id,s=>({...s,componentes:[...s.componentes,novo]}))
      ;(edicao.localizarNaPrevia??edicao.selecionar)(id,novo.id)
    }else{
      const id=idNovo('secao')
      edicao.atualizarPagina(p=>({...p,secoes:[...p.secoes,{id,titulo:'Nova seção',visivel:true,componentes:[novo]}]}))
      ;(edicao.localizarNaPrevia??edicao.selecionar)(id,novo.id)
    }
    setWhatsapp(false)
    aoConteudo()
  }
  const inserirSecao=(pronta?:SecaoPronta)=>{
    if(!edicao.pagina)return
    const nova=pronta?montarSecaoPronta(pronta):{id:idNovo('secao'),titulo:'Nova seção',visivel:true,componentes:[]}
    edicao.atualizarPagina(p=>({...p,secoes:[...p.secoes,nova]}))
    ;(edicao.localizarNaPrevia??edicao.selecionar)(nova.id,'')
    aoConteudo()
  }
  return <section className="biblioteca-rapida" aria-label="Inserção rápida">
    <div className="biblioteca-rapida-topo"><strong>Inserir</strong><select aria-label="Categoria de inserção" value={categoria} onChange={e=>{setCategoria(e.target.value);setWhatsapp(false)}}>{CATEGORIAS_DE_COMPONENTES.map(c=><option key={c.rotulo}>{c.rotulo}</option>)}<option>Seções</option></select><button type="button" className="biblioteca-movimento" onClick={aoMovimento} disabled={!edicao.secao} title="Configurar animação do item selecionado">▷ Movimento</button></div>
    {categoria==='Seções'?<TrilhoVisual rotulo="Seções disponíveis" classe="biblioteca-rapida-trilho biblioteca-rapida-secoes" key="secoes">
      <button type="button" onClick={()=>inserirSecao()} aria-label="Inserir seção vazia"><span aria-hidden="true">+</span><small>Em branco</small></button>
      {SECOES_PRONTAS.map(p=><button key={p.chave} type="button" aria-label={'Inserir seção '+p.rotulo} onClick={()=>inserirSecao(p)}><span className="editor-mini-secao" data-forma={p.chave} aria-hidden="true"><i/><i/><i/></span><small>{p.rotulo}</small></button>)}
    </TrilhoVisual>:<TrilhoVisual rotulo="Elementos disponíveis" classe="biblioteca-rapida-trilho" key={categoria}>{atual.tipos.map(tipo=><button type="button" key={tipo} aria-label={'Inserir '+ROTULO_COMPONENTE[tipo]} onClick={()=>tipo==='whatsapp'?setWhatsapp(v=>!v):inserir(tipo)} disabled={!edicao.pagina}><span aria-hidden="true" data-tipo={tipo}><MiniElemento tipo={tipo}/></span><small>{ROTULO_COMPONENTE[tipo]}</small></button>)}</TrilhoVisual>}
    {whatsapp&&<FormularioNovoWhatsapp aoCancelar={()=>setWhatsapp(false)} aoAdicionar={config=>inserir('whatsapp',{whatsapp:config,exemplo:false,titulo:'WhatsApp'})}/>}
  </section>
}
