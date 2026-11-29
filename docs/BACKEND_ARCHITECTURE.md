# Arquitetura — API, backend e persistência

## Onde está cada coisa

```text
ana-portifolio/
├─ src/                         FRONT-END
│  ├─ components/
│  ├─ data/
│  └─ ...
│
├─ server/                      BACKEND
│  ├─ index.ts                  sobe o servidor HTTP
│  ├─ app.ts                    monta Fastify, Swagger, JWT e registra rotas
│  ├─ config.ts                 variáveis de ambiente
│  ├─ openapi.schemas.ts        schemas usados pela API/Swagger
│  │
│  ├─ routes/                   API HTTP
│  │  ├─ health.routes.ts
│  │  ├─ auth.routes.ts
│  │  ├─ portfolio.routes.ts
│  │  ├─ profile.routes.ts
│  │  ├─ content.routes.ts
│  │  ├─ projects.routes.ts
│  │  ├─ experience.routes.ts
│  │  ├─ appearance.routes.ts
│  │  ├─ editor.routes.ts
│  │  └─ assistant.routes.ts
│  │
│  ├─ services/                 REGRAS DE NEGÓCIO
│  │  ├─ portfolio.service.ts
│  │  └─ assistant.service.ts
│  │
│  ├─ domain/                   MODELOS/CONTRATOS DO BACKEND
│  │  └─ types.ts
│  │
│  ├─ repositories/             PERSISTÊNCIA
│  │  └─ portfolio.repository.ts
│  │
│  ├─ data/                     SEED TEMPORÁRIO
│  │  └─ portfolio.seed.ts
│  │
│  └─ validation/               VALIDAÇÃO TÉCNICA SEM PLAYWRIGHT
│     └─ api.smoke.ts
│
└─ docs/
   ├─ openapi.yaml
   ├─ API_RULES.md
   ├─ API_ENDPOINTS.md
   └─ BACKEND_ARCHITECTURE.md
```

## API

API significa a camada HTTP.

Ela está em:

```text
server/routes/
```

É ali que ficam:

- URL;
- método HTTP;
- autenticação;
- request;
- response;
- status code;
- schema Swagger.

Exemplo:

```text
server/routes/projects.routes.ts
```

define:

```http
GET    /api/v1/projects
GET    /api/v1/projects/:id
POST   /api/v1/projects
PUT    /api/v1/projects/:id
DELETE /api/v1/projects/:id
PUT    /api/v1/projects/order
```

A rota NÃO deve concentrar regra de negócio.

## Backend / regras

As regras ficam em:

```text
server/services/
```

Exemplo:

```text
server/services/portfolio.service.ts
```

É ali que o sistema decide:

- se um projeto já existe;
- se um item existe antes de atualizar/remover;
- se a ordenação é válida;
- como atualizar apenas parte do portfólio;
- como preservar o restante do documento;
- como interpretar a revisão enviada.

O assistente tem regra própria em:

```text
server/services/assistant.service.ts
```

O mesmo serviço normaliza texto, calcula a correspondência determinística, valida referências e ciclos dos fluxos de quatro tipos de bloco, executa condições e ligações, roda os testes do editor e cria a versão publicada. A execução pública usa exclusivamente o snapshot publicado; o conhecimento do portfólio depende de `usePortfolioKnowledge`. As rotas identificam o proprietário exclusivamente pela sessão; o endereço público acessa somente o portfólio publicado.

## Persistência

Em testes locais sem banco:

```text
server/repositories/portfolio.repository.ts
```

mantém o documento em memória.

usa memória para execução rápida.

Na plataforma multiusuário:

```text
server/repositories/plataforma.repository.ts
server/migrations/001_plataforma.sql
```

O repository seleciona PostgreSQL quando `DATABASE_URL` existe. As tabelas são `usuarios`, `portfolios`, `sessoes` e `midias`; conteúdo e estado visual ficam isolados por `usuario_id`.

A próxima etapa troca essa implementação por PostgreSQL.

A API e as regras NÃO devem precisar mudar quando o banco entrar.

Fluxo esperado:

```text
Front
  ↓ HTTP
Route
  ↓
Service
  ↓
Repository
  ↓
PostgreSQL
```

## Controle de revisão

Toda gravação recebe:

```json
{
  "expectedRevision": 3,
  "data": {}
}
```

Se a revisão atual ainda for 3:

```text
salva → revisão 4
```

Se a revisão atual já for 4:

```http
409 REVISION_CONFLICT
```

Isso impede uma aba/edição antiga de sobrescrever uma versão mais nova.

## Autenticação

Leitura pública:

- não exige token.

Edição:

- exige JWT.

Fluxo:

```text
POST /api/v1/auth/login
        ↓
accessToken
        ↓
Authorization: Bearer <token>
        ↓
PUT / POST / DELETE
```

O login recebe somente a senha. Em desenvolvimento local, a senha é `dev123`. Nos demais ambientes, a senha e o segredo JWT vêm de configuração privada do servidor.

A senha pode ser redefinida alterando `ADMIN_PASSWORD` e reiniciando o backend. Não há cadastro de usuários ou recuperação por e-mail.

Nenhuma senha do editor permanece no React ou no HTML público.

## Swagger

Com a API rodando:

```text
http://localhost:3333/docs
```

O Swagger é construído a partir das rotas reais em `server/routes/` e dos schemas em `server/openapi.schemas.ts`.

## Validação antes do Playwright

Primeiro:

```powershell
npm run build:api
npm run validate:api
```

O smoke usa `Fastify.inject`, então testa as rotas reais sem navegador e sem precisar subir uma porta.

Depois que contrato + smoke estiverem estáveis, entra a estrutura Playwright separando API e UI.

## Playwright — próxima fase, ainda não agora

Estrutura planejada:

```text
playwright/
├─ features/
│  ├─ api/
│  └─ ui/
├─ steps/
│  ├─ api/
│  └─ ui/
├─ pom/
│  └─ ui/
├─ utils/
│  ├─ api/
│  ├─ auth/
│  ├─ data/
│  └─ evidence/
└─ fixtures/
```

API não precisa de POM. POM será usado na UI.

Só começamos essa fase depois que a API atual estiver compilando e passando no smoke.
