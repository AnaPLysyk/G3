CREATE TABLE IF NOT EXISTS eventos_desempenho_site (
  portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  id UUID NOT NULL,
  visita UUID NOT NULL,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('acesso','interacao','pedido','whatsapp')),
  rotulo VARCHAR(160) NOT NULL,
  origem VARCHAR(20) NOT NULL,
  detalhe JSONB,
  canal_id VARCHAR(160),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (portfolio_id,id)
);
CREATE INDEX IF NOT EXISTS eventos_desempenho_site_periodo_idx ON eventos_desempenho_site (portfolio_id,criado_em);
