-- A dona do site escolhe se ele aparece na página de exemplos (começa desligado).
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS em_exemplos BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS portfolios_em_exemplos_idx
  ON portfolios (atualizado_em DESC)
  WHERE publicado AND em_exemplos;
