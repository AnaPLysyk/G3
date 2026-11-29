CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  senha_hash TEXT NOT NULL,
  papel VARCHAR(20) NOT NULL CHECK (papel IN ('administradora', 'usuario')),
  status VARCHAR(20) NOT NULL CHECK (status IN ('ativo', 'bloqueado')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS portfolios (
  id UUID PRIMARY KEY,
  usuario_id UUID NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
  endereco VARCHAR(80) NOT NULL UNIQUE,
  conteudo JSONB NOT NULL,
  publicado BOOLEAN NOT NULL DEFAULT FALSE,
  revisao INTEGER NOT NULL DEFAULT 1 CHECK (revisao > 0),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessoes (
  id UUID PRIMARY KEY,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL,
  expiracao TIMESTAMPTZ NOT NULL,
  encerrada_em TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS sessoes_usuario_id_idx ON sessoes(usuario_id);
CREATE INDEX IF NOT EXISTS sessoes_expiracao_idx ON sessoes(expiracao);

CREATE TABLE IF NOT EXISTS midias (
  id UUID PRIMARY KEY,
  portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  arquivo TEXT NOT NULL,
  tipo VARCHAR(100) NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS midias_portfolio_id_idx ON midias(portfolio_id);
