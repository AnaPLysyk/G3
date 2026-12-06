import {useState} from 'react'
import {api,cabecalho} from '../login/sessao'
import {useAtualizacaoAgenda} from '../../compartilhado/atualizacao-agenda'
type Reserva={id:string;estado:string;revisao:number;inicio:number;fim:number;encaixe?:{solicitadoEm:number;limite:number;ofertaAte?:number}}
type Item={reserva:Reserva;nome:string;servicoId:string}
type Atendimento={reserva:Reserva;eventos:{evento:string;papel:string;texto?:string;minutos?:number}[]}
const data=(n:number)=>new Date(n).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})
export default function AgendaProfissional({aoFechar}:{aoFechar:()=>void}){
 const [entrada,setEntrada]=useState(''),[endereco,setEndereco]=useState(''),[itens,setItens]=useState<Item[]>([]),[atendimento,setAtendimento]=useState<Atendimento>(),[mensagem,setMensagem]=useState(''),[minutos,setMinutos]=useState(10),[erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false),[aba,setAba]=useState('agenda')
 async function chamar(site:string,path:string,body?:object,signal?:AbortSignal){
  const r=await fetch(api('/agenda/'+encodeURIComponent(site)+path),{method:body?'POST':'GET',headers:{...cabecalho(),...(body?{'Content-Type':'application/json'}:{})},credentials:'same-origin',cache:'no-store',signal,...(body?{body:JSON.stringify(body)}:{})})
  if(!r.ok)throw new Error(r.status===404?'Agenda não encontrada ou sua conta não está autorizada.':r.status===409?'O atendimento mudou. Consulte novamente.':'Não foi possível consultar a agenda.')
  return r.json()
 }
 async function executar(fn:()=>Promise<void>){setOcupado(true);setErro('');try{await fn()}catch(e){setErro((e as Error).message)}finally{setOcupado(false)}}
 async function abrirAgenda(){
  const site=entrada.trim().toLowerCase()
  setEndereco('');setItens([]);setAtendimento(undefined)
  if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(site)){setErro('Informe o endereço curto do site.');return}
  await executar(async()=>{const r=await chamar(site,'/profissional');setItens(r.reservas);setEndereco(site)})
 }
 async function abrir(id:string){setAtendimento(await chamar(endereco,'/reservas/'+id))}
 async function agir(tipo:string,extra:object={}){
  if(!atendimento)return
  await executar(async()=>{setAtendimento(await chamar(endereco,'/reservas/'+atendimento.reserva.id+'/acoes',{tipo,revisao:atendimento.reserva.revisao,...extra}));setMensagem('');setItens((await chamar(endereco,'/profissional')).reservas)})
 }
 useAtualizacaoAgenda(Boolean(endereco&&!ocupado),endereco+':'+(atendimento?.reserva.id??''),async signal=>{
  try{
   const r=await chamar(endereco,'/profissional',undefined,signal);if(signal.aborted)return;setItens(r.reservas)
   if(atendimento){const id=atendimento.reserva.id;const a=await chamar(endereco,'/reservas/'+id,undefined,signal) as Atendimento;if(!signal.aborted)setAtendimento(x=>x?.reserva.id===id&&a.reserva.revisao>=x.reserva.revisao?a:x)}
  }catch(e){if(!signal.aborted){setEndereco('');setItens([]);setAtendimento(undefined);setErro((e as Error).message)}}
 })
 const r=atendimento?.reserva
 return <section className="barra-conta-seguranca barra-leve barra-sites" aria-label="Minha agenda profissional" style={{width:'min(640px,calc(100vw - 32px))',maxHeight:'80vh',overflowY:'auto'}}>
  <div className="barra-seguranca-cabecalho"><h2>Minha agenda profissional</h2><button type="button" aria-label="Fechar agenda profissional" onClick={aoFechar}>×</button></div>
  <form onSubmit={e=>{e.preventDefault();void abrirAgenda()}}><label>Endereço curto do estabelecimento<input required value={entrada} onChange={e=>setEntrada(e.target.value)} placeholder="nome-da-barbearia"/></label><button disabled={ocupado} type="submit">Abrir agenda profissional</button></form>
  {erro&&<p role="alert">{erro}</p>}
  {endereco&&<><h3>Meus atendimentos ({itens.length})</h3><nav aria-label="Áreas da agenda"><button type="button" aria-pressed={aba==='agenda'} onClick={()=>{setAba('agenda');setAtendimento(undefined)}}>Agenda</button><button type="button" aria-pressed={aba==='fila'} onClick={()=>{setAba('fila');setAtendimento(undefined)}}>Fila de espera</button><button type="button" aria-pressed={aba==='historico'} onClick={()=>{setAba('historico');setAtendimento(undefined)}}>Histórico</button></nav><ul>{itens.filter(x=>aba==='fila'?['aguardando_encaixe','encaixe_ofertado'].includes(x.reserva.estado):aba==='historico'?['cancelado','concluido','expirado','recusado'].includes(x.reserva.estado):!['aguardando_encaixe','encaixe_ofertado','cancelado','concluido','expirado','recusado'].includes(x.reserva.estado)).map(x=><li key={x.reserva.id}><button disabled={ocupado} onClick={()=>void executar(()=>abrir(x.reserva.id))}>{x.nome} · {data(x.reserva.estado==='aguardando_encaixe'?x.reserva.encaixe!.solicitadoEm:x.reserva.inicio)} · {x.reserva.estado}</button></li>)}</ul></>}
  {r&&<section aria-label="Atendimento profissional"><h3>Situação: {r.estado}</h3><p>{r.estado==='aguardando_encaixe'?'Aguarda até '+data(r.encaixe!.limite):data(r.inicio)}</p><ol aria-label="Histórico do atendimento">{atendimento?.eventos.map((e,i)=><li key={i}>{e.papel}: {e.evento}{e.texto?' — '+e.texto:''}{e.minutos?' — '+e.minutos+' min':''}</li>)}</ol>
  {!['cancelado','concluido','expirado','recusado'].includes(r.estado)&&<>
   {r.estado==='aguardando_encaixe'&&<button disabled={ocupado} onClick={()=>void agir('oferecer_encaixe')}>Oferecer encaixe</button>}{['aguardando_encaixe','encaixe_ofertado'].includes(r.estado)&&<button disabled={ocupado} onClick={()=>void agir('recusar_encaixe')}>Não consigo atender</button>}
   {r.estado==='solicitado'&&<button disabled={ocupado} onClick={()=>void agir('confirmar')}>Confirmar horário</button>}
   {r.estado==='confirmado'&&<button disabled={ocupado} onClick={()=>void agir('iniciar')}>Iniciar atendimento</button>}
   {r.estado==='em_atendimento'&&<button disabled={ocupado} onClick={()=>void agir('concluir')}>Concluir atendimento</button>}
   <label>Mensagem ao cliente<textarea maxLength={1000} value={mensagem} onChange={e=>setMensagem(e.target.value)}/></label><button disabled={ocupado||!mensagem.trim()} onClick={()=>void agir('mensagem',{texto:mensagem})}>Enviar mensagem</button>
   {!['aguardando_encaixe','encaixe_ofertado'].includes(r.estado)&&<><label>Minutos de atraso<input type="number" min={1} max={180} value={minutos} onChange={e=>setMinutos(Number(e.target.value))}/></label><button disabled={ocupado||!Number.isInteger(minutos)||minutos<1||minutos>180} onClick={()=>void agir('atraso',{minutos})}>Avisar atraso</button></>}
   <button disabled={ocupado} onClick={()=>void agir('cancelar')}>Cancelar atendimento</button>
  </>}</section>}
 </section>
}
