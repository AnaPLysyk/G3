# Infraestrutura, monitoramento e recuperação

Documento único de operação. Nada aqui contrata serviço novo: o que depende de infraestrutura paga está marcado como **proposta**.

## 1. Como está hoje

| Peça | Situação |
| --- | --- |
| API + front | Render Web Service `g3-api-hml` (plano Free, branch `dev`, `autoDeploy`), versionado em `render.yaml` |
| Banco | PostgreSQL no Neon, `DATABASE_URL` (pooled) na aplicação e `DATABASE_URL_UNPOOLED` nas migrations |
| E-mails | Brevo, com timeout de 15 s; falha vira `EMAIL_INDISPONIVEL` sem derrubar o resto |
| Produção | Ainda **não existe** serviço de produção; só homologação |

Observação: o plano Free do Render hiberna o serviço após inatividade, então a primeira visita depois de um tempo parado demora (partida a frio). Isso não é falha, mas é indisponibilidade percebida.

## 2. Saúde: liveness, readiness e diagnóstico

- `GET /api/v1/health` — **liveness**: o processo responde. Não consulta o banco. É o `healthCheckPath` do Render; manter assim evita reiniciar o serviço só porque o Neon engasgou.
- `GET /api/v1/health/ready` — **readiness**: confere o banco em até 3 s (`200` ou `503`). Use este no monitor externo.
- `GET /api/v1/admin/infraestrutura` — diagnóstico da administradora (aba Infraestrutura). Mostra só o que foi medido; o resto vem **"Não verificado"** (último deploy, backups, entrega real de e-mails).
- Limitação conhecida: com o banco fora, a aba Infraestrutura não abre, porque a sessão é conferida no banco. Nesse caso vale o `health/ready` do monitor externo.
- Incidentes e taxa de erros ficam na memória do processo: reiniciar zera.

## 3. Monitoramento externo (proposta, não contratado)

Um processo parado não se enxerga sozinho. Proposta: um monitor gratuito de terceiros (por exemplo UptimeRobot ou Better Stack, planos gratuitos) chamando a cada 5 minutos `/api/v1/health/ready` e `/p/ana`, com alerta por e-mail. Custo estimado: zero nos planos gratuitos (confirmar limites na página do fornecedor antes de configurar). Não depende do Render.

## 4. CI/CD

- Hoje o GitHub Actions (`api-validation.yml`) roda build, smoke da API, OpenAPI, testes unitários e E2E em push/PR para `main` e `dev`.
- **Lacuna:** o Render faz deploy a cada commit em `dev`, sem esperar o CI. Para condicionar o deploy aos testes: no dashboard do serviço, mudar *Auto-Deploy* para "After CI Checks Pass" (se disponível no plano) ou desligar o auto-deploy e usar um *Deploy Hook* chamado por um passo final do workflow. Não foi alterado: exige o dashboard.
- Separação homologação × produção (checklist ao criar a produção): serviço próprio, projeto/branch Neon próprios, `DATABASE_URL`, `JWT_SECRET`, `ADMIN_PASSWORD` e `BREVO_API_KEY` distintos, nenhum segredo repetido entre ambientes.

## 5. Migrations e rollback

- Migrations são só para frente e **aditivas** (colunas e tabelas novas, constraint ampliada). Rodam no `startCommand` (`npm run db:migrate && npm start`); se falharem, o deploy não sobe e o Render mantém a instância anterior.
- Compatibilidade na troca de versão: a 017 só amplia o `CHECK` de `usuarios.status` e cria `sites_suspensos`. O código anterior continua funcionando com o esquema novo (trata qualquer status diferente de `ativo` como sem acesso).
- Nunca rodar migration destrutiva em produção. Reversão manual de cada migration está nos comentários do próprio arquivo.
- **Rollback da aplicação:** Render → serviço → *Deploys* → escolher o deploy anterior → *Rollback*. O banco não volta junto; por serem aditivas, as migrations não impedem o código antigo.

## 6. Backups e recuperação do banco

- Os backups são do Neon (histórico de restauração por ponto no tempo; a janela depende do plano e deve ser conferida no painel). A aplicação não consegue consultá-los: aparecem como "Não verificado".
- Procedimento de recuperação: no Neon, criar um **branch** a partir do ponto no tempo desejado → validar os dados no branch → só então trocar `DATABASE_URL` do serviço para o branch e reiniciar.
- **Teste de restauração:** não executado (sem acesso ao Neon nesta máquina). Deve ser feito em um branch de teste autorizado, nunca na produção, e registrado aqui com data e resultado.
- Retenção de contas removidas: 90 dias guardadas sem acesso; exclusão definitiva é manual e depois dos 90 dias. Auditoria e registros financeiros não expiram.

## 7. Continuidade das publicações

**Dependências da entrega pública hoje:** navegador → Render (Fastify, também serve o HTML e os arquivos) → Neon. A página `/p/:endereco` e a API `/portfolios/:endereco` leem o banco, e a portaria (conta, site, assinatura, período gratuito) é calculada a cada visita. Se o Render **ou** o Neon cair, todos os sites caem juntos.

**Já garantido (testado):** a publicação é uma transação única (rascunho e versão publicada mudam juntos, com checagem de revisão); se a gravação falhar, conflitar ou for recusada, a última versão válida continua no ar (`tests/unitario/publicacao-atomica.test.mjs`).

**Evolução incremental proposta (não implementada, sem contratação):**
1. Ao publicar, gerar um **snapshot** imutável (JSON/HTML da versão) com `validoAte` calculado a partir do vencimento da assinatura ou do período gratuito.
2. Guardar mídia e snapshots em armazenamento de objetos (Cloudflare R2 é a opção avaliada) e servir por CDN (Cloudflare).
3. Um manifesto de estado por site (`ativo`/`suspenso`/`removido` + `validoAte`) atualizado pelo backend a cada bloqueio, remoção, suspensão, vencimento ou pagamento.

**Política de invalidação e expiração (obrigatória antes de qualquer cache):**
- Nada é servido além do `validoAte` do snapshot, nem indefinidamente.
- Bloqueio, remoção, suspensão e vencimento disparam invalidação imediata (purge por URL/tag) e atualização do manifesto.
- **Falha fechada:** se a borda não conseguir confirmar o estado do manifesto por mais de 24 h, serve a página neutra, não o conteúdo.
- Hoje **nenhum cache de conteúdo publicado** é habilitado.

**Funcionalidades dinâmicas:** contato e assistente dependem do backend. Quando ele estiver fora, o site publicado deve mostrar a mensagem de indisponibilidade e oferecer WhatsApp/e-mail, sem quebrar a página.

**Custo estimado (valores de referência; confirmar nas páginas de preço, pois mudam):** monitor externo gratuito, R$ 0; Cloudflare CDN no plano gratuito, R$ 0; R2 tem cota gratuita mensal de armazenamento e operações e saída de dados sem tarifa, então para o volume atual tende a zero; o único custo provável é tirar o Render do plano Free para evitar hibernação (ordem de US$ 7/mês no plano inicial). Nada disso foi contratado.
