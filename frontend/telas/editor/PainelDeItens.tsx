import { useEffect, useRef, useState } from 'react'
import type { Edicao } from './EditorDeSite'
import { CampoDeImagem } from './PainelDeConteudo'
import { camposDoComponente } from './catalogo-de-componentes'

export default function PainelDeItens({edicao,aoErrar}:{edicao:Edicao;aoErrar:(msg:string)=>void}) {
  const c=edicao.componente
  const [busca,setBusca]=useState('')
  const painel=useRef<HTMLElement>(null)
  useEffect(()=>{if(edicao.itemIndice===undefined)return;setBusca('');const alvo=painel.current?.querySelector<HTMLDetailsElement>('[data-item-editor="'+edicao.itemIndice+'"]');if(alvo)alvo.open=true},[edicao.itemIndice])
  if(!c)return null
  const campo=camposDoComponente(c.tipo,edicao.site.tipo).find(x=>x.chave==='itens')
  if(!campo)return null
  const fotos=campo.forma==='imagens'
  const principal=fotos&&Boolean(c.midia)
  const valores=principal?[c.midia,...c.itens]:c.itens
  const limite=principal?101:100
  const atualizar=(valoresNovos:string[])=>edicao.atualizarComponente(c.id,atual=>({...atual,exemplo:false,...(principal?{midia:valoresNovos[0]??'',itens:valoresNovos.slice(1)}:{itens:valoresNovos})}))
  function acao(i:number,op:'duplicar'|'subir'|'descer'|'excluir') {
    const lista=[...valores]
    if(op==='duplicar'){if(lista.length>=limite)return;lista.splice(i+1,0,lista[i])}
    else if(op==='excluir')lista.splice(i,1)
    else {const j=i+(op==='subir'?-1:1);if(j<0||j>=lista.length)return;[lista[i],lista[j]]=[lista[j],lista[i]]}
    atualizar(lista)
    const pos=op==='duplicar'?i+1:op==='subir'?i-1:op==='descer'?i+1:Math.min(i,lista.length-1)
    if(edicao.secao){if(lista.length)edicao.selecionarItem?.(edicao.secao.id,c!.id,principal?pos-1:pos);else edicao.selecionar(edicao.secao.id,c!.id)}
  }
  const normalizar=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  return <section ref={painel} className="editor-produtos-cardapio editor-itens" aria-label="Itens do elemento selecionado">
    <strong>{campo.rotulo}</strong>
    {edicao.itemIndice!==undefined&&<button type="button" onClick={()=>edicao.secao&&edicao.selecionar(edicao.secao.id,c.id)}>Selecionar elemento inteiro</button>}
    {c.colecaoId?<p className="dica">Este elemento usa uma coleção dinâmica. Edite os itens na coleção de origem.</p>:<>
      <label className="campo">Buscar itens<input type="search" value={busca} onChange={e=>setBusca(e.target.value)} /></label>
      {campo.dica&&<small>{campo.dica}</small>}
      {valores.map((v,i)=>{const nome=fotos?'Imagem '+(i+1):v.slice(0,100)||'Item '+(i+1);if(!normalizar(nome).includes(normalizar(busca)))return null;return <details key={i} className="detalhes" data-item-editor={principal?i-1:i}>
        <summary>{nome}</summary>
        <button type="button" onClick={()=>edicao.secao&&edicao.selecionarItem?.(edicao.secao.id,c.id,principal?i-1:i)}>Selecionar item</button>
        {fotos?<CampoDeImagem rotulo={'Imagem '+(i+1)} valor={v} aoErrar={aoErrar} aoMudar={valor=>atualizar(valores.map((x,j)=>i===j?valor:x))}/>:<label className="campo">Conteúdo do item<textarea value={v} maxLength={10000} onChange={e=>atualizar(valores.map((x,j)=>i===j?e.target.value:x))}/></label>}
        <div className="editor-itens-acoes">
          <button type="button" disabled={valores.length>=limite} onClick={()=>acao(i,'duplicar')}>Duplicar item</button>
          <button type="button" disabled={i===0} onClick={()=>acao(i,'subir')}>Subir item</button>
          <button type="button" disabled={i===valores.length-1} onClick={()=>acao(i,'descer')}>Descer item</button>
          <button type="button" onClick={()=>acao(i,'excluir')}>Excluir item</button>
        </div>
      </details>})}
      {!fotos&&<button type="button" disabled={valores.length>=limite} onClick={()=>atualizar([...valores,'Novo item'])}>Adicionar item</button>}
    </>}
  </section>
}
