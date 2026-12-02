-- Limites de tentativa e de envio que sobrevivem ao reinício do serviço (o plano Free do Render dorme).
-- Migração não destrutiva: nada aqui altera, renomeia ou remove tabelas e dados existentes.

CREATE TABLE IF NOT EXISTS tentativas_autenticacao (
  id BIGSERIAL PRIMARY KEY,
  chave VARCHAR(400) NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tentativas_autenticacao_chave_idx
  ON tentativas_autenticacao(chave, criado_em);

-- Observabilidade do envio de e-mails e fonte dos limites por conta, IP e período.
-- email_hash e ip_hash são HMAC-SHA256: o banco guarda só o resumo, nunca o endereço ou o IP.
-- mensagem_sanitizada é o texto de erro do provedor já mascarado, sem chave, código ou dado pessoal.
CREATE TABLE IF NOT EXISTS eventos_envio_email (
  id BIGSERIAL PRIMARY KEY,
  email_hash CHAR(64) NOT NULL,
  ip_hash CHAR(64),
  operacao VARCHAR(30) NOT NULL,
  situacao VARCHAR(10) NOT NULL CHECK (situacao IN ('aceito', 'rejeitado', 'falha')),
  categoria VARCHAR(30),
  status_http SMALLINT,
  codigo_provedor VARCHAR(80),
  mensagem_sanitizada VARCHAR(200),
  identificador_provedor VARCHAR(120),
  correlacao VARCHAR(60),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS eventos_envio_email_email_idx
  ON eventos_envio_email(email_hash, criado_em);

CREATE INDEX IF NOT EXISTS eventos_envio_email_ip_idx
  ON eventos_envio_email(ip_hash, criado_em);

CREATE INDEX IF NOT EXISTS eventos_envio_email_criado_idx
  ON eventos_envio_email(criado_em);