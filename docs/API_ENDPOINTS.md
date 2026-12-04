# Endpoints — Ana Portfolio API

Base local:

```text
http://localhost:3333/api/v1
```

Swagger:

```text
http://localhost:3333/docs
```

## Health

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/health` | Não | Liveness: o processo está de pé (não consulta o banco) |
| GET | `/health/ready` | Não | Readiness: `200` se o banco responde em 3 s, `503` se não |
| GET | `/admin/infraestrutura` | Administradora | Diagnóstico real: banco, e-mails, leitura pública, latência, erros, versão/commit, incidentes; o que não é consultável vem `nao_verificado` |
| PUT | `/admin/infraestrutura/configuracao` | Administradora | Atualizar o inventário editável de componentes da infraestrutura, sem segredos |

Toda resposta traz `X-Request-Id` (aceita o enviado pelo cliente se for simples). O mesmo id aparece nos logs da requisição.

## Autenticação

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| POST | `/auth/register` | Não | Solicitar cadastro e enviar código de confirmação |
| POST | `/auth/register/verify` | Não | Confirmar cadastro, criar conta/portfólio e iniciar sessão |
| POST | `/auth/login` | Não | Validar e-mail/senha e criar sessão |
| POST | `/auth/login/code` | Não | Solicitar código de acesso por e-mail |
| POST | `/auth/login/code/verify` | Não | Validar código e criar sessão |
| POST | `/auth/password/forgot` | Não | Solicitar código de recuperação sem revelar se a conta existe |
| POST | `/auth/password/reset` | Não | Redefinir senha, encerrar sessões e notificar a conta |
| GET | `/auth/google` | Não | Iniciar login Google OAuth por redirecionamento |
| POST | `/auth/google/start` | Não | Obter URL de autorização Google para o frontend |
| GET | `/auth/google/callback` | Não | Validar state/PKCE e concluir login ou vinculação |
| POST | `/auth/google/session` | Não | Trocar ticket curto de uso único por sessão |
| POST | `/auth/google/link` | Sim | Iniciar vinculação Google da conta autenticada |
| GET | `/auth/me` | Sim | Validar sessão/token |
| GET | `/auth/sessions` | Sim | Listar sessões ativas sem expor tokens |
| DELETE | `/auth/sessions/:id` | Sim | Revogar uma sessão da conta autenticada |
| POST | `/auth/logout` | Sim | Revogar a sessão atual |
| PUT | `/auth/password` | Sim | Alterar senha e revogar sessões |

Em desenvolvimento local, a administradora padrão usa `ana@ana.com` e `dev123`. Em produção, credenciais e segredo JWT são configurações privadas. Os códigos expiram em 10 minutos, aceitam até cinco tentativas e têm intervalo mínimo de 60 segundos para reenvio. OAuth usa state de uso único e PKCE; o ticket de login expira em 60 segundos.

## Portfólios por conta

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/portfolios/:endereco` | Não | Ler somente portfólio publicado |
| GET | `/me/portfolio` | Sim | Ler o próprio portfólio |
| PUT | `/me/portfolio` | Sim | Salvar/publicar o próprio portfólio |
| GET | `/exemplos` | Não | Galeria curada: só o portfólio da administradora e os sites-modelo oficiais (contas `@exemplos.g3.invalid`) |
| PUT | `/me/exemplo` | Sim | Mostrar ou ocultar o próprio site em `/exemplos` |
| GET | `/admin/users` | Administradora | Listar contas |
| PUT | `/admin/users/:id/status` | Administradora | Bloquear/desbloquear conta comum (justificativa opcional, auditada) |
| GET | `/admin/usuarios` | Administradora | Contas com busca, filtros (plano, conta, assinatura, vencimento), paginação e `contagemPorPlano` |
| GET | `/admin/usuarios/:id` | Administradora | Detalhe: plano, pagamentos, cortesias, sites, sessões ativas e histórico de ações |
| POST | `/admin/usuarios/:id/revogar-sessoes` | Administradora | Encerrar todas as sessões sem bloquear |
| POST | `/admin/usuarios/:id/remover` | Administradora | Remoção lógica: justificativa + e-mail digitado; retenção de 90 dias |
| POST | `/admin/usuarios/:id/plano` | Administradora | Trocar o plano de quem já contratou (sem criar pagamento) |
| GET | `/admin/sites` | Administradora | Todos os sites, com proprietário, plano, disponibilidade e motivo da suspensão |
| POST | `/admin/sites/:id/suspender` · `/reativar` | Administradora | Suspender ou reativar um site, com justificativa |

Contas: `ativo`, `bloqueado` e `removido`. Bloquear e remover encerram as sessões na hora e tiram os sites do ar (`SITE_SUSPENSO` em `/portfolios/:endereco`); o conteúdo e os registros financeiros ficam guardados. Desbloquear só devolve o login: a assinatura vencida continua sem publicar. A administradora principal devolve `CONTA_PROTEGIDA`.

## Assinatura e Pix manual

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/me/assinatura` | Sim | Ver plano, situação, vencimento, Pix e o próprio histórico |
| POST | `/me/assinatura/pagamentos` | Sim | Aceitar a proposta e criar ou reutilizar solicitação Pix sem ativar acesso |
| POST | `/me/assinatura/pagamentos/:id/informar` | Sim | Informar o pagamento e o nome do pagador, ainda sem ativar acesso |
| POST | `/me/assinatura/cancelar` | Sim | Cancelar renovação sem apagar rascunhos nem retirar site do ar |
| GET/PUT | `/admin/comercial/pix` | Administradora | Ler/configurar chave, recebedor e QR Code |
| GET | `/admin/comercial/clientes` | Administradora | Ver solicitações, pagamentos, vencimentos e cortesias |
| POST | `/admin/comercial/pagamentos/:id/confirmar` | Administradora | Confirmar recebimento e acrescentar um ciclo do plano atomicamente |
| POST | `/admin/comercial/pagamentos/:id/recusar` | Administradora | Recusar sem apagar o histórico |
| GET/PUT | `/admin/comercial/planos[/:id]` | Administradora | Listar/alterar valores e limites dos planos |
| POST | `/admin/comercial/clientes/:id/cortesia` | Administradora | Conceder cortesia justificada |
| POST | `/admin/comercial/clientes/:id/cortesia/revogar` | Administradora | Revogar cortesia sem despublicar o site |
| GET | `/admin/comercial/auditoria` | Administradora | Listar ações administrativas comerciais |

O ID do usuário nunca vem do body das rotas `/me`. A criação exige `aceitouAssinatura: true`; o aviso de pagamento exige `nomePagador`. A confirmação é exclusiva da administradora e só aceita solicitação previamente marcada como `informado`. Pagamento e novo vencimento são gravados na mesma transação com bloqueio de linha, portanto duas confirmações simultâneas não concedem dois períodos.

## Portfólio completo

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/portfolio` | Não | Ler documento completo publicado |
| PUT | `/portfolio` | Sim | Salvar documento completo de uma vez |

## Perfil

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/profile` | Não | Nome, área, cargo, nível, empresa, CEP, endereço, localização, contatos |
| PUT | `/profile` | Sim | Atualizar dados do perfil |
| PUT | `/profile/photo` | Sim | Atualizar foto temporariamente por URL/data URL |

## Conteúdo

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/hero` | Não | Ler título/introdução da Home |
| PUT | `/hero` | Sim | Atualizar Home |
| GET | `/about` | Não | Ler Sobre |
| PUT | `/about` | Sim | Atualizar Sobre |
| GET | `/competencies` | Não | Ler competências |
| PUT | `/competencies` | Sim | Substituir competências |
| GET | `/education` | Não | Ler formação/cursos |
| PUT | `/education` | Sim | Substituir formação/cursos |
| GET | `/highlights` | Não | Ler destaques/conquistas |
| PUT | `/highlights` | Sim | Substituir destaques/conquistas |
| GET | `/content-blocks` | Não | Ler textos editáveis por chave |
| PUT | `/content-blocks` | Sim | Persistir edição direta de textos |

## Projetos

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/projects` | Não | Listar projetos |
| GET | `/projects/:id` | Não | Buscar projeto |
| POST | `/projects` | Sim | Criar projeto |
| PUT | `/projects/:id` | Sim | Atualizar projeto |
| DELETE | `/projects/:id?expectedRevision=N` | Sim | Remover projeto |
| PUT | `/projects/order` | Sim | Reordenar projetos |

## Experiência

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/experience` | Não | Listar trajetória |
| GET | `/experience/:id` | Não | Buscar experiência |
| POST | `/experience` | Sim | Criar experiência |
| PUT | `/experience/:id` | Sim | Atualizar experiência |
| DELETE | `/experience/:id?expectedRevision=N` | Sim | Remover experiência |
| PUT | `/experience/order` | Sim | Reordenar trajetória |

## Aparência

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/appearance` | Não | Ler tema/cor/intensidade/espaçamento/formato |
| PUT | `/appearance` | Sim | Salvar aparência |

## Editor visual

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/editor` | Não | Ler estado visual completo |
| PUT | `/editor` | Sim | Salvar estado visual completo |
| PUT | `/editor/layouts` | Sim | Salvar layouts por seção |
| PUT | `/editor/icons` | Sim | Salvar ícones por seção |
| PUT | `/editor/text-styles` | Sim | Salvar fonte/tamanho/peso/cor/alinhamento |
| PUT | `/editor/elements` | Sim | Salvar elementos livres/arrastáveis |
| PUT | `/editor/assistant-layout` | Sim | Salvar posição do robô e CTA |

Correspondência com o front temporário:

| localStorage atual | Endpoint futuro |
|---|---|
| `ana_portfolio_appearance_v178` | `PUT /appearance` |
| `ana_portfolio_section_icons_v178` | `PUT /editor/icons` |
| `ana_portfolio_section_layouts_v178` | `PUT /editor/layouts` |
| `ana_portfolio_elements_v181` | `PUT /editor/elements` |
| `ana_portfolio_block_styles_v182` | `PUT /editor/text-styles` |
| `ana_portfolio_assistant_layout_v185` | `PUT /editor/assistant-layout` |
| `ana_portfolio_ai_contexts_v1` | `PUT /assistant/config` |
| `website` | `PUT /me/portfolio` (`conteudo.website`): páginas, seções, componentes (cartão, container, colunas e grade aceitam `filhos`: até 3 níveis, 50 por elemento e 300 por página, senão 400), conteúdo, aparência e configuração responsiva |
| `ana_portfolio_editor_v106` | `PUT /me/portfolio` (`prototypeState`): estado legado do editor; seções antigas são preservadas na migração do website |

## Formulário de contato

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| POST | `/portfolios/:endereco/contato` | Não | Visitante envia nome, e-mail e mensagem; 202 aceito, 400 inválido, 404 site não publicado, 429 limite |
| GET | `/me/contatos?endereco=` | Sim | Mensagens recebidas pelo site da conta (mais recentes primeiro, `limite` e `deslocamento`) |
| PATCH | `/me/contatos/:id` | Sim | Marcar a mensagem como lida ou não lida (`{ "lida": true }`) |

Proteções do POST público: limite por IP (3 em 10 minutos, 10 por dia) e por site (10 por hora, 30 por dia), campo-armadilha `empresa` (preenchido = 202 sem gravar nem enviar), texto puro sem HTML e só o resumo (HMAC) do IP no banco. O aviso por e-mail à dona sai em segundo plano e não passa de 50 por dia no total, para não esgotar a cota do Brevo usada pelo cadastro; passado o teto a mensagem continua salva. Não há captcha.

O documento `website` é renderizado pelo mesmo componente React na prévia do editor e na publicação. O endereço da administradora (`/p/ana`) continua usando o protótipo original; os demais sites públicos usam a entrada genérica `site-generico.html`.

## Assistente

| Método | Endpoint | Auth | Objetivo |
|---|---|---:|---|
| GET | `/assistant/config` | Admin | Ler o rascunho legado da administradora |
| PUT | `/assistant/config` | Admin | Salvar configuração/contextos legados |
| POST | `/assistant/messages` | Não | Enviar mensagem ao assistente publicado global |
| GET | `/me/assistant` | Sim | Ler identidade, fluxos, testes e conhecimentos preservados do próprio rascunho |
| PUT | `/me/assistant` | Sim | Salvar o próprio rascunho sem alterar visitantes |
| POST | `/me/assistant/gerar-fluxos` | Sim | Adicionar ao rascunho as conversas que faltam, usando os dados do próprio portfólio |
| POST | `/me/assistant/publish` | Sim | Validar e publicar o próprio assistente |
| POST | `/me/assistant/lab/message` | Sim | Testar uma pergunta com resposta, caminho, fluxo, bloco e percentual |
| POST | `/me/assistant/lab/tests` | Sim | Executar cenários automáticos PASS/FAIL |
| POST | `/portfolios/:endereco/assistant/messages` | Não | Conversar com a versão publicada de um portfólio |

O corpo de `PUT /me/assistant` usa `revisaoEsperada`, `identidade`, `conhecimentos`, `fluxos`, `testes`, `enabled` e `usePortfolioKnowledge`. Cada fluxo possui blocos de `pergunta`, `resposta`, `condicao` ou `ligacao`; condições usam conexões `sim`/`nao` e ligações apontam para `targetFlowId`. O `matchScore` retornado é a pontuação real do algoritmo determinístico, não uma probabilidade.

## Contrato de escrita

Toda escrita de conteúdo/configuração utiliza revisão otimista.

Exemplo:

```json
{
  "expectedRevision": 5,
  "data": {}
}
```

Sucesso:

```http
200
```

e o retorno contém a nova revisão.

Conflito:

```http
409
```

```json
{
  "code": "REVISION_CONFLICT",
  "message": "O portfólio foi alterado depois que esta edição começou.",
  "details": {
    "expectedRevision": 5,
    "currentRevision": 6
  }
}
```

## Status que precisam ser validados

- 200 — leitura/atualização;
- 201 — criação;
- 204 — logout;
- 400 — contrato inválido / ordem inválida / ID incompatível;
- 401 — token ausente/inválido ou login inválido;
- 404 — recurso inexistente;
- 409 — conflito de revisão ou ID já existente;
- 503 — autenticação não configurada.

## Gate antes do banco

A API avançou para PostgreSQL depois de:

1. `npm run build:api` passar;
2. `npm run validate:api` passar;
3. Swagger abrir sem erro;
4. endpoints públicos responderem;
5. endpoints de escrita exigirem JWT;
6. CRUD de projetos e experiência funcionar;
7. revisão retornar 409 quando desatualizada;
8. editor/aparência/assistente persistirem em memória;
9. erros seguirem o contrato;
10. contrato estável para iniciar Playwright (já iniciado em `tests/e2e/`).
