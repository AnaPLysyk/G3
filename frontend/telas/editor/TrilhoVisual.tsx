import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

// O trilho mantém os botões nativos: teclado, toque, roda horizontal e setas.
export default function TrilhoVisual({rotulo,classe,style,children,lista=false,grade=false}:{rotulo:string;classe?:string;style?:CSSProperties;children:ReactNode;lista?:boolean;grade?:boolean}) {
  const trilho=useRef<HTMLElement|null>(null)
  const [limites,setLimites]=useState({inicio:true,fim:false})
  useEffect(()=>{
    const el=trilho.current
    if(!el)return
    const medir=()=>{const inicio=el.scrollLeft<=1,fim=el.scrollLeft+el.clientWidth>=el.scrollWidth-1;setLimites(a=>a.inicio===inicio&&a.fim===fim?a:{inicio,fim})}
    medir()
    el.addEventListener('scroll',medir,{passive:true})
    const obs=new ResizeObserver(medir)
    obs.observe(el)
    for(const filho of el.children)obs.observe(filho)
    return()=>{obs.disconnect();el.removeEventListener('scroll',medir)}
  },[children])
  const mover=(sentido:number)=>{const el=trilho.current; if(el)el.scrollBy({left:sentido*Math.max(80,el.clientWidth*.8),behavior:el.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
  if(grade){
    const Tag=lista?'ul':'div'
    return <div className="trilho-grade"><Tag ref={(el: HTMLDivElement | HTMLUListElement | null)=>{trilho.current=el}} className={classe} style={style} role={lista?'list':'group'} aria-label={rotulo} onKeyDown={e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return
      const botoes=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > button:not(:disabled), :scope > li > button:not(:disabled), :scope > div > button:not(:disabled)'))
      const atual=botoes.indexOf(e.target as HTMLButtonElement),colunas=getComputedStyle(e.currentTarget).gridTemplateColumns.split(' ').length||1
      const passo=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:e.key==='ArrowUp'?-colunas:colunas
      const destino=e.key==='Home'?0:e.key==='End'?botoes.length-1:atual+passo
      if(atual>=0&&botoes[destino]){e.preventDefault();botoes[destino].focus()}
    }}>{children}</Tag></div>
  }
  return <div className="trilho-visual" onKeyDown={e=>{if(e.target===e.currentTarget||!(e.target instanceof HTMLElement)||e.target.matches('input,select,textarea'))return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();mover(e.key==='ArrowLeft'?-1:1)}}}>
    <button type="button" className="trilho-seta" aria-label={'Anterior: '+rotulo} disabled={limites.inicio} onClick={()=>mover(-1)}>‹</button>
    {lista?<ul ref={el=>{trilho.current=el}} className={classe} style={style} aria-label={rotulo}>{children}</ul>:<div ref={el=>{trilho.current=el}} className={classe} style={style} role="group" aria-label={rotulo}>{children}</div>}
    <button type="button" className="trilho-seta" aria-label={'Próximo: '+rotulo} disabled={limites.fim} onClick={()=>mover(1)}>›</button>
  </div>
}
