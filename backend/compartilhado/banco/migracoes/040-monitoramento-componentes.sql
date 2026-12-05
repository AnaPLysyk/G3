ALTER TABLE eventos_desempenho_site DROP CONSTRAINT IF EXISTS eventos_desempenho_site_tipo_check;
ALTER TABLE eventos_desempenho_site ADD CONSTRAINT eventos_desempenho_site_tipo_check CHECK (tipo IN ('acesso','interacao','pedido','whatsapp','permanencia','observacao'));
ALTER TABLE eventos_desempenho_site ADD COLUMN IF NOT EXISTS componente_id VARCHAR(160), ADD COLUMN IF NOT EXISTS pagina_id VARCHAR(160), ADD COLUMN IF NOT EXISTS acao VARCHAR(40);
ALTER TABLE eventos_desempenho_site DROP CONSTRAINT IF EXISTS eventos_desempenho_site_duracao_check;
ALTER TABLE eventos_desempenho_site ADD CONSTRAINT eventos_desempenho_site_duracao_check CHECK (
 ((tipo='permanencia' OR (tipo='observacao' AND acao='video_tempo')) AND duracao_ms IS NOT NULL AND duracao_ms BETWEEN 1 AND 30000)
 OR ((tipo<>'permanencia' AND (tipo<>'observacao' OR acao IS DISTINCT FROM 'video_tempo')) AND duracao_ms IS NULL)
);
CREATE INDEX IF NOT EXISTS eventos_desempenho_componentes_idx ON eventos_desempenho_site(portfolio_id,criado_em,componente_id) WHERE componente_id IS NOT NULL;
