-- Permissao explicita de design; NULL preserva a interpretacao dos planos legados.
ALTER TABLE planos ADD COLUMN IF NOT EXISTS design_disponivel BOOLEAN;
