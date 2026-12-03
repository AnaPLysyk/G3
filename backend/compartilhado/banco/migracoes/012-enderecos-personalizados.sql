-- Endereços públicos personalizáveis: o site troca de endereço e o antigo vira um alias do mesmo dono.
-- A unicidade do endereço ativo já existe (portfolios.endereco UNIQUE, migração 001). Aqui cada alias
-- também é único e guarda o dono: enquanto o site existir, ninguém mais pode usar o endereço antigo.
-- A troca é transacional no repositório (trava por endereço), então alias e endereço ativo nunca colidem.
CREATE TABLE IF NOT EXISTS aliases_endereco (
  endereco VARCHAR(80) PRIMARY KEY,
  portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS aliases_endereco_portfolio_idx ON aliases_endereco (portfolio_id);

-- Reversão manual:
--   DROP TABLE aliases_endereco;