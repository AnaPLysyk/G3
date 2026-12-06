import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import pg from 'pg'
import {AgendaPostgres} from '../../backend/agendamentos/repositorio.ts'
import {ServicoAgenda} from '../../backend/agendamentos/servico.ts'
// Exclusivo para o serviço PostgreSQL descartável do GitHub Actions.
assert.equal(process.env.CI,'true')
const url=new URL(process.env.QA_AGENDA_DATABASE_URL??'')
assert.equal(url.hostname,'127.0.0.1')
assert.equal(url.pathname,'/agenda_ci')
const pool=new pg.Pool({connectionString:url.href,max:3}),pool2=new pg.Pool({connectionString:url.href,max:3})
const id='d8000000-0000-4000-8000-000000000003'
try{
 await pool.query('CREATE TABLE portfolios (id UUID PRIMARY KEY)')
 await pool.query(await readFile(new URL('../../backend/compartilhado/banco/migracoes/041-agenda-persistente.sql',import.meta.url),'utf8'))
 await pool.query('INSERT INTO portfolios(id) VALUES($1)',[id])
 let agora=Date.UTC(2026,11,7,13)
 const inicio=agora+30*60000
 const c={servicos:[{id:'corte',duracao:30}],profissionais:[{id:'p1',aceitaWhatsApp:true}],abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:15,lembretes:[15]}
 const p={servicoId:'corte',profissionalId:'p1',nome:'Cliente ficticio',telefone:'51900000000',aceitaWhatsApp:true,espera:60}
 const a=new ServicoAgenda(new AgendaPostgres(pool),()=>agora),b=new ServicoAgenda(new AgendaPostgres(pool2),()=>agora)
 const disputas=await Promise.allSettled([a.solicitar(id,c,{...p,inicio}),b.solicitar(id,c,{...p,inicio})])
 assert.equal(disputas.filter(x=>x.status==='fulfilled').length,1)
 const reserva=disputas.find(x=>x.status==='fulfilled').value.reserva
 const x=await a.solicitarEncaixe(id,c,{...p,telefone:'51900000001'})
 agora+=1000
 const y=await b.solicitarEncaixe(id,c,{...p,telefone:'51900000002'})
 const gestor={papel:'gestor'}
 await b.agir(id,reserva.id,gestor,{tipo:'cancelar'},1,c)
 const ofertado=await a.consultar(id,x.reserva.id,gestor,c)
 assert.equal(ofertado.reserva.estado,'encaixe_ofertado')
 agora=ofertado.reserva.encaixe.ofertaAte+1
 await Promise.all([a.horarios(id,c,'corte','p1',[inicio]),b.consultar(id,y.reserva.id,gestor,c)])
 const segunda=await b.consultar(id,y.reserva.id,gestor,c)
 assert.equal(segunda.reserva.estado,'encaixe_ofertado')
 const cliente={papel:'cliente',token:y.token}
 const resultados=await Promise.allSettled([a.agir(id,y.reserva.id,cliente,{tipo:'aceitar_encaixe'},segunda.reserva.revisao,c),b.agir(id,y.reserva.id,cliente,{tipo:'aceitar_encaixe'},segunda.reserva.revisao,c)])
 assert.equal(resultados.filter(x=>x.status==='fulfilled').length,1)
 const salvo=await new AgendaPostgres(pool2).ler(id)
 assert.equal(salvo.reservas.filter(x=>x.reserva.estado==='confirmado').length,1)
 assert.equal(salvo.eventos.filter(e=>e.reservaId===y.reserva.id&&e.evento==='encaixe_ofertado').length,1)
 console.log('PASS PostgreSQL: concorrencia real, fila, expiracao, aceite unico e persistencia')
}finally{await pool.end();await pool2.end()}
