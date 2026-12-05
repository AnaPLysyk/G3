import {useState,useEffect} from 'react'
import {diaLocal,horariosDisponiveis,moeda,mensagemReserva,linkWhatsapp,type ConfigAgendamento,type ReservaDemo} from '../../compartilhado/agendamento'
import './agenda-demo.css'
export default function AgendaDemo({config:c,id,edicao}:{config:ConfigAgendamento;id:string;edicao:boolean}){
 const chave='g3-agenda-demo:'+id
 const ler=():ReservaDemo[]=>{try{const x=JSON.parse(localStorage.getItem(chave)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
 const [reservas,setReservas]=useState<ReservaDemo[]>(()=>edicao?[]:ler())
 const recente=reservas.at(-1)
 const [servico,setServico]=useState(()=>c.servicos.some(x=>x.id===recente?.servico)?recente!.servico:c.servicos[0]?.id??'')
 const [profissional,setProfissional]=useState(()=>c.profissionais.some(x=>x.id===recente?.profissional)?recente!.profissional:c.profissionais[0]?.id??'')
 const [data,setData]=useState(()=>recente&&recente.data>=diaLocal()?recente.data:diaLocal())
 const [hora,setHora]=useState('')
 const [nome,setNome]=useState('')
 const [aviso,setAviso]=useState('')
 const [ultima,setUltima]=useState(()=>edicao?'':ler().at(-1)?.id??'')
 const [reagendar,setReagendar]=useState('')
 const [gestao,setGestao]=useState(false)
 useEffect(()=>{if(edicao)return;const atualizar=()=>setReservas(ler());window.addEventListener('storage',atualizar);return()=>window.removeEventListener('storage',atualizar)},[chave,edicao])
 const horarios=horariosDisponiveis(c,data,profissional,servico,reservas.filter(r=>r.id!==reagendar))
 const s=c.servicos.find(x=>x.id===servico)
 const salvar=(r:ReservaDemo[])=>{try{localStorage.setItem(chave,JSON.stringify(r));setReservas(r);return true}catch{setAviso('Não foi possível guardar a simulação neste navegador.');return false}}
 const alterar=(id:string,status:ReservaDemo['status'])=>{const atual=ler();if(salvar(atual.map(r=>r.id===id?{...r,status}:r)))setAviso(status==='confirmado'?'Horário confirmado na demonstração.': 'Horário cancelado. A vaga voltou à agenda de demonstração.')}
 const r=reservas.find(x=>x.id===ultima)
 const whatsapp=r?linkWhatsapp(c,r):undefined
 if(edicao)return <div className="agenda-demo"><strong>Agenda de serviços</strong><div className="agenda-servicos">{c.servicos.map(s=><div key={s.id}><strong>{s.nome}</strong><span>{moeda(s.precoCentavos)} · {s.duracao} min</span></div>)}</div><p>Selecione o elemento para configurar serviços, profissionais, dias, horários e WhatsApp em Conteúdo.</p></div>
 return <div className="agenda-demo">
 <p className="agenda-aviso">Agenda demonstrativa · reservas armazenadas apenas neste navegador. Não é um estabelecimento real.</p>
 <div className="agenda-servicos" role="group" aria-label="Escolha o serviço">{c.servicos.map(s=><button key={s.id} type="button" aria-pressed={servico===s.id} onClick={()=>{setServico(s.id);setHora('')}}><strong>{s.nome}</strong><span>{s.duracao} min</span><b>{moeda(s.precoCentavos)}</b></button>)}</div>
 <div className="agenda-campos"><label>Profissional<select value={profissional} onChange={e=>{setProfissional(e.target.value);setHora('')}}>{c.profissionais.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label><label>Data<input type="date" min={diaLocal()} value={data} onChange={e=>{setData(e.target.value);setHora('')}}/></label></div>
 <h4>Horários disponíveis</h4><div className="agenda-horas" role="group" aria-label="Horários disponíveis">{horarios.map(h=><button type="button" key={h.hora} disabled={!h.disponivel} aria-pressed={hora===h.hora} onClick={()=>setHora(h.hora)}>{h.hora}</button>)}</div>{!horarios.some(h=>h.disponivel)&&<p>Não há horários disponíveis. Escolha outra data ou profissional.</p>}
 <form onSubmit={e=>{e.preventDefault();const atual=ler();if(!s||!nome.trim()||!horariosDisponiveis(c,data,profissional,servico,atual.filter(r=>r.id!==reagendar)).some(h=>h.hora===hora&&h.disponivel)){setAviso('Escolha um horário disponível e informe seu nome.');return}const novo:ReservaDemo={id:reagendar||crypto.randomUUID(),data,horario:hora,profissional,servico,duracao:s.duracao,status:'solicitado',nome:nome.trim()};if(salvar([...atual.filter(x=>x.id!==novo.id),novo])){setUltima(novo.id);setHora('');setAviso(reagendar?'Reagendamento registrado. Aguarde nova confirmação.':'Solicitação registrada na demonstração. Confira a confirmação abaixo.');setReagendar('')}}}>
 <label>Nome para demonstração<input required maxLength={80} value={nome} onChange={e=>setNome(e.target.value)} placeholder="Use um nome fictício"/></label><div className="agenda-total"><span>{s?.nome??'Escolha um serviço'}</span><strong>{s?moeda(s.precoCentavos):'—'}</strong></div><button type="submit" className="agenda-acao" disabled={!hora||!nome.trim()}>{reagendar?'Solicitar reagendamento':'Solicitar agendamento'}</button>{reagendar&&<button type="button" onClick={()=>{setReagendar('');setHora('')}}>Desistir do reagendamento</button>}</form>
 {aviso&&<p role="status" aria-live="polite" className="agenda-aviso">{aviso}</p>}
 {r&&<section className="agenda-confirmacao"><h4>Seu agendamento · {r.status==='solicitado'?'Aguardando confirmação':r.status==='confirmado'?'Confirmado':'Cancelado'}</h4><p>{r.data.split('-').reverse().join('/')} às {r.horario} · {c.servicos.find(s=>s.id===r.servico)?.nome}</p><p aria-live="polite">{r.status==='confirmado'?'Aviso: seu horário foi confirmado na demonstração.':r.status==='cancelado'?'Aviso: o agendamento foi cancelado.':'Aviso: a barbearia recebeu a solicitação na demonstração.'}</p>{r.status!=='cancelado'&&<><details><summary>Mensagem de WhatsApp</summary><pre>{mensagemReserva(r,c)}</pre>{whatsapp?<a href={whatsapp} target="_blank" rel="noopener noreferrer">Abrir WhatsApp (envio manual)</a>:<p>Simulação. Nenhuma mensagem foi enviada; telefone comercial não configurado.</p>}</details><button type="button" onClick={()=>{setReagendar(r.id);setServico(r.servico);setProfissional(r.profissional);setData(r.data);setNome(r.nome);setHora('');setAviso('Escolha outro horário e solicite o reagendamento. O horário anterior fica reservado até a troca.')}}>Reagendar</button><button type="button" onClick={()=>{if(reagendar===r.id)setReagendar('');alterar(r.id,'cancelado')}}>Cancelar solicitação</button></>}</section>}
 <button type="button" className="agenda-gestao" onClick={()=>setGestao(!gestao)} aria-expanded={gestao}>Ver painel demonstrativo da barbearia</button>
 {gestao&&<section className="agenda-confirmacao"><h4>Agenda da barbearia (simulação)</h4>{reservas.length===0&&<p>Sem solicitações.</p>}{reservas.map(r=><div key={r.id} className="agenda-reserva"><strong>{r.nome} · {r.data.split('-').reverse().join('/')} às {r.horario}</strong><span>{r.status==='solicitado'?'Aguardando confirmação':r.status==='confirmado'?'Confirmado':'Cancelado'}</span>{r.status==='solicitado'&&<button type="button" onClick={()=>alterar(r.id,'confirmado')}>Confirmar horário</button>}{r.status!=='cancelado'&&<button type="button" onClick={()=>alterar(r.id,'cancelado')}>Cancelar</button>}</div>)}</section>}
 </div>
}
