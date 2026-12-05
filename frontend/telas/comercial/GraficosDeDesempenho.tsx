import {useId,useState} from 'react'

export type Grupo={rotulo:string;quantidade:number}
type Serie={acessos:number;dias:{dia:string;acessos:number}[];horas:{hora:number;acessos:number}[];origens:Grupo[]}
type Ponto={rotulo:string;valor:number}
const nf=(v:number)=>v.toLocaleString('pt-BR')
const hora=(h:number)=>String(h).padStart(2,'0')+'h'
const cores=['var(--ds-azul)','var(--ds-ciano)','var(--ds-roxo)','var(--ds-amarelo)','var(--ds-cinza)']

export function Vazio({texto}:{texto:string}){
 return <div className="des-vazio"><svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 3v18h18M7 16v-4m5 4V8m5 8v-6" strokeLinecap="round"/></svg><strong>Sem dados no período</strong><span>{texto}</span></div>
}
function horasDaFaixa(faixa?:[string,string]){
 const minutos=(t:string)=>{const [h,m]=t.split(':').map(Number);return h*60+m}
 const inicio=faixa?minutos(faixa[0]):0,fim=faixa?minutos(faixa[1]):1440
 const final=fim<=inicio?fim+1440:fim
 return [...new Set(Array.from({length:Math.min(24,Math.ceil(final/60)-Math.floor(inicio/60))},(_,i)=>(Math.floor(inicio/60)+i)%24))]
}
export function serieDeHoras(dados:Serie,faixa?:[string,string]):Ponto[]{
 return horasDaFaixa(faixa).map(h=>({rotulo:hora(h),valor:dados.horas?.find(x=>x.hora===h)?.acessos??0}))
}
export function serieDeDias(dados:Serie,data:string,dias:number):Ponto[]{
 return Array.from({length:dias},(_,i)=>{
  const d=new Date(Date.parse(data+'T12:00:00Z')-(dias-1-i)*86400000).toISOString().slice(0,10)
  return {rotulo:d.slice(8)+'/'+d.slice(5,7),valor:dados.dias.find(x=>x.dia===d)?.acessos??0}
 })
}
function GraficoSerie({pontos,barras,rotulo}:{pontos:Ponto[];barras:boolean;rotulo:string}){
 const id=useId()
 const [foco,setFoco]=useState<number|null>(null)
 const ativo=foco!==null&&foco<pontos.length?foco:null
 const maior=Math.max(0,...pontos.map(p=>p.valor))
 const base=Math.max(1,Math.ceil(maior/4))
 const escala=base<=5?base:Math.ceil(base/10**Math.floor(Math.log10(base)))*10**Math.floor(Math.log10(base))
 const max=escala*4
 const w=640,h=210,left=48,right=16,top=12,bottom=32
 const largura=w-left-right,altura=h-top-bottom
 const x=(i:number)=>left+(i+.5)*largura/Math.max(1,pontos.length)
 const y=(v:number)=>top+altura*(1-v/max)
 const zero=y(0)
 const linha=pontos.map((p,i)=>(i?'L':'M')+x(i)+','+y(p.valor)).join(' ')
 if(!maior)return <Vazio texto="Os acessos registrados neste intervalo aparecerão aqui."/>
 return <div className="des-chart-wrap">
  <div className="des-chart-info" aria-live="polite">{ativo===null?<span>{nf(pontos.reduce((n,p)=>n+p.valor,0))} acessos registrados</span>:<><span>{pontos[ativo].rotulo}</span><strong>{nf(pontos[ativo].valor)} acessos</strong></>}</div>
  <svg className="des-grafico" viewBox={'0 0 '+w+' '+h} role="group" aria-label={rotulo}>
   <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--ds-acento)" stopOpacity=".22"/><stop offset="1" stopColor="var(--ds-acento)" stopOpacity=".02"/></linearGradient></defs>
   {[0,1,2,3,4].map(i=><g key={i}><line x1={left} x2={w-right} y1={y(escala*i)} y2={y(escala*i)} stroke="var(--ds-linha)" strokeDasharray={i?'3 4':undefined}/><text x={left-8} y={y(escala*i)+4} textAnchor="end">{nf(escala*i)}</text></g>)}
   {!barras&&<><path d={linha+' L'+x(pontos.length-1)+','+zero+' L'+x(0)+','+zero+' Z'} fill={'url(#'+id+')'}/><path d={linha} stroke="var(--ds-acento)" strokeWidth="2.2" fill="none" strokeLinejoin="round"/></>}
   {pontos.map((p,i)=><g key={i}>
    {ativo===i&&<line x1={x(i)} x2={x(i)} y1={top} y2={zero} stroke="var(--ds-acento)" strokeDasharray="3 4" opacity=".7"/>}
    {barras?<rect x={x(i)-Math.min(19,largura/pontos.length*.34)} y={y(p.valor)} width={Math.min(38,largura/pontos.length*.68)} height={zero-y(p.valor)} rx="2" fill="var(--ds-acento)" opacity={ativo===null||ativo===i?1:.5}/>:<circle cx={x(i)} cy={y(p.valor)} r={ativo===i?5:3} fill="var(--ds-acento)" stroke="var(--ds-painel)" strokeWidth="1.5"/>}
    {(pontos.length<=7||i%Math.ceil(pontos.length/7)===0||i===pontos.length-1)&&<text className={pontos.length>7&&i%2!==0?'des-label-extra':undefined} x={x(i)} y={h-8} textAnchor="middle">{p.rotulo}</text>}
    <rect className="des-chart-hit" x={left+i*largura/pontos.length} y={top} width={largura/pontos.length} height={altura} fill="transparent" tabIndex={0} role="button" aria-label={p.rotulo+': '+nf(p.valor)+' acessos'} onMouseEnter={()=>setFoco(i)} onMouseLeave={()=>setFoco(null)} onFocus={()=>setFoco(i)} onBlur={()=>setFoco(null)} onClick={()=>setFoco(i)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setFoco(i)}}}><title>{p.rotulo}: {nf(p.valor)} acessos</title></rect>
   </g>)}
  </svg>
 </div>
}
export function Grafico({dados,data,dias,faixa}:{dados:Serie;data:string;dias:number;faixa?:[string,string]}){
 return <GraficoSerie key={data+'-'+dias+'-'+faixa?.join('-')} pontos={dias===1?serieDeHoras(dados,faixa):serieDeDias(dados,data,dias)} barras={dias===1} rotulo={dias===1?'Acessos por hora':'Acessos por dia'}/>
}
export function GraficoHoras({dados,faixa}:{dados:Serie;faixa?:[string,string]}){
 return <GraficoSerie pontos={serieDeHoras(dados,faixa)} barras rotulo="Distribuição horária"/>
}
export function Origem({dados}:{dados:Serie}){
 const grupos=dados.origens.filter(g=>g.quantidade>0)
 const total=grupos.reduce((n,g)=>n+g.quantidade,0)
 if(!total)return <Vazio texto="As origens das visitas serão exibidas após o primeiro acesso."/>
 let pos=0
 const fatias=grupos.map((g,i)=>{const inicio=pos;pos+=g.quantidade/total*100;return cores[i%cores.length]+' '+inicio+'% '+pos+'%'})
 return <div className="des-origem"><div className="des-anel" role="img" aria-label={'Origem de '+nf(total)+' acessos'} style={{background:'conic-gradient('+fatias.join(',')+')'}}><span><strong>{nf(total)}</strong><small>Acessos</small></span></div><div className="des-origem-lista">{grupos.map((g,i)=><div className="des-legenda" key={g.rotulo}><i style={{background:cores[i%cores.length]}}/><span>{g.rotulo}</span><b>{nf(g.quantidade)}</b><small>{Math.round(g.quantidade/total*100)}%</small></div>)}</div></div>
}
export function ResumoHorarios({dados,faixa}:{dados:Serie;faixa?:[string,string]}){
 const pontos=serieDeHoras(dados,faixa)
 const max=Math.max(0,...pontos.map(p=>p.valor))
 const picos=pontos.filter(p=>p.valor===max)
 return max>0?<div className="des-resumo-hora"><span>Horário{picos.length>1?'s':''} de pico</span><strong>{picos.map(p=>p.rotulo).join(', ')}</strong><small>{nf(max)} acessos por hora</small></div>:<p className="des-muted">Ainda não há horários de pico neste período.</p>
}
