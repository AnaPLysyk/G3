-- Cada código de recuperação pode ser consumido uma única vez por conta.
CREATE TABLE IF NOT EXISTS mfa_recuperacao_consumida (
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  hash_codigo CHAR(64) NOT NULL,
  consumido_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (usuario_id, hash_codigo)
);
