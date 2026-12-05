import type { WebsiteDocument } from '../../compartilhado/modelo-site'

// Modelo de barbearia demonstrativa. A agenda é um componente editável.
const modelo: WebsiteDocument = {
  "versao": 1,
  "nome": "NAVALHA 27",
  "tipo": "servicos",
  "segmento": "Barbearia",
  "paginas": [
    {
      "id": "pagina-inicial",
      "titulo": "Início",
      "slug": "/",
      "inicial": true,
      "noMenu": true,
      "secoes": [
        {
          "id": "navalha-inicio",
          "titulo": "Início",
          "visivel": true,
          "noMenu": true,
          "componentes": [
            {
              "id": "navalha-marca",
              "tipo": "titulo",
              "titulo": "ESTILO É IDENTIDADE.",
              "texto": "",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false,
              "estilo": {
                "tamanhoDoTexto": 175
              }
            },
            {
              "id": "navalha-intro",
              "tipo": "texto",
              "titulo": "Corte preciso, barba alinhada e um momento só seu.",
              "texto": "",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false
            },
            {
              "id": "navalha-cta",
              "tipo": "botao",
              "titulo": "RESERVE SEU HORÁRIO",
              "texto": "",
              "link": "#navalha-agenda",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false
            }
          ],
          "estilo": {
            "tipoDeFundo": "imagem",
            "corDeFundo": "#111110",
            "corDosTitulos": "#ffffff",
            "corDoTexto": "#fff9ee",
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "disposicao": "vitrine",
            "imagemDeFundo": "https://images.pexels.com/photos/7518731/pexels-photo-7518731.jpeg?auto=compress&cs=tinysrgb&w=1600",
            "corSobreposta": "#111110",
            "opacidadeSobreposta": 0.66,
            "alturaMinima": 560
          }
        },
        {
          "id": "navalha-servicos",
          "titulo": "Serviços",
          "visivel": true,
          "noMenu": true,
          "componentes": [
            {
              "id": "navalha-titulo",
              "tipo": "titulo",
              "titulo": "O SEU PRÓXIMO CORTE",
              "texto": "",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false
            },
            {
              "id": "navalha-grade",
              "tipo": "grade",
              "titulo": "",
              "texto": "",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false,
              "formato": "grade",
              "filhos": [
                {
                  "id": "navalha-corte",
                  "tipo": "produto",
                  "titulo": "Corte clássico",
                  "texto": "Acabamento preciso e personalidade.",
                  "link": "#navalha-agenda",
                  "midia": "https://images.pexels.com/photos/18297792/pexels-photo-18297792.jpeg?auto=compress&cs=tinysrgb&w=800",
                  "preco": "",
                  "itens": [],
                  "exemplo": false
                },
                {
                  "id": "navalha-degrade",
                  "tipo": "produto",
                  "titulo": "Corte degradê",
                  "texto": "Estilo e técnica em cada detalhe.",
                  "link": "#navalha-agenda",
                  "midia": "https://images.pexels.com/photos/19050581/pexels-photo-19050581.jpeg?auto=compress&cs=tinysrgb&w=800",
                  "preco": "",
                  "itens": [],
                  "exemplo": false
                },
                {
                  "id": "navalha-barba",
                  "tipo": "produto",
                  "titulo": "Barba completa",
                  "texto": "Cuidado e definição.",
                  "link": "#navalha-agenda",
                  "midia": "https://images.pexels.com/photos/7518742/pexels-photo-7518742.jpeg?auto=compress&cs=tinysrgb&w=800",
                  "preco": "",
                  "itens": [],
                  "exemplo": false
                },
                {
                  "id": "navalha-combo",
                  "tipo": "produto",
                  "titulo": "Corte + barba",
                  "texto": "Uma experiência completa.",
                  "link": "#navalha-agenda",
                  "midia": "https://images.pexels.com/photos/7518739/pexels-photo-7518739.jpeg?auto=compress&cs=tinysrgb&w=800",
                  "preco": "",
                  "itens": [],
                  "exemplo": false
                }
              ]
            }
          ],
          "estilo": {
            "tipoDeFundo": "solido",
            "corDeFundo": "#111110",
            "corDosTitulos": "#fff9ee",
            "corDoTexto": "#e6ded1",
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "disposicao": "vitrine"
          }
        },
        {
          "id": "navalha-agenda",
          "titulo": "Agendamento",
          "visivel": true,
          "noMenu": true,
          "componentes": [
            {
              "id": "navalha-agenda-titulo",
              "tipo": "titulo",
              "titulo": "SEU HORÁRIO, SEM COMPLICAÇÃO",
              "texto": "",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false
            },
            {
              "id": "navalha-reserva",
              "tipo": "formulario",
              "titulo": "Escolha seu atendimento",
              "texto": "Selecione o serviço, profissional e horário. Experimente a confirmação e o cancelamento nesta agenda de exemplo.",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false,
              "agendamento": {
                "demonstrativo": true,
                "abertura": "09:00",
                "fechamento": "19:00",
                "dias": [
                  1,
                  2,
                  3,
                  4,
                  5,
                  6
                ],
                "intervalo": 30,
                "servicos": [
                  {
                    "id": "corte",
                    "nome": "Corte clássico",
                    "precoCentavos": 4500,
                    "duracao": 30
                  },
                  {
                    "id": "degrade",
                    "nome": "Corte degradê",
                    "precoCentavos": 5500,
                    "duracao": 45
                  },
                  {
                    "id": "barba",
                    "nome": "Barba completa",
                    "precoCentavos": 3500,
                    "duracao": 30
                  },
                  {
                    "id": "combo",
                    "nome": "Corte + barba",
                    "precoCentavos": 7500,
                    "duracao": 60
                  }
                ],
                "profissionais": [
                  {
                    "id": "leo",
                    "nome": "Léo"
                  },
                  {
                    "id": "rafa",
                    "nome": "Rafael"
                  }
                ]
              }
            }
          ],
          "estilo": {
            "tipoDeFundo": "solido",
            "corDeFundo": "#111110",
            "corDosTitulos": "#fff9ee",
            "corDoTexto": "#e6ded1",
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "disposicao": "vitrine"
          }
        },
        {
          "id": "navalha-equipe",
          "titulo": "A barbearia",
          "visivel": true,
          "noMenu": true,
          "componentes": [
            {
              "id": "navalha-equipe-titulo",
              "tipo": "titulo",
              "titulo": "TRADIÇÃO COM ATITUDE",
              "texto": "",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false
            },
            {
              "id": "navalha-foto",
              "tipo": "imagem",
              "titulo": "O ambiente",
              "texto": "",
              "link": "",
              "midia": "https://images.pexels.com/photos/1813272/pexels-photo-1813272.jpeg?auto=compress&cs=tinysrgb&w=1200",
              "preco": "",
              "itens": [],
              "exemplo": false,
              "alt": "Interior de uma barbearia com atendimento em andamento"
            },
            {
              "id": "navalha-equipe-texto",
              "tipo": "texto",
              "titulo": "Segunda a sábado, das 9h às 19h. Escolha Léo ou Rafael na agenda demonstrativa.",
              "texto": "",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [],
              "exemplo": false
            }
          ],
          "estilo": {
            "tipoDeFundo": "solido",
            "corDeFundo": "#111110",
            "corDosTitulos": "#fff9ee",
            "corDoTexto": "#e6ded1",
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "disposicao": "vitrine"
          }
        },
        {
          "id": "navalha-faq",
          "titulo": "Informações",
          "visivel": true,
          "noMenu": true,
          "componentes": [
            {
              "id": "navalha-perguntas",
              "tipo": "faq",
              "titulo": "Perguntas frequentes",
              "texto": "",
              "link": "",
              "midia": "",
              "preco": "",
              "itens": [
                "Preciso reservar? | Escolha um horário disponível e simule a solicitação.",
                "Como recebo confirmação? | A demonstração exibe avisos no próprio site. Nenhuma mensagem automática é enviada.",
                "Posso cancelar? | Sim. Na demonstração o horário volta a ficar disponível.",
                "É uma barbearia real? | Não. Este é um exemplo do Prumo G3; valores, profissionais e horários são fictícios."
              ],
              "exemplo": false
            }
          ],
          "estilo": {
            "tipoDeFundo": "solido",
            "corDeFundo": "#111110",
            "corDosTitulos": "#fff9ee",
            "corDoTexto": "#e6ded1",
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "disposicao": "vitrine"
          }
        }
      ]
    }
  ],
  "aparencia": {
    "posicaoDoFundo": "centro", "ajusteDoFundo": "cobrir", "anguloDoDegrade": 135, "sobreposicao": "uniforme", "corFinalDaSobreposicao": "#000000",
    "tipoDeFundo": "solido",
    "corDeFundo": "#111110",
    "imagemDeFundo": "",
    "corSobreposta": "#000000",
    "opacidadeSobreposta": 0,
    "corDoTexto": "#e6ded1",
    "corDosTitulos": "#fff9ee",
    "corDeDestaque": "#d5ad75",
    "inicioDoDegrade": "#ffffff",
    "fimDoDegrade": "#e9edf0",
    "fonte": "helvetica",
    "larguraMaxima": 1440,
    "espacamento": 24,
    "colunasCelular": 1,
    "colunasTablet": 2,
    "colunasComputador": 3,
    "raioDaBorda": 8,
    "movimento": "suave",
    "corDoBotao": "#d5ad75",
    "corDoLink": "#e1bf8a",
    "corDoCard": "#201e1b",
    "corDaBorda": "#554b3e",
    "larguraDaPagina": "total",
    "estruturaDoSite": "padrao",
    "composicao": "minimalista",
    "fonteDosTitulos": "condensada",
    "varianteDoCabecalho": "solido",
    "sombra": "nenhuma"
  },
  "legenda": "BARBEARIA CONTEMPORÂNEA",
  "chamada": {
    "texto": "Agendar horário",
    "link": "#navalha-agenda"
  },
  "rodape": {
    "esquerda": "NAVALHA 27 · Estilo é identidade.",
    "direita": "Site demonstrativo do Prumo G3 · Fotografias ilustrativas Pexels"
  }
}

export const criarSiteNavalha27 = (): WebsiteDocument => structuredClone(modelo)
