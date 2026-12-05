-- Piloto TOTP administrativo. Somente hashes de desafios, nunca segredos TOTP.
CREATE TABLE IF NOT EXISTS mfa_administrativa (
  usuario_id UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  hash_desafio CHAR(64) NOT NULL UNIQUE,
  expira_em TIMESTAMPTZ NOT NULL,
  tentativas SMALLINT NOT NULL DEFAULT 0 CHECK (tentativas BETWEEN 0 AND 5),
  consumido BOOLEAN NOT NULL DEFAULT FALSE,
  ultimo_passo BIGINT
);
