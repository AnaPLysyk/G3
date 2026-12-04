import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

// O trilho mantém os botões nativos: teclado, toque, roda horizontal e setas.
export default function TrilhoVisual({rotulo,classe,style,children}:{rotulo:string;classe?:string;style?:CSSProperties;children:ReactNode}) {
  const trilho=useRef<HTMLDivElement>(null)
  const [limites,setLimites]=useState({inicio:true,fim:false})
  useEffect(()=>{
    const el=trilho.current
    if(!el)return
    const medir=()=>setLimites({inicio:el.scrollLeft<=1,fim:el.scrollLeft+el.clientWidth>=el.scrollWidth-1})
    medir()
    el.addEventListener('scroll',medir,{passive:true})
    const obs=new ResizeObserver(medir)
    obs.observe(el)
    for(const filho of el.children)obs.observe(filho)
    return()=>{obs.disconnect();el.removeEventListener('scroll',medir)}
  },[children])
  const mover=(sentido:number)=>{const el=trilho.current; if(el)el.scrollBy({left:sentido*Math.max(80,el.clientWidth*.8),behavior:el.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
  return <div className="trilho-visual">
    <button type="button" className="trilho-seta" aria-label={'Anterior: '+rotulo} disabled={limites.inicio} onClick={()=>mover(-1)}>‹</button>
    <div ref={trilho} className={classe} style={style} role="group" aria-label={rotulo}>{children}</div>
    <button type="button" className="trilho-seta" aria-label={'Próximo: '+rotulo} disabled={limites.fim} onClick={()=>mover(1)}>›</button>
  </div>
}
