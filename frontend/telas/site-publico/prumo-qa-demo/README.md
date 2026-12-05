# Aplicativo demonstrativo público do Prumo QA

Snapshot dos 86 arquivos já publicados em https://prumo-qa-docs.onrender.com/demo-app/ em 05/12/2026. Somente o aplicativo demonstrativo, com a gravação e a ponte fictícias, foi importado; nenhum repositório, banco ou ambiente real do Prumo QA é usado.

Adaptações G3: protocolo de reprodução, busca por etapas e capítulos, velocidade, sinal de prontidão e login simulado opcional. O HTML original mantém a CSP restritiva, reforçada pelo servidor G3 com `sandbox allow-scripts allow-forms`, sem `allow-same-origin`, `connect-src 'none'` e `form-action 'none'`. Não adicionar chamadas reais de autenticação, permissões de hardware ou armazenamento compartilhado.

Os arquivos de terceiros e créditos originais são preservados. A demonstração no G3 usa 219 falas próprias em português brasileiro, organizadas em 16 capítulos. Cada fala tem legenda idêntica e gravação local em WAV gerada com a voz sintética Microsoft Maria. O player carrega somente o áudio da etapa atual e pode utilizar as vozes em português do navegador. As gravações anteriores não são usadas pelo novo roteiro.

Para regenerar as falas após editar o roteiro, execute gerar-narracao-demo.ps1 na raiz do projeto em Windows com a voz Microsoft Maria Desktop instalada e rode node --test tests/unitario/narracao-demonstracao.test.mjs. Os nomes dos arquivos são derivados do hash FNV-1a do texto; remova gravações obsoletas do diretório narracao-produto quando atualizar o conjunto.
