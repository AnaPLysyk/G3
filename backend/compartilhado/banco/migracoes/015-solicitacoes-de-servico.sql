-- Solicitações de serviço (design e manutenção): estrutura simples, sem CRM.
-- A dona do site pede; a administração responde e muda o status. Nada aqui altera o site sozinho.

CREATE TABLE IF NOT EXISTS solicitacoes_servico (
  id UUID PRIMARY KEY,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  -- Endereço público no momento da solicitação (foto; o id interno do site não muda em renomeações).
  endereco VARCHAR(80) NOT NULL,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('design', 'manutencao')),
  descricao VARCHAR(1000) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'solicitado' CHECK (status IN ('solicitado', 'em_andamento', 'concluido', 'cancelado')),
  resposta VARCHAR(1000),
  criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  respondida_em TIMESTAMPTZ,
  respondida_por UUID REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS solicitacoes_servico_usuario_idx ON solicitacoes_servico (usuario_id, criada_em DESC);
CREATE INDEX IF NOT EXISTS solicitacoes_servico_portfolio_idx ON solicitacoes_servico (portfolio_id);

-- Uma solicitação de design aberta por site: pedidos simultâneos não duplicam a fila.
-- "Aberta" = solicitado ou em_andamento; concluída/cancelada libera o site para um novo pedido.
CREATE UNIQUE INDEX IF NOT EXISTS solicitacoes_servico_design_aberta_unica
  ON solicitacoes_servico (portfolio_id)
  WHERE tipo = 'design' AND status IN ('solicitado', 'em_andamento');

-- Reversão manual:
--   DROP TABLE solicitacoes_servico;