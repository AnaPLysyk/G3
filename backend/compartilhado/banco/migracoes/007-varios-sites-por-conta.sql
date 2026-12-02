-- Uma conta pode ter vários sites. O endereço continua único; o site mais antigo é o "principal".
ALTER TABLE portfolios DROP CONSTRAINT IF EXISTS portfolios_usuario_id_key;
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW();
CREATE INDEX IF NOT EXISTS portfolios_usuario_id_idx ON portfolios (usuario_id, criado_em);

-- Reversão manual (só se cada conta tiver um único site):
--   DROP INDEX portfolios_usuario_id_idx;
--   ALTER TABLE portfolios DROP COLUMN criado_em;
--   ALTER TABLE portfolios ADD CONSTRAINT portfolios_usuario_id_key UNIQUE (usuario_id);
