import { criarComponente, criarSite, idNovo, type ComponenteDoSite, type SecaoDoSite, type WebsiteDocument } from '../../compartilhado/modelo-site'

export const AGENDA_GUNZEL = 'https://sites.appbarber.com.br/gunzelbarber-r7r5'
export const SERVICOS_GUNZEL = [
  '+ platinado | A partir de R$ 120,00 | 30 min',
  'Barba | A partir de R$ 40,00 | 30 min',
  'Corte bald (careca) | A partir de R$ 30,00 | 15 min',
  'CORTE DA CASA | R$ 70,00 | 120 min',
  'Corte Degradê | A partir de R$ 45,00 | 45 min',
  'Corte Degradê + Barba | R$ 60,00 | 75 min',
  'Corte Degradê + Barba + Sobrancelha | A partir de R$ 65,00 | 75 min',
  'Corte Degradê + Freestyle | R$ 45,00 | 60 min',
  'Corte Degradê + Freestyle + Barba | A partir de R$ 55,00 | 90 min',
  'Corte Degradê + Freestyle + Sobrancelha | A partir de R$ 50,00 | 60 min',
  'Corte Degradê + Sobrancelha | Consultar | 45 min',
  'Corte Degradê Navalhado | A partir de R$ 50,00 | 60 min',
  'Corte Degradê Navalhado + Barba | A partir de R$ 65,00 | 90 min',
  'Corte Degradê Navalhado + Barba + Sobrancelha | A partir de R$ 70,00 | 90 min',
  'Corte Degradê Navalhado + Freestyle | A partir de R$ 50,00 | 75 min',
  'Corte Degradê Navalhado + Freestyle + Barba | A partir de R$ 65,00 | 105 min',
  'Corte Degradê Navalhado + Freestyle + Sobrancelha | A partir de R$ 55,00 | 75 min',
  'Corte Degradê Navalhado + Sobrancelha | A partir de R$ 55,00 | 60 min',
  'Corte Fraldinha (1a3anos) | A partir de R$ 35,00 | 30 min',
  'Corte Simples | A partir de R$ 40,00 | 30 min',
  'Corte Simples + Barba | A partir de R$ 55,00 | 60 min',
  'Luzes | A partir de R$ 140,00 | 15 min',
  'Sobrancelha | A partir de R$ 10,00 | 15 min',
] as const
const LOGO = 'https://s3-sa-east-1.amazonaws.com/img-appbarber-appbeleza/gunzelbarber-r7r5/gunzelbarber-r7r5_5f99aebbdecb2.png'
const EQUIPE = [
  'Gustavo | Profissional | | https://img-appbarber-appbeleza.s3.amazonaws.com/gunzelbarber-r7r5%2F115071151724799236685',
  'Jonathan | Profissional | | https://s3-sa-east-1.amazonaws.com/appbeleza-appbarber/7944677-25072023124759.png',
  'Yuri | Profissional | | https://img-appbarber-appbeleza.s3.amazonaws.com/gunzelbarber-r7r5%2F24324261712599661629',
]
function c(tipo: ComponenteDoSite['tipo'], titulo: string, dados: Partial<ComponenteDoSite> = {}): ComponenteDoSite {
  return { ...criarComponente(tipo), titulo, exemplo: false, ...dados }
}
function s(titulo: string, ...componentes: ComponenteDoSite[]): SecaoDoSite {
  return { id: idNovo('secao'), titulo, visivel: true, componentes }
}
// Dados públicos consultados em 05/12/2026. Modelo de demonstração, sem criar reservas.
export function criarSiteGunzelBarber(): WebsiteDocument {
  const site = criarSite('servicos','barbearia','Gunzel Barber — demonstração')
  site.logo = LOGO
  site.legenda = 'Novo Hamburgo · RS'
  site.chamada = { texto: 'Consultar agenda oficial', link: AGENDA_GUNZEL }
  site.rodape = { esquerda: 'Gunzel Barber', direita: 'Demonstração não oficial · Prumo G3' }
  site.paginas[0].secoes = [
    s('Início', c('titulo','GUNZEL BARBER'), c('texto','Barba, cabelo e estilo',{texto:'Uma nova proposta de experiência digital para a Gunzel Barber, em Novo Hamburgo.'}), c('imagem','Marca Gunzel Barber',{midia:LOGO}), c('botao','Consultar agenda oficial',{link:AGENDA_GUNZEL}), c('texto','Demonstração não oficial',{texto:'Protótipo comercial do Prumo G3. Os agendamentos reais continuam no AppBarber; confira os valores antes de reservar.'})),
    s('Serviços e valores', c('catalogo','Catálogo de serviços',{itens:[...SERVICOS_GUNZEL]}), c('botao','Escolher horário no AppBarber',{link:AGENDA_GUNZEL})),
    s('Profissionais', c('equipe','Conheça a equipe',{itens:[...EQUIPE]}), c('botao','Consultar profissionais disponíveis',{link:AGENDA_GUNZEL})),
    s('Experiência', c('lista','Comodidades',{itens:['Wi-fi','Estacionamento','Acessibilidade','Atende crianças']}), c('indicadores','Avaliação pública',{itens:['5,0 | Nota exibida no AppBarber em 05/12/2026']})),
    s('Agendamentos e pagamento', c('texto','Agende seu atendimento',{texto:'Escolha o serviço e o profissional na agenda oficial. Os horários de funcionamento não foram informados na fonte.'}), c('botao','Agendar pelo sistema atual',{link:AGENDA_GUNZEL}), c('lista','Formas de pagamento informadas',{itens:['Dinheiro','Cartão de crédito','Cartão de débito']}), c('faq','Dúvidas',{itens:['O horário está confirmado neste site? | Não. Consulte a confirmação no AppBarber.','Os valores podem variar? | Sim, confira os valores e as condições na agenda oficial.','Como consultar fidelidade, produtos, pacotes e assinaturas? | Consulte diretamente a barbearia.']})),
    s('Localização e contato', c('mapa','Gunzel Barber',{texto:'Bairro Industrial, Novo Hamburgo/RS — confirme o endereço com a equipe.',subtitulo:'Horário não informado',link:'https://www.google.com/maps/search/?api=1&query=-29.72160721%2C-51.13916779'}), c('contato','Telefone: (51) 98627-9491',{link:'tel:+5551986279491'}), c('contato','Consultar pelo WhatsApp',{link:'https://wa.me/5551986279491'}), c('link','Instagram @gunzelbarber',{link:'https://www.instagram.com/gunzelbarber/'}), c('link','Página oficial de agendamento',{link:AGENDA_GUNZEL})),
  ]
  return site
}
