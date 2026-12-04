import {useState} from 'react'
import type {Edicao} from './EditorDeSite'
import type {ComponenteDoSite} from '../../compartilhado/modelo-site'
import {ROTULO_COMPONENTE} from './catalogo-de-componentes'
import {correspondeBusca} from './busca-do-editor'
export default function PainelDeCamadas({edicao,aoBloquear}:{edicao:Edicao;aoBloquear:(id:string)=>void}){
 const [aberto,setAberto]=useState(false)
 const [busca,setBusca]=useState('')
 function elemento(c:ComponenteDoSite,sid:string,herdado=false){
  const bloqueado=herdado||c.bloqueadoEdicao===true
  const nome=c.titulo||c.texto?.slice(0,50)||ROTULO_COMPONENTE[c.tipo]
  const produtos=(c.cardapio?.produtos??[]).filter(p=>correspondeBusca(busca,p.nome,p.tamanho,p.descricao,'produto copo cardápio')).map(p=><li key={p.id}><button type="button" className="camadas-alvo" aria-pressed={edicao.componente?.id===c.id&&edicao.produtoId===p.id} disabled={bloqueado} onClick={()=>edicao.selecionarProduto?.(sid,c.id,p.id)}>{p.nome} {p.tamanho}<small>Produto do cardápio</small></button></li>)
  const fotos=['galeria','carrossel'].includes(c.tipo)
  const itens=[...(fotos&&c.midia?[{valor:c.midia,indice:-1}]:[]),...c.itens.map((valor,indice)=>({valor,indice}))].filter(x=>correspondeBusca(busca,fotos?'Imagem '+(x.indice+(c.midia?2:1)):x.valor)).map(x=><li key={'item:'+x.indice}><button type="button" className="camadas-alvo" disabled={bloqueado} aria-pressed={edicao.componente?.id===c.id&&edicao.itemIndice===x.indice} onClick={()=>edicao.selecionarItem?.(sid,c.id,x.indice)}>{fotos?'Imagem '+(x.indice+(c.midia?2:1)):x.valor.slice(0,60)||'Item vazio'}<small>Item</small></button></li>)
  const filhos=[...(c.filhos??[]).map(f=>elemento(f,sid,bloqueado)).filter(Boolean),...produtos,...itens]
  if(!correspondeBusca(busca,nome,ROTULO_COMPONENTE[c.tipo])&&!filhos.length)return null
  return <li key={c.id}><div className="camadas-linha">
   <button type="button" className="camadas-alvo" aria-pressed={edicao.componente?.id===c.id&&!edicao.produtoId&&edicao.itemIndice===undefined} onClick={()=>edicao.localizarNaPrevia?.(sid,c.id)}>{nome}<small>{ROTULO_COMPONENTE[c.tipo]}</small></button>
   <button type="button" disabled={herdado} aria-label={(c.bloqueadoEdicao?'Desbloquear ':'Bloquear ')+nome} aria-pressed={bloqueado} title={herdado?'Bloqueado pelo elemento pai':bloqueado?'Desbloquear elemento':'Bloquear elemento'} onClick={()=>aoBloquear(c.id)}>{bloqueado?'🔒':'🔓'}</button>
  </div>{filhos.length>0&&<ul>{filhos}</ul>}</li>
 }
 return <section className="editor-arvore-camadas" aria-label="Painel de camadas">
  <button type="button" className="camadas-abrir" aria-expanded={aberto} onClick={()=>setAberto(v=>!v)}>Camadas da página <span>{aberto?'−':'+'}</span></button>
  {aberto&&<><input type="search" placeholder="Buscar camada…" aria-label="Buscar camada" value={busca} onChange={e=>setBusca(e.target.value)}/>
  <ul className="camadas-arvore"><li><button type="button" className="camadas-alvo" onClick={()=>edicao.irPara({paginaId:edicao.pagina?.id??'',camada:'fundo'})}>Fundo do site</button></li>
  <li><button type="button" className="camadas-alvo" onClick={()=>edicao.irPara({paginaId:edicao.pagina?.id??'',camada:'particulas'})}>Partículas do site</button></li>
  {edicao.pagina?.secoes.map(s=>{const filhos=s.componentes.map(c=>elemento(c,s.id)).filter(Boolean);if(busca&&!filhos.length&&!correspondeBusca(busca,s.titulo))return null;return <li key={s.id}><button type="button" className="camadas-alvo" aria-pressed={edicao.secao?.id===s.id&&!edicao.componente} onClick={()=>edicao.localizarNaPrevia?.(s.id,'')}>{s.titulo||'Seção'}{!s.visivel?' (oculta)':''}</button><ul>{filhos}</ul></li>})}</ul></>}
 </section>
}
