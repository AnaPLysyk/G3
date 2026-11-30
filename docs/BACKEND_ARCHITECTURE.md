# Arquitetura — API, backend e persistência

## Onde está cada coisa

```text
ana-portifolio/
├─ frontend/                    FRONT-END (telas em telas/, compartilhados em compartilhado/)
│  ├─ main.tsx                  monta o React
│  ├─ prototipo.html            protótipo aprovado (página + editor), em um iframe
│  ├─ telas/                    uma pasta por tela
│  │  ├─ login/                 TelaInicial.tsx e sessao.ts
│  │  ├─ editor/                CSS e JS do editor
│  │  └─ site-publico/          CSS e JS do site publicado
│  └─ compartilhado/            App.tsx, identidade-visual.css, base.css, ponte-api.js
│     ├─ autenticacao/          cadeado e login do protótipo
│     ├─ refinamentos/          refinamentos carregados sobre o protótipo
│     └─ assistente/            chat e gerenciador de IA (editor + site publicado)
│
├─ backend/                     BACKEND
│  ├─ compartilhado/            BASE COMPARTILHADA
│  │  ├─ servidor.ts            sobe o servidor HTTP
│  │  ├─ aplicacao.ts           monta Fastify, Swagger, JWT e registra rotas
│  │  ├─ configuracao.ts        variáveis de ambiente
│  │  ├─ controlador-saude.ts   rota de saúde
│  │  ├─ tipos.ts               tipos compartilhados
│  │  ├─ contratos.ts           usuários, sessões e portfólio do usuário
│  │  ├─ banco/
│  │  │  ├─ repositorio-plataforma.ts  persistência da plataforma multiusuário
│  │  │  └─ migracoes/          migrações SQL
│  │  ├─ documentos/            schemas usados pela API/Swagger
│  │  └─ validacao/
│  │     └─ fumaca-api.ts       validação técnica sem Playwright
│  │
│  ├─ administracao/            ADMINISTRAÇÃO
│  │  └─ controlador-usuarios.ts
│  │
│  ├─ autenticacao/             AUTENTICAÇÃO
│  │  ├─ controlador.ts
│  │  └─ servico-autenticacao.ts
│  │
│  ├─ site-publico/             PORTFÓLIO PUBLICADO E DO USUÁRIO
│  │  ├─ controlador-publico.ts
│  │  ├─ controlador-usuario.ts
│  │  ├─ servico-portfolio.ts
│  │  ├─ servico-usuario.ts
│  │  └─ banco/
│  │     ├─ repositorio-portfolio.ts
│  │     └─ semente-portfolio.ts
│  │
│  ├─ editor/                   CONTEÚDO EDITÁVEL (API HTTP)
│  │  ├─ controlador-perfil.ts
│  │  ├─ controlador-conteudo.ts
│  │  ├─ controlador-projetos.ts
│  │  ├─ controlador-experiencia.ts
│  │  ├─ controlador-aparencia.ts
│  │  └─ controlador-editor.ts
│  │
│  └─ assistente/               ASSISTENTE (REGRAS DE NEGÓCIO PRÓPRIAS)
│     ├─ controlador.ts
│     ├─ contratos.ts
│     ├─ motor-de-respostas.ts
│     ├─ migracao-legada.ts
│     └─ servico-assistente.ts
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
backend/ (controladores de cada módulo)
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
backend/editor/controlador-projetos.ts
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
backend/ (serviços de cada módulo)
```

Exemplo:

```text
backend/site-publico/servico-portfolio.ts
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
backend/assistente/servico-assistente.ts
```

O mesmo serviço normaliza texto, calcula a correspondência determinística, valida referências e ciclos dos fluxos de quatro tipos de bloco, executa condições e ligações, roda os testes do editor e cria a versão publicada. A execução pública usa exclusivamente o snapshot publicado; o conhecimento do portfólio depende de `usePortfolioKnowledge`. As rotas identificam o proprietário exclusivamente pela sessão; o endereço público acessa somente o portfólio publicado.

## Persistência

Em testes locais sem banco:

```text
backend/site-publico/banco/repositorio-portfolio.ts
```

mantém o documento em memória.

usa memória para execução rápida.

Na plataforma multiusuário:

```text
backend/compartilhado/banco/repositorio-plataforma.ts
backend/compartilhado/banco/migracoes/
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

O Swagger é construído a partir das rotas reais nos controladores em `backend/` e dos schemas em `backend/compartilhado/documentos/`.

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
