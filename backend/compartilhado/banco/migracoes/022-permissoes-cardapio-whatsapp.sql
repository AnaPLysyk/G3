-- Permissões opcionais: NULL mantém o acesso dos planos existentes.
ALTER TABLE planos ADD COLUMN IF NOT EXISTS cardapio_disponivel BOOLEAN;
ALTER TABLE planos ADD COLUMN IF NOT EXISTS whatsapp_disponivel BOOLEAN;
