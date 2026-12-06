import { normalizarCelular } from './telefone.js'
import { randomUUID } from 'node:crypto'
import { emitirAcesso, validarAcesso } from './acesso-conversa.js'
import { criarReserva, aplicarComando, lembreteAindaValido, semConflito, type Comando, type Reserva, type Evento, type Aviso } from './fluxo.js'
import type { RepositorioAgenda, EstadoAgenda, RegistroReserva } from './repositorio.js'

export interface ConfigAgendaReal {
 servicos: {id:string;duracao:number}[]
 profissionais: {id:string;aceitaWhatsApp:boolean}[]
 abertura:string; fechamento:string; dias:number[]; intervalo:number; lembretes:number[]
}
export interface PedidoReserva {
 servicoId:string; profissionalId:string; inicio:number; nome:string; telefone:string; aceitaWhatsApp:boolean
}
type Ator = {papel:'cliente';token:string} | {papel:'profissional';profissionalId:string} | {papel:'gestor'}
type Acao = Comando extends infer C ? C extends Comando ? Omit<C,'papel'> : never : never
const horaMin = (h:string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h)?Number(h.slice(0,2))*60+Number(h.slice(3)):NaN
const partes = (t:number) => {
 const d=new Date(t-3*3600000)
 return {dia:d.getUTCDay(),min:d.getUTCHours()*60+d.getUTCMinutes()}
}
function fimValido(c:ConfigAgendaReal,servicoId:string,profissionalId:string,inicio:number,agora:number) {
 const s=c.servicos.find(x=>x.id===servicoId),p=c.profissionais.find(x=>x.id===profissionalId)
 if(!s||!p||!Number.isInteger(s.duracao)||s.duracao<5||s.duracao>480||!Number.isSafeInteger(inicio)||inicio%60000!==0||inicio<=agora||inicio>agora+30*86400000)throw new Error('HORARIO_INVALIDO')
 const h=partes(inicio),a=horaMin(c.abertura),b=horaMin(c.fechamento)
 if(!Number.isFinite(a+b)||!Number.isInteger(c.intervalo)||c.intervalo<5||!c.dias.includes(h.dia)||h.min<a||h.min+s.duracao>b||(h.min-a)%c.intervalo!==0)throw new Error('HORARIO_INVALIDO')
 return inicio+s.duracao*60000
}
function autorizar(reg:RegistroReserva,ator:Ator,agora:number){
 if(ator.papel==='cliente'&&!validarAcesso(reg.acesso,ator.token,reg.reserva.siteId,reg.reserva.id,agora))throw new Error('NAO_ENCONTRADO')
 if(ator.papel==='profissional'&&ator.profissionalId!==reg.reserva.profissionalId)throw new Error('NAO_ENCONTRADO')
}
function buscar(a:EstadoAgenda,id:string){const reg=a.reservas.find(x=>x.reserva.id===id);if(!reg)throw new Error('NAO_ENCONTRADO');return reg}
function incluirAvisos(a:EstadoAgenda,avisos:Aviso[]){
 for(const av of avisos)if(!a.avisos.some(x=>x.chave===av.chave))a.avisos.push({...av,situacao:'pendente'})
}
export class ServicoAgenda {
 constructor(private repo:RepositorioAgenda,private agora=()=>Date.now()){}
 async solicitar(siteId:string,c:ConfigAgendaReal,p:PedidoReserva){
  const agora=this.agora(),fim=fimValido(c,p.servicoId,p.profissionalId,p.inicio,agora)
  const nome=p.nome.trim(),telefone=normalizarCelular(p.telefone)
  if(!nome||nome.length>80||!telefone||typeof p.aceitaWhatsApp!=='boolean')throw new Error('DADOS_INVALIDOS')
  return this.repo.alterar(siteId,a=>{
   const id=randomUUID(),r:Reserva={id,siteId,profissionalId:p.profissionalId,clienteId:randomUUID(),inicio:p.inicio,fim,estado:'solicitado',revisao:1,lembretes:c.lembretes,clienteAceitaWhatsApp:p.aceitaWhatsApp,profissionalAceitaWhatsApp:c.profissionais.find(x=>x.id===p.profissionalId)!.aceitaWhatsApp}
   const resultado=criarReserva(r,a.reservas.map(x=>x.reserva),agora)
   const {token,acesso}=emitirAcesso(siteId,id,agora,Math.min(fim+86400000,agora+30*86400000))
   a.reservas.push({reserva:r,acesso,nome,telefone,servicoId:p.servicoId})
   a.eventos.push({reservaId:id,revisao:r.revisao,evento:'agendado',papel:'cliente',em:agora})
   incluirAvisos(a,resultado.avisos)
   return {reserva:r,token}
  })
 }
 async consultar(siteId:string,id:string,ator:Ator){
  const a=await this.repo.ler(siteId),reg=buscar(a,id)
  autorizar(reg,ator,this.agora())
  return {reserva:reg.reserva,eventos:a.eventos.filter(e=>e.reservaId===id)}
 }
 async agir(siteId:string,id:string,ator:Ator,acao:Acao,revisao:number,c:ConfigAgendaReal){
  const agora=this.agora()
  return this.repo.alterar(siteId,a=>{
   const reg=buscar(a,id);autorizar(reg,ator,agora)
   const cmd={...acao,papel:ator.papel} as Comando
   if(cmd.tipo==='reagendar')cmd.fim=fimValido(c,reg.servicoId,reg.reserva.profissionalId,cmd.inicio,agora)
   const x=aplicarComando(reg.reserva,cmd,a.reservas.map(x=>x.reserva),agora,revisao)
   const evento=x.avisos.find(v=>v.evento!=='lembrete')?.evento??({confirmar:'confirmado',cancelar:'cancelado',iniciar:'inicio',concluir:'concluido',reagendar:'reagendado',atraso:'atraso',mensagem:'mensagem'} as const)[cmd.tipo]
   reg.reserva=x.reserva
   if(cmd.tipo==='reagendar')reg.acesso.expiraEm=Math.min(x.reserva.fim+86400000,agora+30*86400000)
   // Em reagendamento, cancelamento ou atendimento iniciado, invalidar os lembretes pendentes.
   if(['reagendar','cancelar','iniciar','concluir'].includes(cmd.tipo))for(const av of a.avisos)if(av.reservaId===id&&av.situacao==='pendente'&&(av.evento==='lembrete'||(cmd.tipo==='reagendar'&&['agendado','confirmado','reagendado'].includes(av.evento))))av.situacao='cancelado'
   // Mensagens e atrasos não reiniciam o relógio nem duplicam lembretes.
   incluirAvisos(a,x.avisos.filter(v=>v.evento!=='lembrete'||cmd.tipo==='confirmar'))
   a.eventos.push({reservaId:id,revisao:x.reserva.revisao,evento:evento as Evento,papel:ator.papel,em:agora,...(cmd.tipo==='mensagem'?{texto:cmd.texto.trim()}:cmd.tipo==='atraso'?{minutos:cmd.minutos}:{})})
   return {reserva:reg.reserva,eventos:a.eventos.filter(e=>e.reservaId===id)}
  })
 }
 async horarios(siteId:string,c:ConfigAgendaReal,servicoId:string,profissionalId:string,inicios:number[]){
  const agora=this.agora(),a=await this.repo.ler(siteId)
  return inicios.slice(0,300).map(inicio=>{
   try{const fim=fimValido(c,servicoId,profissionalId,inicio,agora);return {inicio,disponivel:semConflito({id:'consulta',siteId,profissionalId,inicio,fim} as Reserva,a.reservas.map(x=>x.reserva))}}
   catch{return {inicio,disponivel:false}}
  })
 }
}
