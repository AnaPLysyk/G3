import type {RepositorioAgenda, EstadoAgenda} from './repositorio.js'
import {normalizarCelular} from './telefone.js'

export interface ConfigPrivadaAgenda {
 comercial:string
 profissionais:{id:string;telefone:string;aceitaWhatsApp:boolean}[]
 lembretes:number[]
}
export const configPrivadaVazia=():ConfigPrivadaAgenda=>({comercial:'',profissionais:[],lembretes:[60,15]})
export class GestaoAgenda{
 constructor(private repo:RepositorioAgenda){}
 async listar(siteId:string){
  const a=await this.repo.ler(siteId)
  return {
   reservas:a.reservas.map(({reserva,nome,servicoId})=>({reserva,nome,servicoId})).sort((x,y)=>x.reserva.inicio-y.reserva.inicio),
   avisos:a.avisos.map(({chave,reservaId,evento,destinatario,enviarEm,situacao,motivo})=>({chave,reservaId,evento,destinatario,enviarEm,situacao,motivo})),
   config:a.configPrivada??configPrivadaVazia()
  }
 }
 async configurar(siteId:string,config:ConfigPrivadaAgenda,ids:readonly string[]){
  const comercial=config.comercial?normalizarCelular(config.comercial):''
  if(comercial===undefined||!Array.isArray(config.profissionais)||config.profissionais.length>20||!Array.isArray(config.lembretes)||config.lembretes.length>12||config.lembretes.some(n=>!Number.isInteger(n)||n<5||n>1440))throw new Error('DADOS_INVALIDOS')
  const profissionais=config.profissionais.map(p=>{
   const telefone=p.telefone?normalizarCelular(p.telefone):''
   if(!ids.includes(p.id)||telefone===undefined||typeof p.aceitaWhatsApp!=='boolean'||(p.aceitaWhatsApp&&!telefone))throw new Error('DADOS_INVALIDOS')
   return {id:p.id,telefone,aceitaWhatsApp:p.aceitaWhatsApp}
  })
  if(new Set(profissionais.map(p=>p.id)).size!==profissionais.length)throw new Error('DADOS_INVALIDOS')
  return this.repo.alterar(siteId,a=>{
   a.configPrivada={comercial,profissionais,lembretes:[...new Set(config.lembretes)].sort((a,b)=>b-a)}
   for(const x of a.reservas)if(!profissionais.find(p=>p.id===x.reserva.profissionalId)?.aceitaWhatsApp){
    x.reserva.profissionalAceitaWhatsApp=false
    for(const av of a.avisos)if(av.reservaId===x.reserva.id&&av.destinatario==='profissional'&&av.situacao==='pendente')av.situacao='cancelado'
   }
   return a.configPrivada
  })
 }
}
export function preferenciasAgenda(a:EstadoAgenda){return a.configPrivada??configPrivadaVazia()}
