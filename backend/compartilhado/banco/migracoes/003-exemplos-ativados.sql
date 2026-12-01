-- A opção passa a vir ligada: inclui contas existentes e futuras, salvo quando a dona desmarcar.
UPDATE portfolios SET em_exemplos = TRUE WHERE em_exemplos = FALSE;

ALTER TABLE portfolios ALTER COLUMN em_exemplos SET DEFAULT TRUE;
