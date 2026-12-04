-- =============================================================================
-- AppCondominium — DEV ONLY — Moradores fictícios para teste da Fase 2 (encomendas)
-- NÃO executar em RDS/produção. Sem Senha/e-mail; não dispara convites.
-- =============================================================================
-- Workbench: ajuste @filtro_condominio, execute o script inteiro, leia Diagnostico
-- e a conferência final (exatamente 4 moradores em 2 unidades).
-- =============================================================================

-- USE condominium;

SET @filtro_condominio := '%Condomínio Sistema%';
SET @marca_nome := 'TESTE ENC F2%';
SET @data_inicio := '2020-01-01';

-- CPFs exclusivos de teste (válidos; prefixo 900200 = DEV encomendas F2)
SET @cpf_u1a := '90020001118';
SET @cpf_u1b := '90020001207';
SET @cpf_u2a := '90020001380';
SET @cpf_u2b := '90020001460';

DROP PROCEDURE IF EXISTS `dev_enc_f2_seed_moradores`;

DELIMITER $$

CREATE PROCEDURE `dev_enc_f2_seed_moradores`()
BEGIN
  DECLARE v_id_cond INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_u1 INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_u2 INT UNSIGNED DEFAULT NULL;
  DECLARE v_qtd_unidades INT UNSIGNED DEFAULT 0;
  DECLARE v_papel_morador INT UNSIGNED DEFAULT NULL;
  DECLARE v_escopo_unidade TINYINT UNSIGNED DEFAULT 2;
  DECLARE v_msg VARCHAR(500);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  SELECT c.`IdCondominio`
  INTO v_id_cond
  FROM `Condominio` c
  WHERE c.`Ativo` = 1 AND c.`Nome` LIKE @filtro_condominio
  ORDER BY c.`IdCondominio`
  LIMIT 1;

  SELECT COUNT(*)
  INTO v_qtd_unidades
  FROM `Unidade` u
  WHERE u.`IdCondominio` = v_id_cond;

  SELECT u.`IdUnidade`
  INTO v_id_u1
  FROM `Unidade` u
  WHERE u.`IdCondominio` = v_id_cond
  ORDER BY u.`Numero`, u.`IdUnidade`
  LIMIT 1;

  SELECT u.`IdUnidade`
  INTO v_id_u2
  FROM `Unidade` u
  WHERE u.`IdCondominio` = v_id_cond AND u.`IdUnidade` <> IFNULL(v_id_u1, 0)
  ORDER BY u.`Numero`, u.`IdUnidade`
  LIMIT 1;

  SELECT pv.`CodigoPapelVinculo`
  INTO v_papel_morador
  FROM `PapelVinculo` pv
  WHERE pv.`Descricao` = 'Morador' AND pv.`EscopoPapel` = v_escopo_unidade
  LIMIT 1;

  IF v_id_cond IS NULL THEN
    SET v_msg = 'Condomínio ativo não encontrado — ajuste @filtro_condominio.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF v_qtd_unidades < 2 OR v_id_u1 IS NULL OR v_id_u2 IS NULL OR v_id_u1 = v_id_u2 THEN
    SET v_msg = 'O condomínio selecionado precisa de pelo menos 2 unidades distintas.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF v_papel_morador IS NULL THEN
    SET v_msg = 'Catálogo PapelVinculo sem Morador com EscopoPapel=2 (unidade).';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF EXISTS (
    SELECT 1 FROM `PapelVinculo` pv
    WHERE pv.`CodigoPapelVinculo` = v_papel_morador
      AND (pv.`Descricao` <> 'Morador' OR pv.`EscopoPapel` <> v_escopo_unidade)
  ) THEN
    SET v_msg = 'Código de papel Morador diverge do catálogo (esperado Morador, escopo unidade).';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF EXISTS (
    SELECT 1 FROM `Pessoa` p
    WHERE p.`CPFCNPJ` IN (@cpf_u1a, @cpf_u1b, @cpf_u2a, @cpf_u2b)
      AND p.`Nome` NOT LIKE @marca_nome
  ) THEN
    SET v_msg = 'CPF de teste já usado por pessoa fora do conjunto TESTE ENC F2 — abortado.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  START TRANSACTION;

  INSERT INTO `Pessoa` (`CPFCNPJ`, `Nome`, `Telefone`)
  SELECT @cpf_u1a, 'TESTE ENC F2 — Morador U1-A', '11990000001'
  FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM `Pessoa` p WHERE p.`CPFCNPJ` = @cpf_u1a);

  INSERT INTO `Pessoa` (`CPFCNPJ`, `Nome`, `Telefone`)
  SELECT @cpf_u1b, 'TESTE ENC F2 — Morador U1-B', '11990000002'
  FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM `Pessoa` p WHERE p.`CPFCNPJ` = @cpf_u1b);

  INSERT INTO `Pessoa` (`CPFCNPJ`, `Nome`, `Telefone`)
  SELECT @cpf_u2a, 'TESTE ENC F2 — Morador U2-A', '11990000003'
  FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM `Pessoa` p WHERE p.`CPFCNPJ` = @cpf_u2a);

  INSERT INTO `Pessoa` (`CPFCNPJ`, `Nome`, `Telefone`)
  SELECT @cpf_u2b, 'TESTE ENC F2 — Morador U2-B', '11990000004'
  FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM `Pessoa` p WHERE p.`CPFCNPJ` = @cpf_u2b);

  INSERT INTO `pessoafisica` (`IdPessoa`, `DataNascimento`, `email`, `Senha`)
  SELECT p.`IdPessoa`, '1990-06-15', NULL, NULL
  FROM `Pessoa` p
  WHERE p.`CPFCNPJ` IN (@cpf_u1a, @cpf_u1b, @cpf_u2a, @cpf_u2b)
    AND p.`Nome` LIKE @marca_nome
    AND NOT EXISTS (SELECT 1 FROM `pessoafisica` pf WHERE pf.`IdPessoa` = p.`IdPessoa`);

  INSERT INTO `PessoaVinculo` (
    `IdPessoa`, `CodigoPapelVinculo`, `IdCondominio`, `IdUnidade`,
    `DataInicio`, `DataFim`, `Responsavel`, `Observacao`
  )
  SELECT p.`IdPessoa`, v_papel_morador, v_id_cond, v_id_u1, @data_inicio, NULL, 0,
         'DEV TESTE F2 encomendas — morador fictício'
  FROM `Pessoa` p
  WHERE p.`CPFCNPJ` = @cpf_u1a AND p.`Nome` LIKE @marca_nome
    AND NOT EXISTS (
      SELECT 1 FROM `PessoaVinculo` v
      WHERE v.`IdPessoa` = p.`IdPessoa` AND v.`IdUnidade` = v_id_u1
        AND v.`CodigoPapelVinculo` = v_papel_morador AND v.`DataFim` IS NULL
        AND v.`IdCondominio` = v_id_cond
    );

  INSERT INTO `PessoaVinculo` (
    `IdPessoa`, `CodigoPapelVinculo`, `IdCondominio`, `IdUnidade`,
    `DataInicio`, `DataFim`, `Responsavel`, `Observacao`
  )
  SELECT p.`IdPessoa`, v_papel_morador, v_id_cond, v_id_u1, @data_inicio, NULL, 0,
         'DEV TESTE F2 encomendas — morador fictício'
  FROM `Pessoa` p
  WHERE p.`CPFCNPJ` = @cpf_u1b AND p.`Nome` LIKE @marca_nome
    AND NOT EXISTS (
      SELECT 1 FROM `PessoaVinculo` v
      WHERE v.`IdPessoa` = p.`IdPessoa` AND v.`IdUnidade` = v_id_u1
        AND v.`CodigoPapelVinculo` = v_papel_morador AND v.`DataFim` IS NULL
        AND v.`IdCondominio` = v_id_cond
    );

  INSERT INTO `PessoaVinculo` (
    `IdPessoa`, `CodigoPapelVinculo`, `IdCondominio`, `IdUnidade`,
    `DataInicio`, `DataFim`, `Responsavel`, `Observacao`
  )
  SELECT p.`IdPessoa`, v_papel_morador, v_id_cond, v_id_u2, @data_inicio, NULL, 0,
         'DEV TESTE F2 encomendas — morador fictício'
  FROM `Pessoa` p
  WHERE p.`CPFCNPJ` = @cpf_u2a AND p.`Nome` LIKE @marca_nome
    AND NOT EXISTS (
      SELECT 1 FROM `PessoaVinculo` v
      WHERE v.`IdPessoa` = p.`IdPessoa` AND v.`IdUnidade` = v_id_u2
        AND v.`CodigoPapelVinculo` = v_papel_morador AND v.`DataFim` IS NULL
        AND v.`IdCondominio` = v_id_cond
    );

  INSERT INTO `PessoaVinculo` (
    `IdPessoa`, `CodigoPapelVinculo`, `IdCondominio`, `IdUnidade`,
    `DataInicio`, `DataFim`, `Responsavel`, `Observacao`
  )
  SELECT p.`IdPessoa`, v_papel_morador, v_id_cond, v_id_u2, @data_inicio, NULL, 0,
         'DEV TESTE F2 encomendas — morador fictício'
  FROM `Pessoa` p
  WHERE p.`CPFCNPJ` = @cpf_u2b AND p.`Nome` LIKE @marca_nome
    AND NOT EXISTS (
      SELECT 1 FROM `PessoaVinculo` v
      WHERE v.`IdPessoa` = p.`IdPessoa` AND v.`IdUnidade` = v_id_u2
        AND v.`CodigoPapelVinculo` = v_papel_morador AND v.`DataFim` IS NULL
        AND v.`IdCondominio` = v_id_cond
    );

  COMMIT;

  SELECT
    v_id_cond AS IdCondominio,
    v_id_u1 AS IdUnidade1,
    v_id_u2 AS IdUnidade2,
    v_papel_morador AS CodigoPapelMorador,
    pv.`Descricao` AS PapelDescricao,
    pv.`EscopoPapel` AS PapelEscopo,
    'OK — transação confirmada.' AS Diagnostico
  FROM `PapelVinculo` pv
  WHERE pv.`CodigoPapelVinculo` = v_papel_morador;
END$$

DELIMITER ;

CALL `dev_enc_f2_seed_moradores`();

DROP PROCEDURE IF EXISTS `dev_enc_f2_seed_moradores`;

-- Detalhe dos registros de teste no condomínio alvo
SELECT
  c.`Nome` AS Condominio,
  u.`Numero` AS Unidade,
  p.`Nome` AS Morador,
  p.`CPFCNPJ`,
  v.`IdVinculo`,
  pv.`Descricao` AS Papel,
  v.`DataInicio`,
  v.`DataFim`
FROM `PessoaVinculo` v
JOIN `Pessoa` p ON p.`IdPessoa` = v.`IdPessoa`
JOIN `Unidade` u ON u.`IdUnidade` = v.`IdUnidade`
JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
JOIN `PapelVinculo` pv ON pv.`CodigoPapelVinculo` = v.`CodigoPapelVinculo`
WHERE p.`Nome` LIKE @marca_nome
  AND p.`CPFCNPJ` IN (@cpf_u1a, @cpf_u1b, @cpf_u2a, @cpf_u2b)
  AND v.`DataFim` IS NULL
  AND c.`Nome` LIKE @filtro_condominio
ORDER BY u.`Numero`, p.`Nome`;

-- Conferência: exatamente 4 moradores ativos em 2 unidades do condomínio filtrado
SELECT
  COUNT(*) AS TotalMoradoresTeste,
  COUNT(DISTINCT v.`IdUnidade`) AS UnidadesDistintas,
  CASE
    WHEN COUNT(*) = 4 AND COUNT(DISTINCT v.`IdUnidade`) = 2 THEN 'OK — 4 moradores em 2 unidades.'
    ELSE 'INCOMPLETO — revise pré-requisitos ou reexecute após corrigir o ambiente.'
  END AS ConferenciaFinal
FROM `PessoaVinculo` v
JOIN `Pessoa` p ON p.`IdPessoa` = v.`IdPessoa`
JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
JOIN `PapelVinculo` pv ON pv.`CodigoPapelVinculo` = v.`CodigoPapelVinculo`
WHERE p.`Nome` LIKE @marca_nome
  AND p.`CPFCNPJ` IN (@cpf_u1a, @cpf_u1b, @cpf_u2a, @cpf_u2b)
  AND v.`DataFim` IS NULL
  AND pv.`Descricao` = 'Morador'
  AND pv.`EscopoPapel` = 2
  AND c.`Ativo` = 1
  AND c.`Nome` LIKE @filtro_condominio;