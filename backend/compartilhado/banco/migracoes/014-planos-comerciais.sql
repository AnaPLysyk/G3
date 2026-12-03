-- Planos comerciais da evolução G3: Essencial, Designer + 1 site e Designer + 1 site + manutenção.
-- Não destrutiva: colunas novas com padrão e seed ON CONFLICT DO NOTHING. Nenhuma assinatura é alterada:
-- valor, periodicidade e limite são cópia do plano na contratação e continuam valendo para quem já contratou.
-- O Profissional legado permanece na tabela (as assinaturas existentes referenciam o id), mas sai da vitrine.

ALTER TABLE planos ADD COLUMN IF NOT EXISTS valor_criacao_centavos INTEGER NOT NULL DEFAULT 0 CHECK (valor_criacao_centavos >= 0);
ALTER TABLE planos ADD COLUMN IF NOT EXISTS limite_manutencao INTEGER NOT NULL DEFAULT 0 CHECK (limite_manutencao >= 0);
ALTER TABLE planos ADD COLUMN IF NOT EXISTS servicos_inclusos TEXT[] NOT NULL DEFAULT '{}';

-- Valores mensais demonstrativos, editáveis pela administração. A criação inicial começa em 0 (a administração
-- configura o valor combinado); o limite de manutenção do plano com manutenção nasce demonstrativo em 4.
INSERT INTO planos (id, nome, descricao, valor_centavos, periodicidade, limite_sites_publicados, valor_criacao_centavos, limite_manutencao, servicos_inclusos) VALUES
  ('essencial', 'Essencial', 'Um site publicado com editor completo, hospedagem, endereço personalizado, edições e republicações.', 2990, 'mensal', 1, 0, 0,
    ARRAY['Editor completo', 'Hospedagem', 'Endereço personalizado', 'Edições e republicações']),
  ('designer', 'Designer + 1 site', 'Criação personalizada pela equipe G3, identidade visual, hospedagem e editor disponível ao proprietário.', 4990, 'mensal', 1, 0, 0,
    ARRAY['Criação personalizada pela equipe G3', 'Identidade visual personalizada', 'Hospedagem', 'Editor do proprietário']),
  ('designer-manutencao', 'Designer + 1 site + manutenção', 'Tudo do Designer, mais manutenção de conteúdo com solicitações pela plataforma e suporte conforme condições da administração.', 9990, 'mensal', 1, 0, 4,
    ARRAY['Criação personalizada pela equipe G3', 'Identidade visual personalizada', 'Hospedagem', 'Editor do proprietário', 'Manutenção de conteúdo', 'Solicitações pela plataforma'])
ON CONFLICT (id) DO NOTHING;

UPDATE planos SET disponivel = FALSE WHERE id = 'profissional';

-- Só corrige a descrição se ela ainda for a original da migração 009; edições da administração são preservadas.
UPDATE planos SET descricao = 'Criar, editar e salvar rascunhos à vontade. A primeira publicação inaugura 30 dias de período gratuito com 1 site no ar.'
WHERE id = 'gratuito' AND descricao = 'Criar, editar, pré-visualizar e salvar rascunhos. A publicação exige o plano Profissional.';

-- Reversão manual (não executada automaticamente):
--   UPDATE planos SET disponivel = TRUE WHERE id = 'profissional';
--   DELETE FROM planos WHERE id IN ('essencial', 'designer', 'designer-manutencao');
--   ALTER TABLE planos DROP COLUMN valor_criacao_centavos, DROP COLUMN limite_manutencao, DROP COLUMN servicos_inclusos;