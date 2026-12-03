-- Primeira fundação comercial: planos, assinaturas, pagamentos, acesso cortesia e trilha de auditoria.
-- Migração não destrutiva: só cria tabelas novas e dois planos de configuração. Nenhum site é despublicado.
-- Valores sempre em centavos (inteiro). Nenhum pagamento ou assinatura fictício é criado aqui.

CREATE TABLE IF NOT EXISTS planos (
  id VARCHAR(30) PRIMARY KEY,
  nome VARCHAR(60) NOT NULL,
  descricao VARCHAR(300) NOT NULL DEFAULT '',
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos >= 0),
  periodicidade VARCHAR(10) NOT NULL DEFAULT 'mensal' CHECK (periodicidade IN ('mensal', 'anual')),
  limite_sites_publicados INTEGER NOT NULL CHECK (limite_sites_publicados >= 0),
  disponivel BOOLEAN NOT NULL DEFAULT TRUE,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Planos iniciais. O valor do Profissional (R$ 29,90) é demonstrativo e a administração pode alterá-lo.
INSERT INTO planos (id, nome, descricao, valor_centavos, periodicidade, limite_sites_publicados) VALUES
  ('gratuito', 'Gratuito', 'Criar, editar, pré-visualizar e salvar rascunhos. A publicação exige o plano Profissional.', 0, 'mensal', 0),
  ('profissional', 'Profissional', 'Tudo do Gratuito, mais a publicação de um site com hospedagem e endereço público exclusivo.', 2990, 'mensal', 1)
ON CONFLICT (id) DO NOTHING;

-- Uma assinatura por conta. Valor, periodicidade e limite são uma CÓPIA do plano no momento da contratação:
-- mudar o preço de um plano não altera contratos já existentes.
-- "Vencida" não é gravada: é calculada quando proximo_vencimento já passou.
CREATE TABLE IF NOT EXISTS assinaturas (
  id UUID PRIMARY KEY,
  usuario_id UUID NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
  plano_id VARCHAR(30) NOT NULL REFERENCES planos(id),
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos >= 0),
  periodicidade VARCHAR(10) NOT NULL CHECK (periodicidade IN ('mensal', 'anual')),
  limite_sites_publicados INTEGER NOT NULL CHECK (limite_sites_publicados >= 0),
  status VARCHAR(12) NOT NULL CHECK (status IN ('pendente', 'ativa', 'cancelada')),
  proximo_vencimento TIMESTAMPTZ,
  criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Configuração do Pix manual. Há uma linha única; nenhuma credencial bancária é armazenada.
CREATE TABLE IF NOT EXISTS configuracao_pix (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  chave VARCHAR(200) NOT NULL DEFAULT '',
  nome_recebedor VARCHAR(120) NOT NULL DEFAULT '',
  qr_code TEXT NOT NULL DEFAULT '',
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO configuracao_pix (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;

-- Solicitações Pix. A pessoa informa o pagamento; somente a administradora pode confirmá-lo.
CREATE TABLE IF NOT EXISTS pagamentos (
  id UUID PRIMARY KEY,
  assinatura_id UUID NOT NULL REFERENCES assinaturas(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
  moeda CHAR(3) NOT NULL DEFAULT 'BRL',
  status VARCHAR(12) NOT NULL CHECK (status IN ('pendente', 'informado', 'pago', 'falhou', 'estornado')),
  metodo VARCHAR(20) NOT NULL DEFAULT 'pix_manual' CHECK (metodo IN ('pix_manual')),
  referencia_externa VARCHAR(80) UNIQUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  informado_em TIMESTAMPTZ,
  pago_em TIMESTAMPTZ,
  confirmado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS pagamentos_usuario_idx ON pagamentos (usuario_id, criado_em DESC);

-- Autorização de acesso concedida pela administração. É separada do financeiro: cortesia nunca vira pagamento.
-- Uma cortesia ativa por conta (revogada_em IS NULL); o histórico fica guardado.
CREATE TABLE IF NOT EXISTS cortesias (
  id UUID PRIMARY KEY,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  limite_sites_publicados INTEGER NOT NULL CHECK (limite_sites_publicados >= 1),
  justificativa VARCHAR(300) NOT NULL,
  concedida_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  concedida_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revogada_em TIMESTAMPTZ,
  revogada_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  justificativa_revogacao VARCHAR(300)
);
CREATE UNIQUE INDEX IF NOT EXISTS cortesias_ativa_idx ON cortesias (usuario_id) WHERE revogada_em IS NULL;

-- Quem fez o quê na área Comercial (Pix, confirmações, cortesias e mudanças de plano).
CREATE TABLE IF NOT EXISTS auditoria_comercial (
  id UUID PRIMARY KEY,
  administradora_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  acao VARCHAR(40) NOT NULL,
  alvo VARCHAR(80) NOT NULL,
  detalhes JSONB NOT NULL DEFAULT '{}'::jsonb,
  criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- POLÍTICA DE TRANSIÇÃO: quem já tinha site publicado antes dos planos continua no ar.
-- Cada conta comum com site publicado recebe uma cortesia com a quantidade de sites que já tem publicados,
-- registrada como "transição" (sem administradora responsável). A administração pode revogá-la depois.
INSERT INTO cortesias (id, usuario_id, limite_sites_publicados, justificativa, concedida_por)
SELECT gen_random_uuid(), p.usuario_id, COUNT(*)::int,
       'Transição para planos: o site já estava publicado antes da assinatura existir.', NULL
  FROM portfolios p
  JOIN usuarios u ON u.id = p.usuario_id
 WHERE p.publicado AND u.papel <> 'administradora'
 GROUP BY p.usuario_id
ON CONFLICT DO NOTHING;

-- Reversão manual:
--   DROP TABLE auditoria_comercial, cortesias, pagamentos, configuracao_pix, assinaturas, planos;
