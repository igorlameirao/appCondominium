-- =============================================================================
-- AppCondominium — Reparo login duplo perfil (Administrador + Morador)
-- E-mail alvo: danilombravo@msn.com
--
-- Objetivo: o login só pergunta o perfil quando existem 2+ perfis no condomínio.
-- Para isso, no mesmo condomínio é necessário:
--   1) Vínculo de condomínio (sem unidade) com IdPerfil = Administrador (RBAC)
--   2) Vínculo em unidade com papel Morador (IdPerfil NULL — a API acrescenta Morador na lista)
--
-- Idempotente: reabre vínculo admin encerrado ou corrige IdPerfil; não duplica morador ativo.
-- Workbench: ajuste variáveis abaixo se precisar; rode o script inteiro e leia Diagnostico.
-- =============================================================================
-- USE condominium;

SET @email_login := 'danilombravo@msn.com';
SET @id_condominio := NULL;
SET @id_unidade := NULL;
SET @observacao_script := 'SCRIPT 20261218 — reparo login admin+morador (danilombravo@msn.com)';
SET @data_inicio := CURDATE();
SET @escopo_unidade := 2;
SET @codigo_funcionario := 14;

DROP PROCEDURE IF EXISTS `dev_reparar_login_admin_morador`;

DELIMITER $$

CREATE PROCEDURE `dev_reparar_login_admin_morador`()
BEGIN
  DECLARE v_id_pessoa INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_cond INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_unidade INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_perfil_admin INT UNSIGNED DEFAULT NULL;
  DECLARE v_papel_morador INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_vinculo_admin INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_vinculo_morador INT UNSIGNED DEFAULT NULL;
  DECLARE v_acao_admin VARCHAR(80) DEFAULT 'nenhuma';
  DECLARE v_acao_morador VARCHAR(80) DEFAULT 'nenhuma';
  DECLARE v_msg VARCHAR(500);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  SELECT pf.`IdPessoa`
  INTO v_id_pessoa
  FROM `pessoafisica` pf
  WHERE LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_login))
  LIMIT 1;

  IF v_id_pessoa IS NULL THEN
    SET v_msg = CONCAT('E-mail não encontrado em pessoafisica: ', @email_login);
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT pa.`IdPerfil`
  INTO v_id_perfil_admin
  FROM `PerfilAcesso` pa
  WHERE LOWER(TRIM(pa.`Descricao`)) = 'administrador'
  LIMIT 1;

  IF v_id_perfil_admin IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PerfilAcesso Administrador não encontrado.';
  END IF;

  SELECT pv.`CodigoPapelVinculo`
  INTO v_papel_morador
  FROM `PapelVinculo` pv
  WHERE pv.`Descricao` = 'Morador' AND pv.`EscopoPapel` = @escopo_unidade
  LIMIT 1;

  IF v_papel_morador IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PapelVinculo Morador (escopo unidade) não encontrado.';
  END IF;

  IF @id_condominio IS NOT NULL THEN
    SET v_id_cond = @id_condominio;
  ELSE
    SELECT v.`IdCondominio`
    INTO v_id_cond
    FROM `PessoaVinculo` v
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`DataInicio` <= CURDATE()
      AND (v.`DataFim` IS NULL OR v.`DataFim` >= CURDATE())
    ORDER BY
      (v.`IdUnidade` IS NOT NULL) DESC,
      v.`IdCondominio`
    LIMIT 1;
  END IF;

  IF v_id_cond IS NULL THEN
    SELECT v.`IdCondominio`
    INTO v_id_cond
    FROM `PessoaVinculo` v
    WHERE v.`IdPessoa` = v_id_pessoa
    ORDER BY v.`DataFim` IS NULL DESC, v.`IdVinculo` DESC
    LIMIT 1;
  END IF;

  IF v_id_cond IS NULL THEN
    SET v_msg = 'Nenhum PessoaVinculo para esta pessoa — defina @id_condominio manualmente.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF @id_unidade IS NOT NULL THEN
    SET v_id_unidade = @id_unidade;
  ELSE
    SELECT v.`IdUnidade`
    INTO v_id_unidade
    FROM `PessoaVinculo` v
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`IdCondominio` = v_id_cond
      AND v.`IdUnidade` IS NOT NULL
      AND v.`CodigoPapelVinculo` = v_papel_morador
      AND v.`DataInicio` <= CURDATE()
      AND (v.`DataFim` IS NULL OR v.`DataFim` >= CURDATE())
    ORDER BY v.`IdVinculo`
    LIMIT 1;
  END IF;

  IF v_id_unidade IS NULL THEN
    SELECT v.`IdUnidade`
    INTO v_id_unidade
    FROM `PessoaVinculo` v
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`IdCondominio` = v_id_cond
      AND v.`IdUnidade` IS NOT NULL
    ORDER BY v.`DataFim` IS NULL DESC, v.`IdVinculo` DESC
    LIMIT 1;
  END IF;

  IF v_id_unidade IS NULL THEN
    SET v_msg = CONCAT(
      'Sem unidade para vínculo Morador no condomínio ', v_id_cond,
      ' — defina @id_unidade (IdUnidade existente neste condomínio) e execute de novo.'
    );
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM `Unidade` u
    WHERE u.`IdUnidade` = v_id_unidade AND u.`IdCondominio` = v_id_cond
  ) THEN
    SET v_msg = 'IdUnidade não pertence ao IdCondominio escolhido.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  START TRANSACTION;

  SELECT v.`IdVinculo`
  INTO v_id_vinculo_admin
  FROM `PessoaVinculo` v
  WHERE v.`IdPessoa` = v_id_pessoa
    AND v.`IdCondominio` = v_id_cond
    AND v.`IdUnidade` IS NULL
    AND v.`CodigoPapelVinculo` = @codigo_funcionario
  ORDER BY v.`DataFim` IS NULL DESC, v.`IdVinculo` DESC
  LIMIT 1;

  IF v_id_vinculo_admin IS NOT NULL THEN
    UPDATE `PessoaVinculo` v
    SET
      v.`IdPerfil` = v_id_perfil_admin,
      v.`DataFim` = NULL,
      v.`DataInicio` = LEAST(IFNULL(v.`DataInicio`, @data_inicio), @data_inicio),
      v.`Responsavel` = 0,
      v.`Observacao` = COALESCE(v.`Observacao`, @observacao_script)
    WHERE v.`IdVinculo` = v_id_vinculo_admin;
    SET v_acao_admin = 'admin: vínculo Funcionário existente reativado/ajustado';
  ELSE
    INSERT INTO `PessoaVinculo` (
      `IdPessoa`, `CodigoPapelVinculo`, `IdCondominio`, `IdUnidade`,
      `IdPessoaRelacionada`, `DataInicio`, `DataFim`, `IdPerfil`, `Responsavel`, `Observacao`
    ) VALUES (
      v_id_pessoa, @codigo_funcionario, v_id_cond, NULL,
      NULL, @data_inicio, NULL, v_id_perfil_admin, 0, @observacao_script
    );
    SET v_id_vinculo_admin = LAST_INSERT_ID();
    SET v_acao_admin = 'admin: novo vínculo Funcionário + Administrador criado';
  END IF;

  SELECT v.`IdVinculo`
  INTO v_id_vinculo_morador
  FROM `PessoaVinculo` v
  WHERE v.`IdPessoa` = v_id_pessoa
    AND v.`IdCondominio` = v_id_cond
    AND v.`IdUnidade` = v_id_unidade
    AND v.`CodigoPapelVinculo` = v_papel_morador
    AND v.`DataInicio` <= CURDATE()
    AND (v.`DataFim` IS NULL OR v.`DataFim` >= CURDATE())
  ORDER BY v.`IdVinculo`
  LIMIT 1;

  IF v_id_vinculo_morador IS NOT NULL THEN
    UPDATE `PessoaVinculo` v
    SET
      v.`IdPerfil` = NULL,
      v.`DataFim` = NULL,
      v.`DataInicio` = LEAST(IFNULL(v.`DataInicio`, @data_inicio), @data_inicio),
      v.`Observacao` = CASE
        WHEN v.`Observacao` IS NULL OR v.`Observacao` = '' THEN @observacao_script
        ELSE v.`Observacao`
      END
    WHERE v.`IdVinculo` = v_id_vinculo_morador;
    SET v_acao_morador = 'morador: vínculo ativo ajustado (IdPerfil NULL)';
  ELSE
    SELECT v.`IdVinculo`
    INTO v_id_vinculo_morador
    FROM `PessoaVinculo` v
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`IdCondominio` = v_id_cond
      AND v.`IdUnidade` = v_id_unidade
      AND v.`CodigoPapelVinculo` = v_papel_morador
    ORDER BY v.`DataFim` IS NULL DESC, v.`IdVinculo` DESC
    LIMIT 1;

    IF v_id_vinculo_morador IS NOT NULL THEN
      UPDATE `PessoaVinculo` v
      SET
        v.`IdPerfil` = NULL,
        v.`DataFim` = NULL,
        v.`DataInicio` = @data_inicio,
        v.`Observacao` = @observacao_script
      WHERE v.`IdVinculo` = v_id_vinculo_morador;
      SET v_acao_morador = 'morador: vínculo antigo reaberto';
    ELSE
      INSERT INTO `PessoaVinculo` (
        `IdPessoa`, `CodigoPapelVinculo`, `IdCondominio`, `IdUnidade`,
        `IdPessoaRelacionada`, `DataInicio`, `DataFim`, `IdPerfil`, `Responsavel`, `Observacao`
      ) VALUES (
        v_id_pessoa, v_papel_morador, v_id_cond, v_id_unidade,
        NULL, @data_inicio, NULL, NULL, 0, @observacao_script
      );
      SET v_id_vinculo_morador = LAST_INSERT_ID();
      SET v_acao_morador = 'morador: novo vínculo na unidade criado';
    END IF;
  END IF;

  COMMIT;

  SELECT
    v_id_pessoa AS IdPessoa,
    @email_login AS EmailLogin,
    v_id_cond AS IdCondominio,
    v_id_unidade AS IdUnidade,
    v_id_vinculo_admin AS IdVinculoAdmin,
    v_id_vinculo_morador AS IdVinculoMorador,
    v_id_perfil_admin AS IdPerfilAdministrador,
    v_acao_admin AS AcaoAdmin,
    v_acao_morador AS AcaoMorador,
    'Após logout/login, POST /api/auth/vinculos deve listar Administrador e Morador neste condomínio.' AS ProximoPasso;
END$$

DELIMITER ;

-- Diagnóstico antes (somente leitura)
SELECT '--- ANTES ---' AS Etapa;
SELECT
  pf.`IdPessoa`,
  pf.`email`,
  p.`Nome`,
  v.`IdVinculo`,
  c.`Nome` AS Condominio,
  v.`IdUnidade`,
  pv.`Descricao` AS Papel,
  v.`IdPerfil`,
  pa.`Descricao` AS PerfilRbac,
  v.`DataInicio`,
  v.`DataFim`,
  CASE
    WHEN v.`DataInicio` <= CURDATE() AND (v.`DataFim` IS NULL OR v.`DataFim` >= CURDATE()) THEN 1
    ELSE 0
  END AS AtivoHoje
FROM `pessoafisica` pf
JOIN `Pessoa` p ON p.`IdPessoa` = pf.`IdPessoa`
LEFT JOIN `PessoaVinculo` v ON v.`IdPessoa` = pf.`IdPessoa`
LEFT JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
LEFT JOIN `PapelVinculo` pv ON pv.`CodigoPapelVinculo` = v.`CodigoPapelVinculo`
LEFT JOIN `PerfilAcesso` pa ON pa.`IdPerfil` = v.`IdPerfil`
WHERE LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_login))
ORDER BY c.`Nome`, v.`IdUnidade`, v.`IdVinculo`;

CALL `dev_reparar_login_admin_morador`();

DROP PROCEDURE IF EXISTS `dev_reparar_login_admin_morador`;

SELECT '--- DEPOIS ---' AS Etapa;
SELECT
  pf.`IdPessoa`,
  pf.`email`,
  p.`Nome`,
  v.`IdVinculo`,
  c.`Nome` AS Condominio,
  v.`IdUnidade`,
  pv.`Descricao` AS Papel,
  v.`IdPerfil`,
  pa.`Descricao` AS PerfilRbac,
  v.`DataInicio`,
  v.`DataFim`,
  v.`Observacao`,
  CASE
    WHEN v.`DataInicio` <= CURDATE() AND (v.`DataFim` IS NULL OR v.`DataFim` >= CURDATE()) THEN 1
    ELSE 0
  END AS AtivoHoje
FROM `pessoafisica` pf
JOIN `Pessoa` p ON p.`IdPessoa` = pf.`IdPessoa`
LEFT JOIN `PessoaVinculo` v ON v.`IdPessoa` = pf.`IdPessoa`
LEFT JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
LEFT JOIN `PapelVinculo` pv ON pv.`CodigoPapelVinculo` = v.`CodigoPapelVinculo`
LEFT JOIN `PerfilAcesso` pa ON pa.`IdPerfil` = v.`IdPerfil`
WHERE LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_login))
  AND v.`DataFim` IS NULL
  AND v.`DataInicio` <= CURDATE()
ORDER BY c.`Nome`, v.`IdUnidade`, v.`IdVinculo`;

-- Simulação da regra de login (perfis distintos por condomínio)
SELECT '--- Perfis esperados no login (por condomínio) ---' AS Etapa;
SELECT
  c.`IdCondominio`,
  c.`Nome` AS Condominio,
  GROUP_CONCAT(DISTINCT COALESCE(pa.`Descricao`, '(padrão Morador por unidade)') ORDER BY pa.`Descricao` SEPARATOR ' + ') AS PerfisDistintosIdPerfil,
  SUM(CASE WHEN v.`IdUnidade` IS NOT NULL THEN 1 ELSE 0 END) AS QtdVinculosUnidadeAtivos,
  CASE
    WHEN COUNT(DISTINCT v.`IdPerfil`) >= 2 THEN 2
    WHEN COUNT(DISTINCT v.`IdPerfil`) = 1 AND SUM(CASE WHEN v.`IdUnidade` IS NOT NULL THEN 1 ELSE 0 END) >= 1
         AND MAX(CASE WHEN LOWER(pa.`Descricao`) = 'morador' THEN 1 ELSE 0 END) = 0
      THEN 2
  ELSE 1
  END AS QtdPerfisLoginEstimada
FROM `pessoafisica` pf
JOIN `PessoaVinculo` v ON v.`IdPessoa` = pf.`IdPessoa`
JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
LEFT JOIN `PerfilAcesso` pa ON pa.`IdPerfil` = v.`IdPerfil`
WHERE LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_login))
  AND v.`DataInicio` <= CURDATE()
  AND (v.`DataFim` IS NULL OR v.`DataFim` >= CURDATE())
GROUP BY c.`IdCondominio`, c.`Nome`;