-- Inventário administrativo e editável da infraestrutura atual.
-- Não armazena credenciais, variáveis secretas nem endereços privados.

CREATE TABLE IF NOT EXISTS configuracao_infraestrutura (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  itens JSONB NOT NULL DEFAULT '[]'::jsonb,
  observacoes TEXT NOT NULL DEFAULT '',
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO configuracao_infraestrutura (id, itens, observacoes)
VALUES (
  TRUE,
  '[
    {"id":"aplicacao","categoria":"Aplicação","nome":"Frontend e API","provedor":"Render Web Service","descricao":"O React e a API Fastify são entregues pelo mesmo serviço na homologação."},
    {"id":"banco","categoria":"Dados","nome":"Banco de dados","provedor":"Neon PostgreSQL","descricao":"Persistência principal com migrations versionadas no repositório."},
    {"id":"email","categoria":"Comunicação","nome":"E-mails transacionais","provedor":"Brevo","descricao":"Confirmação de conta, códigos de acesso e avisos do serviço."},
    {"id":"codigo","categoria":"Código","nome":"Repositório e versões","provedor":"GitHub","descricao":"Código-fonte, histórico de mudanças e branches do projeto."},
    {"id":"ci","categoria":"Qualidade","nome":"Integração contínua","provedor":"GitHub Actions","descricao":"Builds e testes automáticos antes da evolução dos ambientes."},
    {"id":"pagamento","categoria":"Comercial","nome":"Pagamentos","provedor":"Pix manual","descricao":"A administradora confere o recebimento antes de ativar a assinatura."}
  ]'::jsonb,
  'Ambiente atual de homologação. Atualize este inventário quando algum provedor ou responsabilidade mudar.'
)
ON CONFLICT (id) DO NOTHING;

-- Reversão manual, somente se o inventário puder ser descartado:
--   DROP TABLE configuracao_infraestrutura;
