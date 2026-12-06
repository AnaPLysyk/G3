import { normalizarCelular } from './telefone.js'
import { randomUUID } from 'node:crypto'
import { emitirAcesso, validarAcesso } from './acesso-conversa.js'
import { avisos, lembretes, terminal, criarReserva, aplicarComando, lembreteAindaValido, semConflito, type Comando, type Reserva, type Evento, type Aviso } from './fluxo.js'
import type { RepositorioAgenda, EstadoAgenda, RegistroReserva } from './repositorio.js'

export interface ConfigAgendaReal {
 servicos: {id:string;duracao:number}[]
 profissionais: {id:string;aceitaWhatsApp:boolean}[]
 abertura:string; fechamento:string; dias:number[]; intervalo:number; lembretes:number[]
}
export interface PedidoEncaixe { servicoId:string; profissionalId:string; nome:string; telefone:string; aceitaWhatsApp:boolean; espera:number }
export interface PedidoReserva {
 servicoId:string; profissionalId:string; inicio:number; nome:string; telefone:string; aceitaWhatsApp:boolean
}
type Ator = {papel:'cliente';token:string} | {papel:'profissional';profissionalId:string} | {papel:'gestor'}
type AcaoComum = Comando extends infer C ? C extends Comando ? Omit<C,'papel'> : never : never
type Acao = AcaoComum | {tipo:'oferecer_encaixe'|'aceitar_encaixe'|'recusar_encaixe'}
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
export function incluirAvisos(a:EstadoAgenda,avisos:Aviso[]){
 for(const av of avisos)if(!a.avisos.some(x=>x.chave===av.chave))a.avisos.push({...av,situacao:'pendente'})
}
function eventoEncaixe(a:EstadoAgenda,r:Reserva,evento:Evento,papel:'cliente'|'profissional'|'gestor',agora:number){
 a.eventos.push({reservaId:r.id,revisao:r.revisao,evento,papel,em:agora})
 incluirAvisos(a,avisos(r,evento,agora))
}
export function expirarEncaixes(a:EstadoAgenda,agora:number){
 for(const {reserva:r} of a.reservas){
  if(!r.encaixe||!['aguardando_encaixe','encaixe_ofertado'].includes(r.estado))continue
  if(agora>=r.encaixe.limite||r.estado==='encaixe_ofertado'&&agora>=Math.min(r.encaixe.ofertaAte??0,r.inicio)){
   if(r.estado==='encaixe_ofertado'&&r.inicio>agora)(a.vagasLiberadas??=[]).push({profissionalId:r.profissionalId,inicio:r.inicio,fim:r.fim})
   for(const av of a.avisos)if(av.reservaId===r.id&&av.evento==='encaixe_ofertado'&&av.situacao==='pendente')av.situacao='cancelado'
   r.estado='expirado';r.revisao++;eventoEncaixe(a,r,'encaixe_expirado','gestor',agora)
  }
 }
}
function vagaEncaixe(a:EstadoAgenda,c:ConfigAgendaReal,reg:RegistroReserva,agora:number,preferido?:number){
 const r=reg.reserva,e=r.encaixe
 if(!e||agora>=e.limite)return
 const primeiro=Math.floor(agora/60000)*60000+60000
 const candidatos=preferido===undefined?Array.from({length:Math.max(0,Math.floor((e.limite-primeiro)/60000)+1)},(_,i)=>primeiro+i*60000):[preferido]
 for(const inicio of candidatos){
  if(inicio>e.limite||new Date(inicio-3*3600000).toISOString().slice(0,10)!==new Date(agora-3*3600000).toISOString().slice(0,10))continue
  try{const fim=fimValido(c,reg.servicoId,r.profissionalId,inicio,agora);if(semConflito({...r,inicio,fim},a.reservas.map(x=>x.reserva)))return {inicio,fim}}catch{}
 }
}
function oferecerEncaixe(a:EstadoAgenda,reg:RegistroReserva,vaga:{inicio:number;fim:number},agora:number,papel:'profissional'|'gestor'){
 const r=reg.reserva;r.inicio=vaga.inicio;r.fim=vaga.fim;r.estado='encaixe_ofertado';r.revisao++;r.encaixe!.ofertaAte=Math.min(r.encaixe!.limite,vaga.inicio,agora+5*60000);eventoEncaixe(a,r,'encaixe_ofertado',papel,agora)
}
function oferecerCancelamento(a:EstadoAgenda,c:ConfigAgendaReal,liberada:Pick<Reserva,'profissionalId'|'inicio'|'fim'>,agora:number){
 const fila=a.reservas.filter(x=>x.reserva.estado==='aguardando_encaixe'&&x.reserva.profissionalId===liberada.profissionalId).sort((x,y)=>x.reserva.encaixe!.solicitadoEm-y.reserva.encaixe!.solicitadoEm)
 for(const reg of fila){const v=vagaEncaixe(a,c,reg,agora,liberada.inicio);if(v&&v.fim<=liberada.fim){oferecerEncaixe(a,reg,v,agora,'gestor');break}}
}
export function atualizarEncaixes(a:EstadoAgenda,c:ConfigAgendaReal,agora:number){
 expirarEncaixes(a,agora)
 const liberadas=a.vagasLiberadas??[]
 a.vagasLiberadas=[]
 for(const v of liberadas)if(v.inicio>agora)oferecerCancelamento(a,c,v,agora)
}
export class ServicoAgenda {
 constructor(private repo:RepositorioAgenda,private agora=()=>Date.now()){}
 async solicitarEncaixe(siteId:string,c:ConfigAgendaReal,p:PedidoEncaixe){
  const agora=this.agora(),nome=p.nome.trim(),telefone=normalizarCelular(p.telefone),s=c.servicos.find(x=>x.id===p.servicoId),prof=c.profissionais.find(x=>x.id===p.profissionalId),h=partes(agora)
  if(!nome||nome.length>80||!telefone||!s||!prof||![30,60,120].includes(p.espera)||typeof p.aceitaWhatsApp!=='boolean')throw new Error('DADOS_INVALIDOS')
  if(!c.dias.includes(h.dia)||h.min>=horaMin(c.fechamento)||h.min+s.duracao>horaMin(c.fechamento))throw new Error('HORARIO_INVALIDO')
  const limite=Math.min(agora+p.espera*60000,Math.floor((agora-3*3600000)/86400000)*86400000+3*3600000+horaMin(c.fechamento)*60000)
  return this.repo.alterar(siteId,a=>{
   atualizarEncaixes(a,c,agora)
   if(a.reservas.some(x=>x.telefone===telefone&&x.reserva.profissionalId===p.profissionalId&&['aguardando_encaixe','encaixe_ofertado'].includes(x.reserva.estado)))throw new Error('RESERVA_INVALIDA_OU_CONFLITO')
   const id=randomUUID(),r:Reserva={id,siteId,profissionalId:p.profissionalId,clienteId:randomUUID(),inicio:agora,fim:agora+s.duracao*60000,estado:'aguardando_encaixe',revisao:1,encaixe:{solicitadoEm:agora,limite},lembretes:c.lembretes,clienteAceitaWhatsApp:p.aceitaWhatsApp,profissionalAceitaWhatsApp:prof.aceitaWhatsApp}
   const {token,acesso}=emitirAcesso(siteId,id,agora,limite+86400000)
   a.reservas.push({reserva:r,acesso,nome,telefone,servicoId:p.servicoId});eventoEncaixe(a,r,'encaixe_solicitado','cliente',agora)
   return {reserva:r,token}
  })
 }
 async solicitar(siteId:string,c:ConfigAgendaReal,p:PedidoReserva){
  const agora=this.agora(),fim=fimValido(c,p.servicoId,p.profissionalId,p.inicio,agora)
  const nome=p.nome.trim(),telefone=normalizarCelular(p.telefone)
  if(!nome||nome.length>80||!telefone||typeof p.aceitaWhatsApp!=='boolean')throw new Error('DADOS_INVALIDOS')
  return this.repo.alterar(siteId,a=>{
   atualizarEncaixes(a,c,agora)
   const id=randomUUID(),r:Reserva={id,siteId,profissionalId:p.profissionalId,clienteId:randomUUID(),inicio:p.inicio,fim,estado:'solicitado',revisao:1,lembretes:c.lembretes,clienteAceitaWhatsApp:p.aceitaWhatsApp,profissionalAceitaWhatsApp:c.profissionais.find(x=>x.id===p.profissionalId)!.aceitaWhatsApp}
   const resultado=criarReserva(r,a.reservas.map(x=>x.reserva),agora)
   const {token,acesso}=emitirAcesso(siteId,id,agora,Math.min(fim+86400000,agora+30*86400000))
   a.reservas.push({reserva:r,acesso,nome,telefone,servicoId:p.servicoId})
   a.eventos.push({reservaId:id,revisao:r.revisao,evento:'agendado',papel:'cliente',em:agora})
   incluirAvisos(a,resultado.avisos)
   return {reserva:r,token}
  })
 }
 async consultar(siteId:string,id:string,ator:Ator,c?:ConfigAgendaReal){
  const agora=this.agora()
  return this.repo.alterar(siteId,a=>{const reg=buscar(a,id);autorizar(reg,ator,agora);if(c)atualizarEncaixes(a,c,agora);else expirarEncaixes(a,agora);return {reserva:reg.reserva,eventos:a.eventos.filter(e=>e.reservaId===id)}})
 }
 async agir(siteId:string,id:string,ator:Ator,acao:Acao,revisao:number,c:ConfigAgendaReal){
  const agora=this.agora()
  return this.repo.alterar(siteId,a=>{
   const reg=buscar(a,id);autorizar(reg,ator,agora);atualizarEncaixes(a,c,agora)
   const r=reg.reserva
   if(acao.tipo==='oferecer_encaixe'||acao.tipo==='aceitar_encaixe'||acao.tipo==='recusar_encaixe'){
    if(r.revisao!==revisao)throw new Error('REVISAO_CONFLITANTE')
    if(!r.encaixe||terminal(r))throw new Error('TRANSICAO_INVALIDA')
    if(acao.tipo==='oferecer_encaixe'){
     if(ator.papel==='cliente'||r.estado!=='aguardando_encaixe')throw new Error('TRANSICAO_INVALIDA')
     const vaga=vagaEncaixe(a,c,reg,agora);if(!vaga)throw new Error('HORARIO_OCUPADO')
     oferecerEncaixe(a,reg,vaga,agora,ator.papel)
    }else if(acao.tipo==='aceitar_encaixe'){
     if(ator.papel!=='cliente'||r.estado!=='encaixe_ofertado'||!vagaEncaixe(a,c,reg,agora,r.inicio))throw new Error('TRANSICAO_INVALIDA')
     r.estado='confirmado';r.revisao++;eventoEncaixe(a,r,'confirmado',ator.papel,agora);incluirAvisos(a,lembretes(r,agora))
    }else{
     if(!['aguardando_encaixe','encaixe_ofertado'].includes(r.estado)||ator.papel==='cliente'&&r.estado!=='encaixe_ofertado')throw new Error('TRANSICAO_INVALIDA')
     const ofertada=r.estado==='encaixe_ofertado';r.estado='recusado';r.revisao++;eventoEncaixe(a,r,'encaixe_recusado',ator.papel,agora);if(ofertada)oferecerCancelamento(a,c,r,agora)
    }
    return {reserva:r,eventos:a.eventos.filter(e=>e.reservaId===id)}
   }
   const cmd={...acao,papel:ator.papel} as Comando
   if(cmd.tipo==='reagendar')cmd.fim=fimValido(c,reg.servicoId,reg.reserva.profissionalId,cmd.inicio,agora)
   const x=aplicarComando(reg.reserva,cmd,a.reservas.map(x=>x.reserva),agora,revisao)
   const evento=x.avisos.find(v=>v.evento!=='lembrete')?.evento??({confirmar:'confirmado',cancelar:'cancelado',iniciar:'inicio',concluir:'concluido',reagendar:'reagendado',atraso:'atraso',mensagem:'mensagem'} as const)[cmd.tipo]
   const bloqueava=reg.reserva.estado!=='aguardando_encaixe'
   reg.reserva=x.reserva
   if(cmd.tipo==='cancelar'&&bloqueava)oferecerCancelamento(a,c,x.reserva,agora)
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
  const agora=this.agora(),a=await this.repo.alterar(siteId,a=>{atualizarEncaixes(a,c,agora);return a})
  return inicios.slice(0,300).map(inicio=>{
   try{const fim=fimValido(c,servicoId,profissionalId,inicio,agora);return {inicio,disponivel:semConflito({id:'consulta',siteId,profissionalId,inicio,fim} as Reserva,a.reservas.map(x=>x.reserva))}}
   catch{return {inicio,disponivel:false}}
  })
 }
}
