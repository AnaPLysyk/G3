-- Período gratuito de 30 dias, avisos de vencimento e suspensão administrativa.
-- Não destrutiva: nenhum site é despublicado nem apagado aqui.

-- Um período experimental por conta. A linha nasce na PRIMEIRA publicação bem-sucedida
-- e nunca é reiniciada: excluir, recriar ou despublicar o site não muda estas datas.
CREATE TABLE IF NOT EXISTS periodo_gratuito (
  usuario_id UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  iniciado_em TIMESTAMPTZ NOT NULL,
  vence_em TIMESTAMPTZ NOT NULL
);

-- Deduplicação dos avisos de vencimento (7, 3 e 1 dia antes). A chave primária composta
-- garante que cada marco seja enviado uma única vez por conta, mesmo com schedulers concorrentes.
CREATE TABLE IF NOT EXISTS notificacoes_vencimento (
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  marco VARCHAR(10) NOT NULL,
  enviada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (usuario_id, marco)
);

-- Suspensão manual pela administração, com justificativa. Uma linha por conta;
-- reativar preenche reativada_em (o histórico completo fica na auditoria comercial).
CREATE TABLE IF NOT EXISTS suspensoes_administrativas (
  usuario_id UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  justificativa VARCHAR(300) NOT NULL,
  suspensa_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  suspensa_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reativada_em TIMESTAMPTZ,
  reativada_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  justificativa_reativacao VARCHAR(300)
);

-- Reversão manual:
--   DROP TABLE notificacoes_vencimento, suspensoes_administrativas, periodo_gratuito;