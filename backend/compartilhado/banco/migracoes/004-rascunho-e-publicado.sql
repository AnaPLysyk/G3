-- Rascunho separado da versão publicada.
-- "conteudo" passa a ser o RASCUNHO (o que a dona edita); "conteudo_publicado" é a versão que o
-- visitante vê. Antes desta migration os dois eram a mesma coisa: quem já estava publicado
-- começa com publicada = rascunho, sem perder nada.
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS conteudo_publicado JSONB;

UPDATE portfolios SET conteudo_publicado = conteudo WHERE publicado AND conteudo_publicado IS NULL;

-- Reversão segura (rodar à mão, nesta ordem, antes de voltar a versão anterior da aplicação):
--   UPDATE portfolios SET conteudo = conteudo_publicado WHERE publicado AND conteudo_publicado IS NOT NULL;
--   ALTER TABLE portfolios DROP COLUMN conteudo_publicado;
-- A migration só acrescenta uma coluna: a versão anterior da aplicação continua funcionando com ela
-- presente (ignora a coluna e lê "conteudo"). O primeiro UPDATE da reversão troca os rascunhos
-- pela versão publicada, que é o que a versão anterior tratava como o conteúdo do site.
