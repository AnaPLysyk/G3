import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
import {expect} from '@playwright/test'
import {buildApp} from '../../backend/compartilhado/aplicacao.ts'
import {RepositorioPlataformaEmMemoria,criarPortfolioInicial} from '../../backend/compartilhado/banco/repositorio-plataforma.ts'
import {criarPortfolioInicialEmBranco} from '../../backend/site-publico/banco/semente-portfolio.ts'
import {criarSiteBarbeariaDemo} from '../../frontend/telas/editor/modelo-barbearia-demo.ts'
import {diaLocal} from '../../frontend/compartilhado/agendamento.ts'

assert.equal(process.env.NODE_ENV,'test')
assert.ok(!process.env.DATABASE_URL)
const repo=new RepositorioPlataformaEmMemoria()
const site=criarSiteBarbeariaDemo()
const agenda=site.paginas.flatMap(p=>p.secoes).flatMap(s=>s.componentes).find(c=>c.agendamento)
agenda.agendamento.demonstrativo=false
const id=randomUUID(),endereco='agenda-qa-local'
const doc={...criarPortfolioInicialEmBranco(),website:site}
await repo.criarUsuarioComPortfolio({id,nome:'QA local',email:'agenda@teste.local',senhaHash:'fixture-sem-login',papel:'usuario',status:'ativo',emailVerificado:true,criadoEm:new Date().toISOString()},criarPortfolioInicial(id,endereco,doc,true))
const app=await buildApp({repositorioPlataforma:repo,agendaPiloto:true,publicacaoSemAssinatura:true})
let browser
try{
 const origem=await app.listen({host:'127.0.0.1',port:0})
 browser=await chromium.launch()
 const a=await browser.newContext({viewport:{width:1366,height:844}})
 const b=await browser.newContext({viewport:{width:390,height:844}})
 const p1=await a.newPage(),p2=await b.newPage()
 let d=new Date(Date.now()+86400000);while(d.getDay()===0)d=new Date(+d+86400000)
 const abrir=async(p)=>{
  await p.goto(origem+'/p/'+endereco)
  const form=p.frameLocator('iframe.prototype-frame').getByRole('region',{name:'Agenda integrada'})
  await form.getByLabel('Data',{exact:true}).fill(diaLocal(d))
  await expect(form.getByRole('button',{name:'09:00',exact:true})).toBeEnabled()
  await form.getByRole('button',{name:'09:00',exact:true}).click()
  await form.getByLabel('Nome',{exact:true}).fill('Cliente teste')
  return form
 }
 const f1=await abrir(p1),f2=await abrir(p2)
 await f1.getByLabel('Celular').fill(process.env.QA_CELULAR_INVALIDO??'+55 51 9000-0000')
 await f1.getByRole('button',{name:'Solicitar horário'}).click()
 await expect(f1.getByRole('status')).toContainText('Confira o nome e o telefone celular')
 await f1.getByRole('button',{name:'09:00',exact:true}).click()
 await f1.getByLabel('Celular').fill(process.env.QA_CELULAR_VALIDO??'51900000000')
 await f1.getByRole('checkbox').check()
 await f1.getByRole('button',{name:'Solicitar horário'}).click()
 await expect(f1.getByRole('heading',{name:'Situação: solicitado'})).toBeVisible()
 await f2.getByLabel('Celular').fill('51900000001')
 await f2.getByRole('button',{name:'Solicitar horário'}).click()
 await expect(f2.getByRole('status')).toContainText('acabou de ser reservado')
 await expect(f2.getByRole('button',{name:'09:00',exact:true})).toBeDisabled()
 const privado=p1.url()
 assert.match(new URL(privado).hash,/^#atendimento=/)
 await p2.goto(privado);await p2.reload()
 await expect(f2.getByRole('heading',{name:'Situação: solicitado'})).toBeVisible()
 await f2.getByRole('button',{name:'Avisar atraso'}).click()
 await expect(f2.getByRole('list',{name:'Histórico do atendimento'})).toContainText('10 min')
 await f1.getByRole('button',{name:'Atualizar atendimento'}).click()
 await expect(f1.getByRole('list',{name:'Histórico do atendimento'})).toContainText('10 min')
 await f2.getByRole('button',{name:'Cancelar agendamento'}).click()
 await expect(f2.getByRole('heading',{name:'Situação: cancelado'})).toBeVisible()
 await expect(f2.getByRole('button',{name:'Enviar mensagem'})).toHaveCount(0)
 await abrir(p2)
 console.log('PASS: E2E piloto em dois navegadores; validação, conflito, acesso privado, atraso, cancelamento e liberação')
}finally{if(browser)await browser.close();await app.close()}
