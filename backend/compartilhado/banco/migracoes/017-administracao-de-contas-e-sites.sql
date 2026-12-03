-- Administração de contas e sites: exclusão lógica de conta e suspensão de um site específico.
-- Não destrutiva: nenhum dado é apagado. Compatível com a versão anterior do código durante o deploy
-- (a versão antiga só lê status 'ativo' e 'bloqueado'; contas 'removido' só existem depois do novo código).
-- A auditoria das operações reaproveita a tabela auditoria_comercial (migração 009).

-- Conta removida logicamente: não entra, não publica, site fora do ar; histórico financeiro preservado.
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_status_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_status_check CHECK (status IN ('ativo', 'bloqueado', 'removido'));

-- Suspensão de um site (não da conta inteira). Uma linha por site; reativar preenche reativado_em.
CREATE TABLE IF NOT EXISTS sites_suspensos (
  portfolio_id UUID PRIMARY KEY REFERENCES portfolios(id) ON DELETE CASCADE,
  motivo VARCHAR(300) NOT NULL,
  suspenso_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  suspenso_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reativado_em TIMESTAMPTZ,
  reativado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  justificativa_reativacao VARCHAR(300)
);

-- Reversão manual (só se nenhuma conta estiver 'removido'):
--   DROP TABLE sites_suspensos;
--   ALTER TABLE usuarios DROP CONSTRAINT usuarios_status_check;
--   ALTER TABLE usuarios ADD CONSTRAINT usuarios_status_check CHECK (status IN ('ativo', 'bloqueado'));
