import { useEffect, useState, type ReactNode } from 'react'
import { api } from '../login/sessao'
import './institucional.css'

// Páginas que qualquer pessoa vê sem entrar: planos e preços, Termos de uso e Política de privacidade.
// O texto jurídico é um modelo de partida e deve ser revisado por quem responde juridicamente pelo serviço.

interface PlanoPublico {
  id: string
  nome: string
  descricao: string
  valorCentavos: number
  periodicidade: 'mensal' | 'anual'
  limiteSitesPublicados: number
  valorCriacaoCentavos: number
  servicosInclusos: string[]
}

const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function Moldura({ titulo, children }: { titulo: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${titulo} | Prumo`
  }, [titulo])

  return (
    <div className="institucional" data-tema={window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro'}>
      <header className="institucional__topo">
        <a className="institucional__marca" href="/">Prumo</a>
        <nav aria-label="Páginas do Prumo">
          <a href="/planos">Planos</a>
          <a href="/exemplos">Exemplos de sites</a>
          <a href="/?criar=conta">Criar conta</a>
        </nav>
      </header>
      <main className="institucional__conteudo">{children}</main>
      <footer className="institucional__rodape">
        <span>Prumo · Desenvolvido pela G3</span>
        <a href="/termos">Termos de uso</a>
        <a href="/privacidade">Política de privacidade</a>
      </footer>
    </div>
  )
}

export function PaginaDePlanos() {
  const [planos, setPlanos] = useState<PlanoPublico[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    fetch(api('/planos'))
      .then((resposta) => (resposta.ok ? resposta.json() : Promise.reject(new Error('falha'))))
      .then((lista: PlanoPublico[]) => setPlanos(lista))
      .catch(() => setErro(true))
  }, [])

  return (
    <Moldura titulo="Planos">
      <h1>Planos e preços</h1>
      <p className="institucional__sub">Teste grátis por 30 dias a partir da primeira publicação. Cobrança por Pix.</p>
      {erro && <p className="institucional__aviso">Não conseguimos carregar os planos agora. Tente de novo em instantes.</p>}
      {!erro && !planos && <p className="institucional__aviso">Carregando planos…</p>}
      {planos && planos.length === 0 && <p className="institucional__aviso">Os planos pagos ainda não foram publicados. Crie sua conta e comece o período gratuito.</p>}
      {planos && planos.length > 0 && (
        <div className="institucional__planos">
          {planos.map((plano) => (
            <article key={plano.id} className="institucional__plano">
              <h2>{plano.nome}</h2>
              <p className="institucional__preco">{reais(plano.valorCentavos)} <small>/ {plano.periodicidade === 'anual' ? 'ano' : 'mês'}</small></p>
              <p>{plano.descricao}</p>
              <ul>
                <li>{plano.limiteSitesPublicados === 1 ? '1 site publicado' : `${plano.limiteSitesPublicados} sites publicados`}</li>
                {plano.servicosInclusos.map((servico) => <li key={servico}>{servico}</li>)}
                {plano.valorCriacaoCentavos > 0 && <li>Criação inicial pela equipe: {reais(plano.valorCriacaoCentavos)} (cobrada à parte)</li>}
              </ul>
              <a className="institucional__botao" href="/?criar=conta">Começar grátis</a>
            </article>
          ))}
        </div>
      )}
      <p className="institucional__sub">Ao criar a conta você concorda com os <a href="/termos">Termos de uso</a> e a <a href="/privacidade">Política de privacidade</a>.</p>
    </Moldura>
  )
}

export function PaginaDeTermos() {
  return (
    <Moldura titulo="Termos de uso">
      <h1>Termos de uso</h1>
      <p className="institucional__sub">Última atualização: dezembro de 2026.</p>
      <h2>1. O serviço</h2>
      <p>O Prumo, desenvolvido pela G3, permite criar, editar e publicar sites e um assistente de atendimento para eles. Cada conta tem seus próprios dados e endereço público.</p>
      <h2>2. Conta</h2>
      <p>Você é responsável pelas informações da conta, pela senha e por tudo que for feito com ela. Informe dados verdadeiros e avise-nos se suspeitar de uso indevido.</p>
      <h2>3. Conteúdo publicado</h2>
      <p>O conteúdo dos sites é de responsabilidade de quem o publica. Você declara ter direito de usar textos, imagens e marcas que publicar. Não é permitido publicar conteúdo ilegal, que viole direitos de terceiros, enganoso, de golpe ou que ataque pessoas. Sites que violem estes termos podem ser suspensos.</p>
      <h2>4. Período gratuito, planos e pagamento</h2>
      <p>O período gratuito dura 30 dias a partir da primeira publicação. Depois dele, manter sites publicados exige um plano pago. O pagamento é feito por Pix e a assinatura é ativada após a confirmação do pagamento pela equipe. Valores, limites e serviços inclusos estão na página de planos e podem mudar para novas contratações; o contrato em vigor não muda no meio do período.</p>
      <h2>5. Cancelamento e suspensão</h2>
      <p>Você pode cancelar a assinatura quando quiser; o acesso segue até o fim do período já pago. Contas com pagamento vencido ou que descumpram estes termos podem ter os sites tirados do ar até a regularização.</p>
      <h2>6. Assistente</h2>
      <p>O assistente responde com base nas informações e fluxos cadastrados por quem criou o site. As respostas não substituem orientação profissional e quem publica o site responde pelo que configurou.</p>
      <h2>7. Disponibilidade</h2>
      <p>Trabalhamos para manter o serviço no ar, mas ele pode ficar indisponível por manutenção ou falhas, sem garantia de funcionamento ininterrupto.</p>
      <h2>8. Mudanças e contato</h2>
      <p>Podemos atualizar estes termos; mudanças relevantes serão avisadas pelo Prumo ou por e-mail. Dúvidas e pedidos podem ser enviados pelo canal de suporte indicado na sua conta.</p>
    </Moldura>
  )
}

export function PaginaDePrivacidade() {
  return (
    <Moldura titulo="Política de privacidade">
      <h1>Política de privacidade</h1>
      <p className="institucional__sub">Última atualização: dezembro de 2026. Segue a Lei Geral de Proteção de Dados (LGPD).</p>
      <h2>1. Quais dados coletamos</h2>
      <p>Nome, e-mail e senha (guardada de forma protegida) para criar a conta; o conteúdo dos seus sites; dados de assinatura e pagamento (plano, valores, datas e referência do Pix, sem número de cartão); e registros técnicos de acesso e segurança.</p>
      <h2>2. Para que usamos</h2>
      <p>Para criar e manter sua conta, publicar seus sites, cobrar a assinatura, enviar e-mails do serviço (confirmação de cadastro, códigos de acesso, avisos de pagamento e vencimento) e proteger a plataforma contra abuso.</p>
      <h2>3. Visitantes dos seus sites</h2>
      <p>Perguntas feitas ao assistente de um site são enviadas ao Prumo para gerar a resposta. Quem publica o site é responsável por informar seus visitantes sobre o uso dos dados que coletar por pedidos ou contatos.</p>
      <h2>4. Compartilhamento</h2>
      <p>Não vendemos seus dados. Usamos fornecedores para operar o serviço: hospedagem, banco de dados e envio de e-mails. Se você entrar com Google, recebemos nome e e-mail da sua conta Google.</p>
      <h2>5. Seus direitos</h2>
      <p>Você pode pedir acesso, correção ou exclusão dos seus dados, e a portabilidade, pelo canal de suporte indicado na sua conta. Alguns dados de cobrança podem ser mantidos pelo prazo exigido em lei.</p>
      <h2>6. Segurança e retenção</h2>
      <p>Usamos conexão segura e controles de acesso. Mantemos os dados enquanto a conta existir e pelo tempo necessário para cumprir obrigações legais.</p>
      <h2>7. Mudanças</h2>
      <p>Podemos atualizar esta política; a data no topo mostra a versão em vigor.</p>
    </Moldura>
  )
}
