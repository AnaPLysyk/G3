/* Modelos de site da primeira entrada: cada tipo traz seções e textos iniciais
   próprios, aplicados pelo restore do editor e vistos pelo visitante publicado. */
window.__ordemModelosDeSite = ['portfolio', 'produto', 'cardapio', 'apresentacao', 'projeto'];
window.__modelosDeSite = {
  portfolio: {
    rotulo: 'Portfólio',
    descricao: 'Sua trajetória, projetos e competências em uma página.',
    hero: {
      kicker: 'Seu espaço na internet',
      welcome: 'Comece a criar seu site.',
      intro1: 'Use o editor para adicionar seu conteúdo.',
      intro2: 'Personalize textos, imagens, cores e seções.',
    },
    secoes: { sobre: 'Sobre', competencias: 'Competências', projetos: 'Projetos', experiencia: 'Experiência', contato: 'Contato' },
    accent: '#6ea8ff',
  },
  produto: {
    rotulo: 'Produto',
    descricao: 'Landing page para apresentar ou vender um produto.',
    hero: {
      kicker: 'Seu produto na internet',
      welcome: 'Apresente seu produto.',
      intro1: 'Descreva o problema que ele resolve.',
      intro2: 'Mostre recursos, planos e provas sociais.',
    },
    secoes: { sobre: 'O produto', competencias: 'Recursos', projetos: 'Planos e preços', experiencia: 'Depoimentos', contato: 'Comprar e contato' },
    accent: '#48d597',
  },
  cardapio: {
    rotulo: 'Cardápio',
    descricao: 'Menu digital para restaurantes, cafés e delivery.',
    hero: {
      kicker: 'Seu cardápio na internet',
      welcome: 'Monte seu cardápio.',
      intro1: 'Organize categorias, itens e preços.',
      intro2: 'Atualize promoções e horários quando quiser.',
    },
    secoes: { sobre: 'Sobre a casa', competencias: 'Categorias', projetos: 'Itens do cardápio', experiencia: 'Promoções e horários', contato: 'Pedidos e delivery' },
    accent: '#ff8a5c',
  },
  apresentacao: {
    rotulo: 'Apresentação',
    descricao: 'Uma página para se apresentar em eventos e reuniões.',
    hero: {
      kicker: 'Sua apresentação na internet',
      welcome: 'Apresente-se em uma página.',
      intro1: 'Resumo, habilidades e trabalhos em um lugar só.',
      intro2: 'Compartilhe o link em vez de anexos.',
    },
    secoes: { sobre: 'Resumo', competencias: 'Habilidades', projetos: 'Trabalhos', experiencia: 'Trajetória', contato: 'Contato' },
    accent: '#b78cff',
  },
  projeto: {
    rotulo: 'Projeto',
    descricao: 'Página de um projeto open-source ou pessoal.',
    hero: {
      kicker: 'Seu projeto na internet',
      welcome: 'Documente seu projeto.',
      intro1: 'Explique o que ele faz e como começar.',
      intro2: 'Mostre entregas, versões e como contribuir.',
    },
    secoes: { sobre: 'O projeto', competencias: 'Tecnologias', projetos: 'Entregas', experiencia: 'Versões e roadmap', contato: 'Contribuir e contato' },
    accent: '#5cc8ff',
  },
};