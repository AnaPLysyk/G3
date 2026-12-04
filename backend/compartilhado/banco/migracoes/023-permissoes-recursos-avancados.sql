-- NULL preserva o acesso anterior.
ALTER TABLE planos ADD COLUMN IF NOT EXISTS gamificacao_disponivel BOOLEAN;
ALTER TABLE planos ADD COLUMN IF NOT EXISTS cena3d_disponivel BOOLEAN;
ALTER TABLE planos ADD COLUMN IF NOT EXISTS efeitos_disponiveis BOOLEAN;
