ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS plano_valor_centavos integer, ADD COLUMN IF NOT EXISTS plano_periodicidade text, ADD COLUMN IF NOT EXISTS plano_limite_sites integer;
