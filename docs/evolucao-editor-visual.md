# Evolução do editor visual — Prumo G3

## Pesquisa e decisões
- Webflow: componentes, variantes e breakpoints — https://help.webflow.com/hc/en-us/articles/33961303934611-Components-overview
- Framer: composição e efeitos visuais — https://www.framer.com/design/
- Wix Studio: inspetor contextual — https://support.wix.com/en/article/studio-editor-using-the-inspector-panel
- Puck: catálogo declarativo em React — https://github.com/puckeditor/puck
- Motion: animações e gestos — https://motion.dev/docs/react
- GSAP ScrollTrigger: animação por rolagem — https://gsap.com/docs/v3/Plugins/ScrollTrigger/
- React Three Fiber: renderização 3D em React — https://github.com/pmndrs/react-three-fiber
- Storybook: testes de componentes, interação, acessibilidade e visual — https://storybook.js.org/docs/writing-tests
- LinkedIn: síntese de tendências de design — https://www.linkedin.com/top-content/design/graphic-design-trends-analysis/web-design-innovations/

A arquitetura nativa do Prumo é preservada: um documento de site, editor e renderizador público. Não há novas dependências externas nesta entrega. Bibliotecas pesquisadas são candidatas, não funcionalidades já instaladas. A adoção depende de licença compatível com SaaS de criação de sites, análise de tamanho, segurança, acessibilidade e desempenho.

## Entrega Studio
Administradora: Meus sites > Prumo G3 Studio (demonstração). Cria um novo rascunho independente com sete seções e quinze fluxos editáveis. A publicação usa o mesmo fluxo de qualquer site; nenhum site anterior é sobrescrito. O assistente usa o motor de respostas e decisões existente, sem afirmar preços ou aprovar pagamentos.

O modelo canônico fica em frontend/telas/editor/modelo-prumo-g3.ts. Para regenerar o documento da API: npx tsx backend/site-publico/banco/gerar-modelo-studio.ts. O JSON gerado não contém dados de clientes.

A biblioteca passa a contar com 26 modelos de seção, incluindo seis avançados: demonstração de produto, comparativo, estudo de caso, galeria editorial, formulário de contato e painel de dados.

## Próximas lacunas a validar e implementar
1. Layout: grid avançado (bento, spans por item), empilhamento flexível, espaçamento e alinhamento independentes por breakpoint.
2. Reutilização: componentes e variantes sincronizáveis, tokens de design e biblioteca de mídia.
3. Interação: animação em linha do tempo e por rolagem, estados de hover/foco, abas e modais acessíveis, cenas 3D com fallback.
4. Dados: coleções dinâmicas, filtros, pesquisa, conteúdo repetível, integrações seguras. Não prometer CMS ou pagamentos automáticos antes da implementação.
5. QA: matriz por tipo, configuração e variante — inclusão, alteração, duplicação, remoção, persistência, prévia e publicação, navegação teclado, contraste, redução de movimento, viewport, desempenho e isolamento de contas. Testes de presença não demonstram todas as interações. Manter Playwright; avaliar Storybook local sem depender de serviço pago.
6. Reconstrução integral do Açaí, do portfólio e do G3 a partir do editor de conta comum, com comparação visual e funcional. Não considerar a equivalência comprovada até concluir essa matriz.

Monetização não integra esta entrega.
