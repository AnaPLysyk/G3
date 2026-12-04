import { useState } from 'react'
import { createPortal } from 'react-dom'
import { criarComponente,idNovo,inserirComponenteNaArvore,TIPOS_QUE_ACEITAM_FILHOS,caminhoDoComponente,todosOsComponentes,LIMITE_DE_NIVEIS_DE_ELEMENTOS,LIMITE_DE_FILHOS_POR_ELEMENTO,LIMITE_DE_ELEMENTOS_POR_PAGINA, type ComponenteDoSite,type TipoDeComponente } from '../../compartilhado/modelo-site'
import { CATEGORIAS_DE_COMPONENTES,ROTULO_COMPONENTE,SIMBOLO_COMPONENTE,SECOES_PRONTAS,montarSecaoPronta,type SecaoPronta } from './catalogo-de-componentes'
import { FormularioNovoWhatsapp,PainelDeRecursos } from './PainelDeRecursos'
import type { Edicao } from './EditorDeSite'
import TrilhoVisual from './TrilhoVisual'
import BibliotecaDeVariacoes from './BibliotecaDeVariacoes'
import BibliotecaExterna from './BibliotecaExterna'
import PainelDeColecoes from './PainelDeColecoes'
import PainelDeGeracaoIA from './PainelDeGeracaoIA'
import {importarImagem} from './importar-imagem'
import { correspondeBusca, APELIDOS } from './busca-do-editor'
import { buscarNoSite, type GrupoDeBusca, type ResultadoDeBusca } from './busca-global'

const ROTULO_DO_GRUPO: Record<GrupoDeBusca, string> = { pagina: 'Páginas', secao: 'Seções', elemento: 'Elementos', camada: 'Camadas' }

function MiniElemento({tipo}:{tipo:TipoDeComponente}) {
  const midia=['imagem','gif','video','galeria','carrossel','marca-animada','fluxo'].includes(tipo)
  const grade=['cartao','container','colunas','grade','catalogo','produto','planos','equipe','depoimento','projeto'].includes(tipo)
  return <svg viewBox="0 0 52 35" aria-hidden="true" className="mini-elemento" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    {tipo==='titulo'?<><path d="M15 9h22M26 9v17M21 26h10" strokeWidth="2.3"/></>:tipo==='texto'||tipo==='lista'?<><path d="M8 9h35M8 15h29M8 21h35M8 27h20"/></>:tipo==='botao'||tipo==='link'||tipo==='cta-fixo'||tipo==='contato'?<><rect x="7" y="11" width="38" height="14" rx="3"/><path d="M14 18h14m5-3 3 3-3 3"/></>:midia?<><rect x="7" y="5" width="38" height="25" rx="2"/>{tipo==='video'||tipo==='gif'?<path d="m23 11 10 7-10 7z"/>:tipo==='fluxo'||tipo==='marca-animada'?<><ellipse cx="26" cy="18" rx="16" ry="6" transform="rotate(-24 26 18)"/><circle cx="26" cy="18" r="5"/></>:<><path d="m8 25 10-9 8 7 8-12 10 13"/><circle cx="16" cy="11" r="2"/></>}</>:grade?<><rect x="6" y="6" width="18" height="23" rx="2"/><rect x="28" y="6" width="18" height="23" rx="2"/><path d="M10 12h10m-10 5h7m15-5h10m-10 5h7"/></>:tipo==='grafico'||tipo==='indicadores'?<><path d="M7 5v24h38M14 25V16h5v9m5 0V8h5v17m5 0V12h5v13"/></>:tipo==='tabela'||tipo==='cardapio'?<><rect x="6" y="5" width="40" height="25" rx="2"/><path d="M6 13h40M6 21h40M21 5v25M34 5v25"/></>:tipo==='formulario'?<><rect x="9" y="5" width="34" height="7" rx="1"/><rect x="9" y="15" width="34" height="7" rx="1"/><path d="M9 28h16"/></>:<text x="26" y="24" textAnchor="middle" fill="currentColor" stroke="none" fontSize="20">{SIMBOLO_COMPONENTE[tipo]}</text>}
  </svg>
}
export default function BibliotecaRapida({edicao,aoConteudo,aoMovimento}:{edicao:Edicao;aoConteudo:()=>void;aoMovimento:()=>void}) {
  const [whatsapp,setWhatsapp]=useState(false)
  const [aviso,setAviso]=useState('')
  const [busca,setBusca]=useState('')
  const consulta=busca.trim()
  const inserir=(tipo:TipoDeComponente,extra:Partial<ComponenteDoSite>={})=>{
    if(!edicao.pagina)return
    setAviso('')
    const total=edicao.pagina.secoes.flatMap(s=>todosOsComponentes(s.componentes)).length
    if(total>=LIMITE_DE_ELEMENTOS_POR_PAGINA){setAviso('Limite de elementos da página atingido.');return}
    const novo={...criarComponente(tipo),...extra}
    if(edicao.secao){
      const id=edicao.secao.id
      const recipiente=edicao.componente && TIPOS_QUE_ACEITAM_FILHOS.has(edicao.componente.tipo) ? edicao.componente : undefined
      if(!recipiente&&edicao.secao.componentes.length>=100){setAviso('Limite de elementos desta seção atingido.');return}
      if(recipiente&&(caminhoDoComponente(edicao.secao.componentes,recipiente.id).length>=LIMITE_DE_NIVEIS_DE_ELEMENTOS||(recipiente.filhos?.length??0)>=LIMITE_DE_FILHOS_POR_ELEMENTO)){setAviso('Este recipiente atingiu o limite de elementos. Selecione a seção.');return}
      edicao.atualizarSecao(id,s=>({...s,componentes:recipiente?inserirComponenteNaArvore(s.componentes,recipiente.id,recipiente.filhos?.length??0,novo):[...s.componentes,novo]}))
      ;(edicao.localizarNaPrevia??edicao.selecionar)(id,novo.id)
    }else{
      if(edicao.pagina.secoes.length>=100){setAviso('Limite de seções da página atingido.');return}
      const id=idNovo('secao')
      edicao.atualizarPagina(p=>({...p,secoes:[...p.secoes,{id,titulo:'Nova seção',visivel:true,componentes:[novo]}]}))
      ;(edicao.localizarNaPrevia??edicao.selecionar)(id,novo.id)
    }
    setWhatsapp(false)
    aoConteudo()
  }
  const inserirSecao=(pronta?:SecaoPronta,nome?:string)=>{
    if(!edicao.pagina)return
    setAviso('')
    const nova=pronta?montarSecaoPronta(pronta):{id:idNovo('secao'),titulo:nome||'Nova seção',visivel:true,componentes:nome?[{...criarComponente('titulo'),titulo:nome,exemplo:false}]:[]}
    if(edicao.pagina.secoes.length>=100||edicao.pagina.secoes.flatMap(s=>todosOsComponentes(s.componentes)).length+todosOsComponentes(nova.componentes).length>LIMITE_DE_ELEMENTOS_POR_PAGINA){setAviso('Limite de seções ou elementos da página atingido.');return}
    edicao.atualizarPagina(p=>({...p,secoes:[...p.secoes,nova]}))
    ;(edicao.localizarNaPrevia??edicao.selecionar)(nova.id,'')
    aoConteudo()
  }
  const categorias=CATEGORIAS_DE_COMPONENTES.map(c=>({...c,tipos:c.tipos.filter(t=>correspondeBusca(consulta,ROTULO_COMPONENTE[t],t,c.rotulo,APELIDOS[t]??''))})).filter(c=>c.tipos.length)
  const modelos=SECOES_PRONTAS.filter(p=>correspondeBusca(consulta,p.rotulo,p.titulo,p.chave,'seção modelo'))
  // A lupa varre o site inteiro (páginas, seções, elementos e camadas), não só a página aberta.
  const globais=buscarNoSite(edicao.site,consulta)
  const grupos:GrupoDeBusca[]=['pagina','secao','elemento','camada']
  const acoes=[
    {nome:'Estúdio de movimento',termos:'animação movimento entrada rolagem timeline cena',acao:aoMovimento},
    ...(edicao.pagina?[{nome:'Página atual',termos:'abrir ir para esta pagina',acao:()=>edicao.irPara({paginaId:edicao.pagina!.id})}]:[])
  ].filter(a=>consulta&&correspondeBusca(consulta,a.nome,a.termos))
  const totalResultados=categorias.reduce((n,c)=>n+c.tipos.length,0)+modelos.length+globais.length+acoes.length
  const irPara=(r:ResultadoDeBusca)=>{edicao.irPara(r.destino);setBusca('')}
  return <section className="biblioteca-rapida" aria-label="Inserção rápida">
    <div className="biblioteca-rapida-topo"><strong>Inserir elementos</strong><button type="button" aria-label="Abrir estúdio de movimento" className="biblioteca-movimento" onClick={aoMovimento} disabled={!edicao.secao}>▷ Movimento</button></div>
    <div className="biblioteca-destino" title={edicao.componente&&TIPOS_QUE_ACEITAM_FILHOS.has(edicao.componente.tipo)?edicao.componente.titulo:edicao.secao?.titulo}><span>Em:</span> {edicao.componente&&TIPOS_QUE_ACEITAM_FILHOS.has(edicao.componente.tipo)?edicao.componente.titulo||ROTULO_COMPONENTE[edicao.componente.tipo]:edicao.secao?.titulo||"Nova seção"}</div>
    <div className="biblioteca-busca"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input id="busca-universal-editor" type="search" aria-label="Buscar ou criar no editor" placeholder="Buscar ou criar..." maxLength={100} value={busca} onChange={e=>setBusca(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setBusca('')}}/>{consulta&&<button type="button" aria-label="Limpar busca" onClick={()=>setBusca('')}>×</button>}</div>
    {consulta&&<><div className="busca-editor-resultados" role="status">{totalResultados} resultados</div>{grupos.map(g=>{const itens=globais.filter(r=>r.grupo===g);return itens.length?<section className="biblioteca-categoria" key={g} data-grupo={g}><h3>{ROTULO_DO_GRUPO[g]}</h3>{itens.map(r=><button key={r.chave} type="button" className="busca-editor-item" data-destino={r.grupo} onClick={()=>irPara(r)}><span>{r.rotulo}</span><small>{r.detalhe} ↗</small></button>)}</section>:null})}{acoes.length>0&&<section className="biblioteca-categoria"><h3>Ajustar</h3>{acoes.map(a=><button key={a.nome} type="button" className="busca-editor-item" onClick={a.acao}>{a.nome}<small>↗</small></button>)}</section>}</>}
    {edicao.componente?.tipo==='missoes'&&<PainelDeRecursos edicao={edicao} componente={edicao.componente} aoErrar={setAviso}/>}
    {edicao.componente && <button type="button" className="busca-editor-item" onClick={()=>setBusca(ROTULO_COMPONENTE[edicao.componente!.tipo])}>Buscar elementos semelhantes <small>{ROTULO_COMPONENTE[edicao.componente.tipo]}</small></button>}
    <BibliotecaDeVariacoes edicao={edicao} buscaExterna={consulta}/>
    <PainelDeColecoes edicao={edicao}/>
    <PainelDeGeracaoIA edicao={edicao}/>
    <BibliotecaExterna aoImportar={async(f,r)=>{const midia=await importarImagem(f);inserir('imagem',{midia,titulo:r.nome,alt:r.nome,exemplo:false})}}/>
    {categorias.map(c=><section className="biblioteca-categoria" key={c.rotulo}><h3>{c.rotulo}</h3><TrilhoVisual rotulo={c.rotulo} classe="biblioteca-rapida-trilho">{c.tipos.map(tipo=><button type="button" key={tipo} aria-label={'Inserir '+ROTULO_COMPONENTE[tipo]} onClick={()=>tipo==='whatsapp'?setWhatsapp(v=>!v):inserir(tipo)} disabled={!edicao.pagina}><span aria-hidden="true" data-tipo={tipo}><MiniElemento tipo={tipo}/></span><small>{ROTULO_COMPONENTE[tipo]}</small></button>)}</TrilhoVisual></section>)}
    {(!consulta||modelos.length>0)&&<section className="biblioteca-categoria"><h3>Seções</h3><TrilhoVisual rotulo="Seções disponíveis" classe="biblioteca-rapida-trilho biblioteca-rapida-secoes">
      <button type="button" onClick={()=>inserirSecao()} aria-label="Inserir seção vazia"><span aria-hidden="true">+</span><small>Em branco</small></button>
      {modelos.map(p=><button key={p.chave} type="button" aria-label={'Inserir seção '+p.rotulo} onClick={()=>inserirSecao(p)}><span className="editor-mini-secao" data-forma={p.chave} aria-hidden="true"><i/><i/><i/></span><small>{p.rotulo}</small></button>)}
    </TrilhoVisual></section>}
    {consulta&&<section className="biblioteca-categoria busca-editor-criar"><h3>Criar com este nome</h3><button type="button" className="busca-editor-item" onClick={()=>{inserirSecao(undefined,consulta);setBusca('')}}>+ Seção <small>{consulta}</small></button><button type="button" className="busca-editor-item" onClick={()=>{inserir('cartao',{titulo:consulta,exemplo:false});setBusca('')}}>+ Card <small>{consulta}</small></button></section>}
    {aviso&&<small role="status">{aviso}</small>}
    {whatsapp&&createPortal(<div className="editor-config-whatsapp" role="dialog" aria-label="Configurar WhatsApp"><FormularioNovoWhatsapp aoCancelar={()=>setWhatsapp(false)} aoAdicionar={config=>inserir('whatsapp',{whatsapp:config,exemplo:false,titulo:'WhatsApp'})}/></div>,document.querySelector('.site-editor__previa')??document.body)}
  </section>
}
