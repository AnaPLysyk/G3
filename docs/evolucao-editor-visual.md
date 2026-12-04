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

## Inspetor visual contextual — evolução de 04/12/2026

Referências verificadas:
- Wix Studio — Inspetor contextual: https://support.wix.com/pt/article/editor-do-wix-studio-usar-o-painel-inspetor
- Webflow — Variantes de componentes: https://help.webflow.com/hc/en-us/articles/51307110086547-Component-variants
- Framer — Seleção e edição de camadas: https://www.framer.com/academy/lessons/framer-fundamentals-interacting-with-layers
- Squarespace — Layouts de seção e responsividade: https://support.squarespace.com/hc/en-us/articles/46489938125965-Style-page-sections
- Elementor — Conteúdo, estilo e opções avançadas por widget: https://elementor.com/help/widget-settings-deep-dive-finding-and-using-advanced-options/

Implementação: InspetorVisual.tsx usa a mesma seleção da prévia e o mesmo documento editável; as abas mantêm o alvo. Miniaturas usam as cores e, quando disponíveis, as imagens do elemento. O renderizador compartilhado aplica variantes locais de cards, botões e layouts de cards com mídia. Grades aninhadas, equipe e planos recebem os formatos de lista, destaque e carrossel. O catálogo de seções exibe a mídia real quando houver; a aparência global apresenta amostras de estilos existentes. O documento de Studio foi atualizado para corrigir o contraste de cards na seção clara. Sites já gravados não são sobrescritos.

Limites: miniaturas são amostras, não screenshots exatos de cada variante; os controles de detalhe antigos continuam disponíveis. A matriz funcional de todos os tipos, layouts especiais e breakpoints ainda precisa ser completada. Próximas prioridades: grid assimétrico com spans, variantes de componentes reutilizáveis, propriedades por breakpoint, galeria de movimento e biblioteca de estilos por tipo com testes visuais. Nenhuma alteração em monetização.

## Grade Bento e ajustes responsivos por elemento — 04/12/2026

Revisão multidisciplinar do editor: UX/UI (controles contextuais), frontend (grade assimétrica e prévia por resolução), backend (contrato e limites), arquitetura (campos opcionais e renderizador compartilhado), acessibilidade (ordem DOM preservada, foco visível) e QA (edição, publicação e regressão). Revisão feita sob essas perspectivas, sem agentes externos independentes.

- Formato Bento para grades: quatro colunas em desktop, duas entre 601 e 1024 px, uma até 600 px. Filhos permitem ocupação de 1–4 colunas e 1–3 linhas; no celular os blocos voltam ao fluxo linear. Não utiliza grid-auto-flow dense.
- Largura e escala de texto opcionais por elemento em tablet e celular; o inspetor alterna a prévia para a resolução correspondente e permite restaurar os padrões. A escala de texto é apresentada para títulos, textos, links e botões. O desktop usa os controles existentes.
- Biblioteca com novo modelo Bento editorial e montagem recursiva de elementos aninhados com IDs novos. Studio usa o novo formato no modelo de demonstração, sem sobrescrever documentos existentes.
- Contrato OpenAPI atualizado com limites numéricos e formato adicional; não exige migração SQL, pois o documento já é persistido como JSON.
- Referências: https://help.webflow.com/hc/en-us/articles/33961365794451-Grid ; https://www.framer.com/academy/lessons/making-a-site-responsive-using-agents ; https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Grid_layout/Accessibility .
- Escopo ainda pendente: variantes sincronizadas, editor de animações em linha do tempo, cenas 3D, controles de grade por breakpoint mais completos, cobertura exaustiva por componente e acessibilidade com tecnologia assistiva real. Monetização não alterada.

## Estúdio de movimento contextual

Cada seção ou elemento selecionado permite escolher entrada suave, vertical, zoom, lateral esquerda/direita ou sem efeito; duração (200–1500 ms), atraso (0–1500 ms), intensidade (0–100) e curva natural, linear ou suavizada. A faixa de tempo representa atraso e duração de uma entrada, não uma linha do tempo multitrilhas. A reprodução usa o próprio elemento da prévia via Web Animations API, a mesma transformação e parâmetros CSS do renderer publicado. Cancelamento na troca de seleção, dispositivo ou aba; respeita movimento reduzido e a configuração global. O foco por teclado revela conteúdos imediatamente; o observador de entrada considera inclusive seções muito altas.

Os campos opcionais estão no contrato dos documentos de site e no OpenAPI; sites anteriores permanecem válidos, sem migração SQL. Não foram instaladas bibliotecas externas. Validação inclui alteração isolada, reprodução na prévia, persistência em publicação, entrada por rolagem e redução de movimento. Pendente: edição multitrilhas, scrub vinculado ao progresso da rolagem, composição de cenas e auditoria completa em navegadores e aparelhos reais.

## Workspace responsivo e biblioteca permanente

A prévia ocupa todo o espaço disponível, sem moldura decorativa ou barras sobre o conteúdo. A faixa inferior de ferramentas faz parte do layout, e o espaço da conta é calculado pela altura real da barra. Divisor lateral arrastável (teclado: setas; Enter recolhe), largura preferida local de 300–720 px limitada pela janela; alternância recolher/expandir sem perder o rascunho. Em telas estreitas, a organização é vertical. A dimensão dos aparelhos no iframe continua real; a escala só ajusta sua apresentação.

Conteúdo e Aparência têm abas compactas, bandeja permanente de inserção por categoria, miniaturas dos elementos e seções, setas de navegação e rolagem horizontal. A inserção rápida acrescenta o elemento à seção atual (ou cria uma seção), e a seleção pela lista localiza o alvo na prévia. A biblioteca antiga mantém busca e inserção dentro de recipientes. Variantes contextuais e entradas de movimento usam trilhos reutilizáveis. Modelos de seção compartilham a mesma função de montagem recursiva. A aba Assistente mantém sua área própria. Nenhuma alteração de documentos persistidos, API ou monetização. Pendentes: composição multitrilhas, componentes sincronizados, animação por progresso de rolagem, estúdio 3D, coleções dinâmicas e criação de layouts por IA; auditoria integral e desempenho.

## Composição de cenas e progresso da rolagem

A linha do tempo da seção apresenta todos os elementos, inclusive os aninhados, com faixas temporais e edição individual de efeito, atraso e duração. Gatilhos: elemento (entrada no viewport), seção (mesma origem temporal para as faixas vinculadas), rolagem (progresso reversível da entrada). A reprodução de cena na edição usa as animações reais dos elementos; faixas de rolagem são verificadas na prévia da publicação. Duração e atraso mantêm os limites anteriores. O modo de rolagem usa CSS scroll-driven animations quando suportado e a entrada temporal convencional como fallback. O foco continua revelando conteúdo; redução de movimento desativa os efeitos. Contrato OpenAPI atualizado. Testes cobrem a edição e publicação do Studio, sincronização de faixas, progresso intermediário e retorno por rolagem, e regressão das animações existentes. Não é ainda um editor de keyframes arbitrários nem uma linha do tempo que atravessa páginas. A auditoria em todos os motores de navegador permanece pendente.

## Componentes reutilizáveis vinculados

O inspetor permite inserir uma cópia vinculada de um elemento em outra seção ou página do mesmo site. Alterar conteúdo e acabamento de uma instância propaga a alteração às demais instâncias do grupo, dentro da mesma operação de histórico. Posição, largura, ocupação da grade, camada e parâmetros de entrada permanecem independentes. A duplicação convencional não cria vínculo. Desvincular preserva o conteúdo atual. O contrato inclui o identificador opcional do grupo no documento, sem migração SQL ou acesso entre sites. O escopo inicial são elementos sem filhos e sem conteúdo de exemplo: títulos, textos, imagens, GIFs, vídeos, botões, links, ícones, formas, divisores, produtos e projetos. Não é uma biblioteca global entre contas, não suporta grupos com árvores aninhadas, e alterações em lote conflitantes não são resolvidas por sobrescrita arbitrária. Testes unitários cobrem sincronização entre páginas, independência de layout, desvinculação e conflito.

## Canvas integral, biblioteca aberta e seleção direta de camadas

Conteúdo apresenta categorias abertas em trilhos horizontais, sem formulários de texto no painel. A edição de títulos e textos ocorre no canvas; configurações específicas permanecem disponíveis em uma janela contextual. O destino de inserção é indicado antes de adicionar elementos, inclusive em recipientes. Navegação por teclado, foco de edição e fechamento por Escape foram refinados. As barras de ferramentas flutuam sem reservar uma faixa inferior; a aba Assistente mantém seu layout.

Seleção de fundo e partículas: o clique em área livre do site abre o inspetor de fundo do site ou da seção. O clique sobre um pixel desenhado pelas partículas seleciona a camada decorativa, sem capturar eventos sobre componentes e controles interativos. A lista Camadas oferece acesso explícito quando o alvo está sobreposto ou transparente. As partículas aceitam seis formas predefinidas, distribuição livre/lateral/central, transparência, tamanho, quantidade, velocidade e interação. O formato metálico anterior permanece o padrão. Campos opcionais foram incluídos no contrato OpenAPI. O renderer público continua sem captura de edição.

Limitações: não constitui uma árvore universal de todas as camadas especiais; cabeçalho, rodapé, efeitos de mídia contínua e importação de formas personalizadas ainda exigem evolução. As formas de alimentos são símbolos, não modelos 3D. Revisão externa tentada com Claude, Gemini, Copilot e Qoder, sem parecer por limitações de cota, cliente e CLI indisponível; revisão executada diretamente. Não houve alterações de monetização nem sobrescrita dos sites existentes.

## Busca e criação contextual

O campo Buscar ou criar da biblioteca filtra todos os tipos de componente e modelos de seção por nome, categoria e sinônimos, sem distinção de acentos ou maiúsculas. Também encontra os elementos e seções da página em edição e oferece atalhos para fundo, partículas e estúdio de movimento. O atalho em Aparência retorna à biblioteca com foco na busca. A consulta pode ser usada como nome de uma nova seção (com título editável) ou card; ambos usam as estruturas nativas e os limites existentes do documento. Não executa código arbitrário, não consulta a internet e não gera novos tipos por IA. Busca em outras páginas, importação de ativos e geração assistida de composições são evoluções posteriores.

## Canvas sem faixa, busca global e partícula importada (04/12/2026)

A área de trabalho do editor passa a ser preenchida de ponta a ponta. A escala do emulador veio para um módulo puro (`escala-do-quadro.ts`) sem o teto que deixava o quadro menor que o espaço disponível, e o CSS que reservava uma faixa de 62 px sob a prévia foi removido: as barras de ferramentas e os botões da conta flutuam sobre o canvas, sem reservar layout. O caso de regressão mede a altura útil real do quadro em computador, tablet e celular; com o teto antigo no lugar ele reproduce a sobra de 28 px, então o teste é sensível à falha e não só à presença do elemento.

A busca do editor deixou de depender da página aberta. `busca-global.ts` é um módulo puro que varre todas as páginas e devolve resultados endereçáveis por grupo — páginas, seções, elementos e camadas — com correspondência por nome, conteúdo (inclusive itens dentro de cardápio e de elementos aninhados), tipo e sinônimo. Escolher um resultado troca a página, seleciona o alvo, rola até ele dentro do quadro e abre o painel correspondente; camada leva direto à Aparência com os ajustes de fundo ou de partículas daquela seção ou do site, e o estúdio de movimento continua um atalho da mesma busca. A interface é consequência do formato do resultado: `DestinoDeBusca` é um endereço estruturado, que uma geração por IA pode produzir e o editor consumir sem caminho adicional. Biblioteca em seis casos, incluindo celular.

Partículas personalizadas: a forma 'imagem' usa a imagem que a pessoa importa — PNG, WebP ou SVG — como partícula do site inteiro ou de uma camada, com quantidade, tamanho, transparência, velocidade, rotação e reação ao cursor (atração, repulsão, raio e força). O arquivo é limitado antes de decodificar, reduzido a 256 px de lado e guardado como data: dentro do documento do site, então nada é buscado de fora e o canvas do hit-test por pixel continua limpo. SVG não é confiável como armazenamento: passa por um portão de texto (rejeita script, manipuladores de evento, referências externas, DOCTYPE, entidades, foreignObject e CSS importado), é limpo no DOM e convertido em PNG — o documento nunca guarda SVG. O backend valida forma, padrão do data:, tamanho e rotação, e o round-trip do documento é testado no schema registrado no Fastify. O desenho preserva a proporção original e gira em torno do próprio centro; se a imagem falhar, o campo fica vazio em vez de quebrar o quadro, e os manipuladores de carregamento são liberados na desmontagem. Seis casos de ponta a ponta, incluindo celular.

Pendentes para a próxima rodada: biblioteca de componentes próprios com nome, reuso em outros sites, duplicação e edição da entrada (o vínculo atual só opera dentro de um mesmo site); auditoria de importação em aparelhos reais; e a geração de componentes e layouts por IA sobre o endereço de busca. Nenhum teste foi removido ou enfraquecido, e não houve alteração de monetização nem de sites publicados.

## Seleção múltipla, área de transferência e preferências por projeto

A superfície do editor permite selecionar todos os elementos visíveis da página com Ctrl/Cmd+A ou pelo controle flutuante; Shift/Ctrl/Cmd+clique alterna elementos individuais, evitando capturar a digitação em campos. Copiar e colar componentes usa cópias independentes com novos IDs em toda a árvore, sem duplicar filhos quando o pai também foi selecionado. O texto simples colado no canvas cria um componente de texto. A área de transferência estruturada existe apenas na instância do projeto e pode ser reutilizada em suas páginas. O lote pode ser movido para outra seção; no computador, a alça de arraste e as setas deslocam todos os itens juntos, com limites comuns e uma operação de histórico. Não é ainda um grupo persistente, nem seleção retangular, nem importação de HTML ou imagens pela área de transferência. A colagem exige uma seção existente.

A aba, o perfil de dispositivo, a largura e o recolhimento do painel são preferências locais por endereço do site, sem herança global. O rascunho e o histórico são separados por montagem do editor. O protótipo do Assistente mantém as chaves lógicas do contrato do servidor, mas usa namespaces locais por endereço e modo de edição/visita; não lê nem limpa o cache legado global de outro projeto. Sessão e tema geral permanecem compartilhados intencionalmente. Foram aprovados 5 testes unitários da seleção, 2 unitários do armazenamento, 7 verificações anteriores da ponte e do protótipo, build frontend e 9 E2E selecionados (3 de seleção/preferências, 6 de canvas). A configuração completa do Assistente por dois projetos, em sessões autenticadas reais, ainda precisa ser validada ponta a ponta. Produção não liberada.

## Edição direta de regiões, imagens, seleção retangular e grupos

O renderizador comum permite editar o nome do site, a legenda da marca, texto da chamada, rótulos do menu de seções, textos esquerdo/direito do rodapé e lema/complemento/aviso da loja diretamente na prévia. O nome continua compartilhado entre cabeçalho e rodapé por definição do documento. As áreas de cabeçalho e rodapé abrem os controles de aparência correspondentes; textos e links continuam acessíveis sem capturar a digitação. Imagens e logotipos animados são selecionáveis e recebem controles de tamanho e adição de outra imagem; em galeria/carrossel, a adição pertence à lista de fotos. A colagem de arquivos de imagem no canvas utiliza o importador existente, com limites e validação de formato. Não há importação arbitrária de HTML.

Seleção retangular ativada pelo botão da barra flutuante: interseção com as caixas reais de componentes. Agrupar/desagrupar grava grupoEdicao no documento, expande a seleção ao clicar em membro e não modifica a árvore nem o layout público. As cópias são independentes, sem o vínculo de agrupamento anterior. OpenAPI atualizado. Referências avaliadas: https://github.com/daybrush/selecto, https://github.com/daybrush/moveable, https://github.com/puckeditor/puck, https://github.com/prevwong/craft.js. Sem dependência nova, conforme AGENTS.md. Validação local: 368/368 testes unitários, 12/12 E2E selecionados, build frontend e contrato OpenAPI aprovados. Ainda requer regressão integral após integrar com origin/dev, persistência de grupos em API real, auditoria de todos os tipos de componentes e modelos e validação no Render. A estrutura de cabeçalho/rodapé permanece global por site, sem editor de layout livre exclusivo para essas regiões.

## Biblioteca ampliada — inventário e inserção múltipla

Mapeamento reproduzível em `gerar-inventario-editor.mts` (executar com `node --import tsx gerar-inventario-editor.mts`): 66 modelos/segmentos, 314 seções, 641 ocorrências de elementos, 38 tipos nativos catalogados, nenhuma referência de receita ausente. O relatório `docs/inventario-modelos-editor.json` relaciona as ocorrências por fonte, página, seção, ordem, tipo e receita, incluindo elementos aninhados. As receitas genéricas eliminam mídias e conteúdo de marca, preservando a estrutura e estilos reutilizáveis. O cardápio mantém os IDs internos necessários à configuração.

A biblioteca ampliada oferece 47 receitas de elementos + 42 variantes adicionais, 49 receitas de seção + 12 composições adicionais e 51 estilos + 16 opções adicionais. Permanecem as 38 inserções nativas e as 27 seções prontas do catálogo original. A busca por origem, categoria e texto mantém a seleção e aceita quantidades diferentes do mesmo modelo, com inserção em uma operação de histórico. Limites existentes: 300 elementos por página (incluindo aninhados), 100 raízes por seção e 100 seções por página; o lote que excede esses limites é recusado integralmente. A biblioteca de aparência permite reaproveitar estilos no site, na seção ou no componente compatível, preservando conteúdo e coordenadas livres. As opções de uma mesma propriedade de estilo se substituem; propriedades independentes podem ser combinadas.

O carregamento de projetos salvos é explícito e usa somente a listagem autenticada dos sites da própria conta. A cópia selecionada recebe novos IDs e não altera o projeto de origem. A fonte atual também é pesquisável. Não foi feita uma leitura autenticada real de todos os sites do usuário nesta rodada. Validação local: build frontend PASS; 6/6 unitários específicos e 3/3 E2E selecionados PASS. Permanece pendente a regressão integral, teste autenticado real de importação entre sites, integração com origin/dev e homologação no Render. Aviso de tamanho do bundle continua presente. Nenhuma mudança de produção ou monetização.
## Gamificação — primeira etapa

A biblioteca inclui o elemento Missões e conquistas, pesquisável por gamificação, jogo, desafio, XP e recompensa. O conteúdo da jornada é editável no canvas; quantidade de missões pode ser alterada no painel contextual. Cada missão usa Nome | pontos inteiros de 1 a 1000; itens inválidos não pontuam. O visitante pode concluir cada missão uma vez, acompanhar XP e progresso, desbloquear a conquista ao concluir todas e reiniciar. O progresso é local ao componente montado: não é persistido entre recargas/páginas, não é ranking confiável e não deve ser usado como crédito, cupom ou benefício financeiro. Ações são autodeclaradas; validação de tarefas, regras entre componentes, persistência no servidor e jogos 2D/3D ainda são etapas posteriores. Nenhuma biblioteca externa, mudança de monetização ou migration SQL.

## Partículas e fragmentos ampliados e alinhamento em lote

A aparência de site e seção usa o nome Partículas e fragmentos. O catálogo compartilhado oferece 46 formas, em seis categorias, com busca por nome e categoria, escolha individual ou mistura de até 12 formas, incluindo uma imagem personalizada. As formas geométricas usam desenho vetorial em Canvas 2D; outros símbolos usam glifos, cuja aparência varia conforme o navegador e as fontes instaladas. O importador recebe PNG, WebP, JPEG e SVG (SVG e JPEG convertidos em raster PNG), mantendo proporção, limite de arquivo e validação. O editor também oferece até 50 imagens raster incorporadas no documento atual; URLs externas não são importadas diretamente. A opção de pequenos recortes desenha partes de uma grade 3x3 da imagem em vez de repetir sempre a imagem inteira. As configurações persistem em fragmentos.formas e fragmentos.recorteImagem, com compatibilidade para a forma antiga. O contrato OpenAPI valida as 46 formas e limita a mistura. Receitas genéricas de estilo não transportam imagens de terceiros.

O alinhamento em lote usa as caixas visuais medidas na prévia do computador, para elementos selecionados da mesma seção. Oferece seis alinhamentos por bordas e centros e distribuição horizontal/vertical com espaçamento igual para três ou mais itens; recusa falta de espaço e deslocamentos acima dos limites existentes. A operação usa o histórico único e é desfeita de uma vez. Não é um sistema de guias inteligentes nem um editor de posicionamento específico para tablet/celular. Validação: 42 testes unitários de partículas/contrato e 3 de alinhamento aprovados; 11 cenários de partículas e marca aprovados após reteste de um seletor da mensagem atualizada, mais 1 E2E de alinhamento aprovado. Build frontend/backend e OpenAPI aprovados. A regressão integral do GitHub continua pendente. Nenhuma mudança de produção ou monetização.
