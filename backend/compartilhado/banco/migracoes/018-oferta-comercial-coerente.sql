-- Ajusta somente os textos originais dos planos comerciais para descrever o que o Prumo entrega hoje.
-- Preços, periodicidade, limites e planos já personalizados pela administração são preservados.

UPDATE planos
   SET descricao = 'Um site publicado com editor visual, hospedagem, endereço público próprio no Prumo e assistente configurável.',
       servicos_inclusos = ARRAY['Editor visual completo', 'Hospedagem incluída', 'Endereço público no Prumo', 'Assistente configurável', 'Edições e republicações'],
       atualizado_em = NOW()
 WHERE id = 'essencial'
   AND nome = 'Essencial'
   AND descricao = 'Um site publicado com editor completo, hospedagem, endereço personalizado, edições e republicações.'
   AND servicos_inclusos = ARRAY['Editor completo', 'Hospedagem', 'Endereço personalizado', 'Edições e republicações'];

UPDATE planos
   SET nome = 'Sob medida',
       descricao = 'Tudo do Essencial, mais criação inicial personalizada e identidade visual pela equipe G3. A criação é orçada e cobrada à parte da mensalidade.',
       servicos_inclusos = ARRAY['Tudo do Essencial', 'Criação personalizada pela equipe G3', 'Identidade visual personalizada', 'Editor do proprietário'],
       atualizado_em = NOW()
 WHERE id = 'designer'
   AND nome = 'Designer + 1 site'
   AND descricao = 'Criação personalizada pela equipe G3, identidade visual, hospedagem e editor disponível ao proprietário.'
   AND servicos_inclusos = ARRAY['Criação personalizada pela equipe G3', 'Identidade visual personalizada', 'Hospedagem', 'Editor do proprietário'];

UPDATE planos
   SET nome = 'Sob medida + manutenção',
       descricao = 'Tudo do Sob medida, mais manutenção de conteúdo com solicitações acompanhadas pela plataforma.',
       servicos_inclusos = ARRAY['Tudo do Sob medida', 'Criação personalizada pela equipe G3', 'Manutenção de conteúdo', 'Solicitações pela plataforma'],
       atualizado_em = NOW()
 WHERE id = 'designer-manutencao'
   AND nome = 'Designer + 1 site + manutenção'
   AND descricao = 'Tudo do Designer, mais manutenção de conteúdo com solicitações pela plataforma e suporte conforme condições da administração.'
   AND servicos_inclusos = ARRAY['Criação personalizada pela equipe G3', 'Identidade visual personalizada', 'Hospedagem', 'Editor do proprietário', 'Manutenção de conteúdo', 'Solicitações pela plataforma'];

-- Reversão manual: restaure os nomes, descrições e serviços da migration 014 apenas se a administração
-- ainda não tiver personalizado esses campos depois desta atualização.
