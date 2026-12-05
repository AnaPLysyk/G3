ALTER TABLE eventos_desempenho_site DROP CONSTRAINT IF EXISTS eventos_desempenho_site_tipo_check;
ALTER TABLE eventos_desempenho_site ADD CONSTRAINT eventos_desempenho_site_tipo_check CHECK (tipo IN ('acesso','interacao','pedido','whatsapp','permanencia'));
ALTER TABLE eventos_desempenho_site ADD COLUMN IF NOT EXISTS duracao_ms INTEGER;
ALTER TABLE eventos_desempenho_site ADD CONSTRAINT eventos_desempenho_site_duracao_check CHECK ((tipo='permanencia' AND duracao_ms IS NOT NULL AND duracao_ms BETWEEN 1 AND 30000) OR (tipo<>'permanencia' AND duracao_ms IS NULL));
