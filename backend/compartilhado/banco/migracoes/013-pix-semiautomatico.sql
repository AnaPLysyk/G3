-- Pix semiautomático: cidade do recebedor, txid exclusivo por cobrança e referência bancária única.
-- Segura em bancos novos e nos que já aplicaram 009/010 (IF NOT EXISTS em tudo).

ALTER TABLE configuracao_pix ADD COLUMN IF NOT EXISTS cidade VARCHAR(60) NOT NULL DEFAULT '';

ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS txid VARCHAR(25);
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS referencia_bancaria VARCHAR(120);

-- Uma referência bancária não aprova duas cobranças; um txid não pertence a duas cobranças.
CREATE UNIQUE INDEX IF NOT EXISTS pagamentos_txid_unico ON pagamentos (txid) WHERE txid IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS pagamentos_referencia_bancaria_unica ON pagamentos (referencia_bancaria) WHERE referencia_bancaria IS NOT NULL;