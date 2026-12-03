-- Converte instalações que já aplicaram a fundação comercial 009 para o fluxo de Pix manual.
-- É segura também em bancos novos, nos quais a 009 já contém estas colunas.

CREATE TABLE IF NOT EXISTS configuracao_pix (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  chave VARCHAR(200) NOT NULL DEFAULT '',
  nome_recebedor VARCHAR(120) NOT NULL DEFAULT '',
  qr_code TEXT NOT NULL DEFAULT '',
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO configuracao_pix (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;

ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS metodo VARCHAR(20) NOT NULL DEFAULT 'pix_manual';
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS informado_em TIMESTAMPTZ;
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS confirmado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL;

ALTER TABLE pagamentos DROP CONSTRAINT IF EXISTS pagamentos_status_check;
ALTER TABLE pagamentos ADD CONSTRAINT pagamentos_status_check
  CHECK (status IN ('pendente', 'informado', 'pago', 'falhou', 'estornado'));

ALTER TABLE pagamentos DROP CONSTRAINT IF EXISTS pagamentos_metodo_check;
ALTER TABLE pagamentos ADD CONSTRAINT pagamentos_metodo_check CHECK (metodo IN ('pix_manual'));
