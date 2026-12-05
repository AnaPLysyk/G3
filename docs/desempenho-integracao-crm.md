# Desempenho e integracao com CRM G3

## Escopo atual

O Prumo registra acessos, interacoes e encaminhamentos de pedidos a partir da pagina publicada. As consultas sao por site, periodo e turno, com horario de Brasilia. O proprietario pode exportar os registros de pedidos em CSV (ate 10 mil por exportacao). O administrador da plataforma recebe apenas agregados.

A aba WhatsApp inclui todos os encaminhamentos dos componentes nativos de WhatsApp, inclusive sites sem cardapio. O CSV de contatos inclui referencia, site, horario, tipo, origem e identificador do componente comercial; telefone permanece vazio. A referencia e acrescentada a mensagem no clique e pode ser removida pelo visitante.

Um clique em wa.me nao identifica o remetente, nao comprova o envio da mensagem e nao confirma venda. Por isso a coluna de telefone e o respectivo campo do CSV permanecem indisponiveis ate a integracao. Nunca preencher com o numero comercial destinatario ou dados estimados.

## Integracao proposta, ainda nao habilitada

Reutilizar o CRM existente no repositorio sistema-admin, dominio backend/src/domains/crm, sem cadastrar clientes em paralelo no Prumo. O WhatsAppLinkProvider atual abre um link assistido; nao recebe mensagens automaticamente.

1. Vincular, com autorizacao do titular, o site Prumo a uma empresa/tenant do CRM e ao identificador do numero comercial da Meta. Proibir vinculacao cruzada entre tenants.
2. Referencia opaca do evento Prumo na mensagem pre-preenchida: implementada localmente. O evento guarda o componente de origem validado pelo servidor. A referencia nao inclui dados pessoais. O envio continua sendo uma acao do visitante.
3. O CRM recebe notificacoes oficiais da WhatsApp Business Platform, valida assinatura e conta destinataria, deduplica pelo identificador da mensagem e procura a referencia na mensagem. Se ausente ou modificada, nao atribuir a origem automaticamente.
4. Criar ou atualizar o lead no CRM pelo servico de leads existente, respeitando as permissoes e regras de duplicidade. Guardar telefone somente se fornecido oficialmente; identificador da conta WhatsApp nao deve ser tratado como numero se nao for um telefone.
5. O Prumo consulta um resumo autorizado do CRM para mostrar o telefone permitido e o estado do contato, ou encaminha o proprietario ao lead correspondente. Nenhum cadastro paralelo, funil ou atendimento deve ser criado no Prumo.
6. Exportar os campos autorizados do periodo/turno selecionado. Registrar auditoria de exportacao com titular, site, data e quantidade. Evitar logs com telefone, dados de mensagens ou tokens. Permitir revogar a integracao e aplicar a politica de retencao de dados pessoais.

## Contrato a acordar com o CRM

- Identificador do evento/site e tenant vinculado, identificador do canal comercial, data/hora do encaminhamento.
- Identificador do evento de mensagem e lead CRM, estado recebido/nao confirmado, telefone (opcional, apenas quando disponivel e autorizado).
- Autenticacao servidor-servidor, escopo por tenant/site, assinatura das notificacoes, idempotencia e revogacao.
- Nenhum telefone deve ser retornado em endpoint publico ou na visao global da administracao.

A integracao exige configuracao da conta WhatsApp Business, definicao do contrato e credenciais seguras. Nao foi implementado webhook nem compartilhamento de dados entre os produtos nesta entrega. A referencia so pode ser usada apos validar canal e tenant; nao comprova origem da mensagem sozinha.

Referencias oficiais:
- https://faq.whatsapp.com/5913398998672934/
- https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- https://faq.whatsapp.com/2420735651780574/

## Evidencia de banco

Projeto Neon G3, branch dev, banco g3: migracao 027 aplicada em transacao e confirmada em nova consulta, com coluna canal_id e dois indices (chave primaria e periodo). A tabela foi criada vazia; nenhuma linha de usuarios ou sites existentes foi alterada. As consultas de turno, deduplicacao, isolamento por site e contatos WhatsApp foram testadas no PostgreSQL com dados sinteticos e tabelas temporarias. O fluxo persistente real pela aplicacao deve ser comprovado apos o deploy de homologacao, sem usar contatos reais nos testes.

## Limitacoes operacionais

O link nativo continua funcionando se a telemetria estiver indisponivel. A referencia adicionada no clique pode ser editada ou removida antes de enviar a mensagem; um encaminhamento nunca equivale a mensagem recebida. Aberturas por menu de contexto ou outros links externos podem nao ser registradas. A integracao com Meta/CRM depende da vinculacao autorizada do estabelecimento e do canal comercial; nenhuma credencial ou telefone de cliente deve ser armazenado no CSV atual.
