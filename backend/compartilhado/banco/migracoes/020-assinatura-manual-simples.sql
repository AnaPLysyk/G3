-- Oferta simples de R$ 19,90 e evidências do fluxo manual: aceite separado e nome do pagador.

ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS plano_id VARCHAR(40) REFERENCES planos(id);
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS aceite_assinatura_em TIMESTAMPTZ;
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS nome_pagador VARCHAR(120);

-- Pagamentos antigos recebem o plano da assinatura como referência histórica, sem inventar aceite.
UPDATE pagamentos p
   SET plano_id = a.plano_id
  FROM assinaturas a
 WHERE p.assinatura_id = a.id
   AND p.plano_id IS NULL;

-- Só ajusta a oferta padrão conhecida. Personalizações administrativas diferentes são preservadas.
UPDATE planos
   SET nome = 'Site no ar',
       descricao = 'Mantenha um site publicado no Prumo e continue editando e republicando quando quiser.',
       valor_centavos = 1990,
       periodicidade = 'mensal',
       limite_sites_publicados = 1,
       valor_criacao_centavos = 0,
       limite_manutencao = 0,
       servicos_inclusos = ARRAY['Hospedagem incluída', 'Endereço público no Prumo', 'Edições e republicações'],
       disponivel = TRUE,
       atualizado_em = NOW()
 WHERE id = 'essencial'
   AND valor_centavos = 2990;

-- Os serviços sob medida continuam no histórico e no painel administrativo, mas saem da contratação comum.
UPDATE planos SET disponivel = FALSE, atualizado_em = NOW()
 WHERE id IN ('designer', 'designer-manutencao')
   AND disponivel = TRUE;

-- Reversão manual: reative os planos desejados e restaure o preço anterior somente se a administração decidir.
