-- Formulário de contato dos sites publicados: o visitante escreve, a dona lê e responde por e-mail.
-- Migração não destrutiva: só cria uma tabela nova; nada existente é alterado.
-- ip_hash é HMAC-SHA256: o banco guarda só o resumo do IP, nunca o endereço. Serve para o limite por IP.
-- aviso_enviado diz se o provedor de e-mail aceitou avisar a dona; a mensagem fica salva de qualquer forma.
-- Apagar o site apaga as mensagens dele (ON DELETE CASCADE).
CREATE TABLE IF NOT EXISTS mensagens_contato (
  id UUID PRIMARY KEY,
  portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  nome VARCHAR(80) NOT NULL,
  email VARCHAR(254) NOT NULL,
  mensagem VARCHAR(2000) NOT NULL,
  ip_hash CHAR(64) NOT NULL,
  criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  lida_em TIMESTAMPTZ,
  aviso_enviado BOOLEAN NOT NULL DEFAULT FALSE
);

-- A dona lista as mais recentes de um site; os limites contam por site e por IP numa janela de tempo.
CREATE INDEX IF NOT EXISTS mensagens_contato_portfolio_idx ON mensagens_contato (portfolio_id, criada_em DESC);
CREATE INDEX IF NOT EXISTS mensagens_contato_ip_idx ON mensagens_contato (ip_hash, criada_em);

-- Reversão manual:
--   DROP TABLE mensagens_contato;
