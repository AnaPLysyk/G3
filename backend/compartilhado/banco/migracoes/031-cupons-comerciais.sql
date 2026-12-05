CREATE TABLE IF NOT EXISTS cupons_comerciais (
  codigo VARCHAR(32) PRIMARY KEY,
  dados JSONB NOT NULL
);
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS cupom_codigo VARCHAR(32);
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS desconto_centavos INTEGER CHECK (desconto_centavos >= 0);
