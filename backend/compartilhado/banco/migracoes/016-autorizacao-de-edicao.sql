-- Autorização explícita de edição por site: a dona concede à administração o direito de editar
-- UM site, com prazo. Cada concessão/revogação é uma linha própria (histórico auditável).
-- No máximo 1 autorização não revogada por site (índice único parcial); ao conceder de novo,
-- uma autorização já vencida é marcada como revogada pelo próprio fluxo de concessão.

CREATE TABLE IF NOT EXISTS autorizacao_edicao (
  id UUID PRIMARY KEY,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  endereco VARCHAR(80) NOT NULL,
  concedida_por UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  prazo_em TIMESTAMPTZ NOT NULL,
  revogada_em TIMESTAMPTZ,
  revogada_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS autorizacao_edicao_usuario_idx ON autorizacao_edicao (usuario_id, criada_em DESC);
CREATE INDEX IF NOT EXISTS autorizacao_edicao_portfolio_idx ON autorizacao_edicao (portfolio_id);
CREATE UNIQUE INDEX IF NOT EXISTS autorizacao_edicao_nao_revogada_unica ON autorizacao_edicao (portfolio_id) WHERE revogada_em IS NULL;

-- Reversão manual (não executada automaticamente):
--   DROP TABLE autorizacao_edicao;