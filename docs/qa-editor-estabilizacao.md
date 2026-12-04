# G3 — estabilização do editor (04/12/2026)

## Gate e evidências

- CI 47393394577 (25f54d0): 76 E2E FAIL, 77 PASS, 5 skipped, 7 não executados.
- CI 47396808026 (43c9e3b): 77 E2E FAIL, 77 PASS, 5 skipped, 7 não executados; 322 unitários PASS; build, API e OpenAPI PASS.
- CI 47403178599 (5c31521): build, API, OpenAPI e unitários PASS; E2E em execução na última consulta.
- Local: busca global 6/6 PASS; escala do quadro 4/4 PASS. Não confundir estes resultados com a regressão integral.
- Produção: NO-GO. Nenhum teste deve ser removido, ignorado artificialmente ou ter assertivas enfraquecidas.

## P0 — coordenação e regressão

1. Integração Git: após terminar e testar as alterações locais, registrar os commits, verificar a divergência com origin/dev, integrar os dois commits remotos de gamificação preservando o trabalho local e resolver conflitos de CSS. Não usar reset destrutivo, force-push ou sobrescrever o trabalho de outro agente.
2. UX/frontend: restaurar a descoberta direta dos modelos completos e prontos em carrosséis da biblioteca para um site em branco. Manter edição de textos no canvas e configurações especiais contextuais.
3. QA: separar defeitos reais de seletores desatualizados (Modelos prontos, + Seção, + Elemento, grupos de Aparência). Atualizar os testes para a jornada real, preservando as verificações de negócio. Revalidar Comercial, administração, cardápio, WhatsApp, publicação, recuperação de rascunhos e fidelidade responsiva.
4. Gamificação: confirmar que editar o título preserva a configuração das missões; publicar, abrir como visitante, concluir cada missão uma única vez e reiniciar. Pontuação local não é benefício financeiro nem ranking confiável.

## P1 — busca, canvas e partículas importadas

- Busca global: selecionar resultado de outra página, inclusive elemento aninhado e camada; testar nomes, conteúdo de cardápio, sinônimos, foco, rolagem, estados vazios e páginas ocultas. Não pesquisar dados de outros sites/contas.
- Canvas: medir a geometria em computador, tablet e celular; verificar ausência de faixa inferior tanto em edição como em prévia. Não distorcer o viewport emulado para preencher espaço.
- Partículas: garantir compatibilidade dos documentos antigos, rotação, transparência, distribuição, seleção por pixel, remoção, persistência e publicação.
- Segurança de importação: preferir converter SVG em PNG antes de persistir (não confiar em regex/validação do navegador); limitar tamanho do arquivo de entrada antes da decodificação e tamanho do data URL final, incluindo a sobrecarga de base64. Validar formatos, dados e limites no backend, sem confiar no frontend; impedir URLs externas e conteúdo ativo. Testar arquivo corrompido, tamanho excedido, SVG com referências externas, payload enviado diretamente à API, falha de carregamento e fallback sem imagem. Preservar proporção da imagem e limpar handlers de carregamento ao desmontar.
- Swagger: contrato coerente com forma imagem, rotação e limites; testar round-trip real do documento salvo e publicado.

## P2 — somente após estabilização

Biblioteca de recursos próprios, pesquisa/importação de fontes externas com licenças, coleções dinâmicas, editor de regras, quizzes, minijogos, persistência do progresso, estúdio 3D e geração por IA. Entregas incrementais, sem dependências pagas nem mudanças de monetização não solicitadas.

## Aceite de cada entrega

Build + contrato + unitários + E2E do recurso + regressão obrigatória, evidências e SHA rastreáveis. Não declarar conclusão enquanto houver falhas relevantes ou execução pendente. Não publicar produção.
