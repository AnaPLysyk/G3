-- Uma linha por site: serializa a mutação da agenda, mesmo com várias instâncias da API.
-- Exclusão do site remove reservas, conversas e fila vinculadas.
CREATE TABLE IF NOT EXISTS agendas_atendimento (
  portfolio_id UUID PRIMARY KEY REFERENCES portfolios(id) ON DELETE CASCADE,
  dados JSONB NOT NULL DEFAULT '{"reservas":[],"eventos":[],"avisos":[]}'::jsonb,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT agendas_dados_objeto CHECK (jsonb_typeof(dados) = 'object')
);
