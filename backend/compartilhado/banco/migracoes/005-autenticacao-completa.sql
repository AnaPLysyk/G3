ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS email_verificado BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE sessoes
  ADD COLUMN IF NOT EXISTS criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS codigos_autenticacao (
  email VARCHAR(254) NOT NULL,
  tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('cadastro', 'login', 'redefinir_senha')),
  codigo_hash CHAR(64) NOT NULL,
  dados JSONB,
  expira_em TIMESTAMPTZ NOT NULL,
  enviado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tentativas SMALLINT NOT NULL DEFAULT 0 CHECK (tentativas BETWEEN 0 AND 5),
  consumido_em TIMESTAMPTZ,
  PRIMARY KEY (email, tipo)
);

CREATE INDEX IF NOT EXISTS codigos_autenticacao_expiracao_idx
  ON codigos_autenticacao(expira_em);

CREATE TABLE IF NOT EXISTS identidades_externas (
  provedor VARCHAR(30) NOT NULL,
  id_externo VARCHAR(255) NOT NULL,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  email VARCHAR(254) NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provedor, id_externo),
  UNIQUE (provedor, usuario_id)
);

CREATE TABLE IF NOT EXISTS estados_oauth_google (
  hash_estado CHAR(64) PRIMARY KEY,
  modo VARCHAR(20) NOT NULL CHECK (modo IN ('login', 'vincular')),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
  verificador_pkce VARCHAR(128) NOT NULL,
  expira_em TIMESTAMPTZ NOT NULL,
  consumido_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS estados_oauth_google_expiracao_idx
  ON estados_oauth_google(expira_em);

CREATE TABLE IF NOT EXISTS tickets_login_google (
  hash_ticket CHAR(64) PRIMARY KEY,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_em TIMESTAMPTZ NOT NULL,
  consumido_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tickets_login_google_expiracao_idx
  ON tickets_login_google(expira_em);
