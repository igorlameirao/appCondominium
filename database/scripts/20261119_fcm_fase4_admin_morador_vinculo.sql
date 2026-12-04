-- =============================================================================
-- AppCondominium — TESTE FCM F4 — Vínculo Morador do Administrador (push)
-- RDS compartilhado: executar somente com variáveis conferidas. Apenas INSERT de
-- um PessoaVinculo marcado em Observacao; vínculos admin/RBAC não são alterados.
-- =============================================================================
-- Pré-requisitos:
--   • Bootstrap do admin (CPF 00000000191, Pessoafisica com e-mail de login)
--   • database/dev/20261118_encomendas_fase2_moradores_teste.sql já executado
--   • PessoaDispositivoPush ativo (Android) para o mesmo IdPessoa
-- =============================================================================
-- Workbench: ajuste @filtro_condominio e @email_admin se necessário; execute o
-- script inteiro e leia Diagnostico + conferência final.
-- =============================================================================

-- USE condominium;

SET @filtro_condominio := '%Condomínio Sistema%';
SET @marca_moradores_f2 := 'TESTE ENC F2%';
SET @cpf_admin := '00000000191';
SET @nome_admin := 'Administrador do Sistema';
SET @email_admin := 'admin@condominium.local';
SET @observacao_teste := 'DEV TESTE FCM F4 — vínculo morador do Administrador para push';
SET @data_inicio := CURDATE();
SET @escopo_unidade := 2;
SET @codigo_funcionario := 14;

DROP PROCEDURE IF EXISTS `dev_fcm_f4_vinculo_morador_admin`;

DELIMITER $$

CREATE PROCEDURE `dev_fcm_f4_vinculo_morador_admin`()
BEGIN
  DECLARE v_id_pessoa INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_cond INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_unidade INT UNSIGNED DEFAULT NULL;
  DECLARE v_papel_morador INT UNSIGNED DEFAULT NULL;
  DECLARE v_id_perfil_admin INT UNSIGNED DEFAULT NULL;
  DECLARE v_qtd_push_ativo INT UNSIGNED DEFAULT 0;
  DECLARE v_qtd_vinc_admin INT UNSIGNED DEFAULT 0;
  DECLARE v_id_vinculo_novo INT UNSIGNED DEFAULT NULL;
  DECLARE v_inseriu TINYINT(1) DEFAULT 0;
  DECLARE v_msg VARCHAR(500);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  SELECT p.`IdPessoa`
  INTO v_id_pessoa
  FROM `Pessoa` p
  INNER JOIN `pessoafisica` pf ON pf.`IdPessoa` = p.`IdPessoa`
  WHERE p.`CPFCNPJ` = @cpf_admin
    AND p.`Nome` = @nome_admin
    AND LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_admin))
  LIMIT 1;

  IF v_id_pessoa IS NULL THEN
    SET v_msg = CONCAT(
      'Administrador bootstrap não encontrado (CPF+Nome+e-mail). Ajuste @email_admin se o bootstrap usou outro e-mail.'
    );
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF EXISTS (
    SELECT 1 FROM `Pessoa` p
    WHERE p.`CPFCNPJ` = @cpf_admin AND p.`IdPessoa` <> v_id_pessoa
  ) THEN
    SET v_msg = 'CPF bootstrap 00000000191 associado a mais de uma Pessoa — ambiente inconsistente.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT COUNT(*)
  INTO v_qtd_push_ativo
  FROM `PessoaDispositivoPush` d
  WHERE d.`IdPessoa` = v_id_pessoa
    AND d.`Situacao` = 'Ativo';

  IF v_qtd_push_ativo < 1 THEN
    SET v_msg = 'Nenhum PessoaDispositivoPush Ativo para o administrador — registre o app Android antes do teste FCM.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT pa.`IdPerfil`
  INTO v_id_perfil_admin
  FROM `PerfilAcesso` pa
  WHERE LOWER(TRIM(pa.`Descricao`)) = 'administrador'
  LIMIT 1;

  IF v_id_perfil_admin IS NULL THEN
    SET v_msg = 'PerfilAcesso Administrador não encontrado no catálogo RBAC.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT c.`IdCondominio`
  INTO v_id_cond
  FROM `Condominio` c
  WHERE c.`Ativo` = 1 AND c.`Nome` LIKE @filtro_condominio
  ORDER BY c.`IdCondominio`
  LIMIT 1;

  IF v_id_cond IS NULL THEN
    SET v_msg = 'Condomínio ativo não encontrado — ajuste @filtro_condominio.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT u.`IdUnidade`
  INTO v_id_unidade
  FROM `Unidade` u
  INNER JOIN `PessoaVinculo` v ON v.`IdUnidade` = u.`IdUnidade` AND v.`DataFim` IS NULL
  INNER JOIN `Pessoa` pm ON pm.`IdPessoa` = v.`IdPessoa`
  INNER JOIN `PapelVinculo` pv ON pv.`CodigoPapelVinculo` = v.`CodigoPapelVinculo`
  WHERE u.`IdCondominio` = v_id_cond
    AND pm.`Nome` LIKE @marca_moradores_f2
    AND pv.`Descricao` = 'Morador'
    AND pv.`EscopoPapel` = @escopo_unidade
  GROUP BY u.`IdUnidade`, u.`Numero`
  ORDER BY MIN(u.`Numero`), u.`IdUnidade`
  LIMIT 1;

  IF v_id_unidade IS NULL THEN
    SET v_msg = 'Unidade com moradores TESTE ENC F2 não encontrada — execute o seed da Fase 2 primeiro.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT pv.`CodigoPapelVinculo`
  INTO v_papel_morador
  FROM `PapelVinculo` pv
  WHERE pv.`Descricao` = 'Morador' AND pv.`EscopoPapel` = @escopo_unidade
  LIMIT 1;

  IF v_papel_morador IS NULL THEN
    SET v_msg = 'Catálogo PapelVinculo sem Morador com EscopoPapel=2 (unidade).';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF EXISTS (
    SELECT 1 FROM `PapelVinculo` pv
    WHERE pv.`CodigoPapelVinculo` = v_papel_morador
      AND (pv.`Descricao` <> 'Morador' OR pv.`EscopoPapel` <> @escopo_unidade)
  ) THEN
    SET v_msg = 'Código de papel Morador diverge do catálogo (esperado Morador, escopo unidade).';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT COUNT(*)
  INTO v_qtd_vinc_admin
  FROM `PessoaVinculo` v
  WHERE v.`IdPessoa` = v_id_pessoa
    AND v.`IdCondominio` = v_id_cond
    AND v.`CodigoPapelVinculo` = @codigo_funcionario
    AND v.`IdUnidade` IS NULL
    AND v.`IdPerfil` = v_id_perfil_admin
    AND v.`DataFim` IS NULL
    AND v.`DataInicio` <= CURDATE();

  IF v_qtd_vinc_admin < 1 THEN
    SET v_msg = 'Vínculo administrativo (Funcionário + perfil Administrador) ativo não encontrado — abortado para não mascarar RBAC.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  IF EXISTS (
    SELECT 1 FROM `PessoaVinculo` v
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`IdCondominio` = v_id_cond
      AND v.`IdUnidade` = v_id_unidade
      AND v.`CodigoPapelVinculo` = v_papel_morador
      AND v.`DataFim` IS NULL
      AND v.`DataInicio` <= CURDATE()
      AND (v.`Observacao` IS NULL OR v.`Observacao` <> @observacao_teste)
  ) THEN
    SET v_msg = 'Já existe vínculo Morador vigente do admin nesta unidade sem a marca FCM F4 — não reutilizar em RDS compartilhado.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  START TRANSACTION;

  INSERT INTO `PessoaVinculo` (
    `IdPessoa`, `CodigoPapelVinculo`, `IdCondominio`, `IdUnidade`,
    `IdPessoaRelacionada`, `DataInicio`, `DataFim`, `IdPerfil`, `Responsavel`, `Observacao`
  )
  SELECT
    v_id_pessoa, v_papel_morador, v_id_cond, v_id_unidade,
    NULL, @data_inicio, NULL, NULL, 0, @observacao_teste
  FROM DUAL
  WHERE NOT EXISTS (
    SELECT 1 FROM `PessoaVinculo` v
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`IdCondominio` = v_id_cond
      AND v.`IdUnidade` = v_id_unidade
      AND v.`CodigoPapelVinculo` = v_papel_morador
      AND v.`DataFim` IS NULL
      AND v.`DataInicio` <= CURDATE()
  );

  SET v_inseriu = IF(ROW_COUNT() > 0, 1, 0);

  SELECT v.`IdVinculo`
  INTO v_id_vinculo_novo
  FROM `PessoaVinculo` v
  WHERE v.`IdPessoa` = v_id_pessoa
    AND v.`IdCondominio` = v_id_cond
    AND v.`IdUnidade` = v_id_unidade
    AND v.`CodigoPapelVinculo` = v_papel_morador
    AND v.`Observacao` = @observacao_teste
    AND v.`DataFim` IS NULL
  ORDER BY v.`IdVinculo` DESC
  LIMIT 1;

  COMMIT;

  SELECT
    v_id_pessoa AS IdPessoaAdmin,
    v_id_cond AS IdCondominio,
    v_id_unidade AS IdUnidadeTeste,
    v_id_vinculo_novo AS IdVinculoMorador,
    v_papel_morador AS CodigoPapelMorador,
    v_qtd_push_ativo AS DispositivosPushAtivos,
    v_qtd_vinc_admin AS VinculosAdminPreservados,
    v_inseriu AS InseriuNovoVinculo,
    CASE
      WHEN v_inseriu = 1 THEN 'OK — vínculo morador criado; RBAC admin inalterado.'
      ELSE 'OK — vínculo morador equivalente já vigente; nenhum INSERT.'
    END AS Diagnostico;
END$$

DELIMITER ;

CALL `dev_fcm_f4_vinculo_morador_admin`();

DROP PROCEDURE IF EXISTS `dev_fcm_f4_vinculo_morador_admin`;

-- Conferência: administrador como morador na unidade F2 + vínculo admin + push
SELECT
  p.`IdPessoa`,
  p.`Nome`,
  p.`CPFCNPJ`,
  pf.`email`,
  c.`Nome` AS Condominio,
  u.`Numero` AS Unidade,
  v.`IdVinculo`,
  pv.`Descricao` AS Papel,
  pv.`EscopoPapel`,
  v.`IdPerfil`,
  pa.`Descricao` AS PerfilRbac,
  v.`Observacao`,
  v.`DataInicio`,
  v.`DataFim`
FROM `PessoaVinculo` v
JOIN `Pessoa` p ON p.`IdPessoa` = v.`IdPessoa`
JOIN `pessoafisica` pf ON pf.`IdPessoa` = p.`IdPessoa`
JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
LEFT JOIN `Unidade` u ON u.`IdUnidade` = v.`IdUnidade`
JOIN `PapelVinculo` pv ON pv.`CodigoPapelVinculo` = v.`CodigoPapelVinculo`
LEFT JOIN `PerfilAcesso` pa ON pa.`IdPerfil` = v.`IdPerfil`
WHERE p.`CPFCNPJ` = @cpf_admin
  AND p.`Nome` = @nome_admin
  AND LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_admin))
  AND v.`DataFim` IS NULL
  AND c.`Nome` LIKE @filtro_condominio
ORDER BY pv.`EscopoPapel`, v.`IdVinculo`;

SELECT
  d.`IdPessoaDispositivoPush`,
  d.`InstalacaoId`,
  d.`Plataforma`,
  d.`Situacao`,
  d.`DataAtualizacao`
FROM `PessoaDispositivoPush` d
JOIN `Pessoa` p ON p.`IdPessoa` = d.`IdPessoa`
JOIN `pessoafisica` pf ON pf.`IdPessoa` = p.`IdPessoa`
WHERE p.`CPFCNPJ` = @cpf_admin
  AND p.`Nome` = @nome_admin
  AND LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_admin))
ORDER BY d.`DataAtualizacao` DESC;

SELECT
  CASE
    WHEN EXISTS (
      SELECT 1
      FROM `PessoaVinculo` v
      JOIN `Pessoa` p ON p.`IdPessoa` = v.`IdPessoa`
      JOIN `pessoafisica` pf ON pf.`IdPessoa` = p.`IdPessoa`
      JOIN `PapelVinculo` pv ON pv.`CodigoPapelVinculo` = v.`CodigoPapelVinculo`
      JOIN `Unidade` u ON u.`IdUnidade` = v.`IdUnidade`
      JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
      WHERE p.`CPFCNPJ` = @cpf_admin
        AND p.`Nome` = @nome_admin
        AND LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_admin))
        AND pv.`Descricao` = 'Morador'
        AND pv.`EscopoPapel` = @escopo_unidade
        AND v.`DataFim` IS NULL
        AND c.`Nome` LIKE @filtro_condominio
        AND EXISTS (
          SELECT 1 FROM `PessoaVinculo` vf
          JOIN `Pessoa` pm ON pm.`IdPessoa` = vf.`IdPessoa`
          WHERE vf.`IdUnidade` = u.`IdUnidade`
            AND vf.`DataFim` IS NULL
            AND pm.`Nome` LIKE @marca_moradores_f2
        )
    )
    AND EXISTS (
      SELECT 1
      FROM `PessoaVinculo` v
      JOIN `Pessoa` p ON p.`IdPessoa` = v.`IdPessoa`
      JOIN `pessoafisica` pf ON pf.`IdPessoa` = p.`IdPessoa`
      JOIN `PerfilAcesso` pa ON pa.`IdPerfil` = v.`IdPerfil`
      WHERE p.`CPFCNPJ` = @cpf_admin
        AND v.`CodigoPapelVinculo` = @codigo_funcionario
        AND v.`IdUnidade` IS NULL
        AND v.`DataFim` IS NULL
        AND LOWER(pa.`Descricao`) = 'administrador'
    )
    AND (
      SELECT COUNT(*) FROM `PessoaDispositivoPush` d
      JOIN `Pessoa` p ON p.`IdPessoa` = d.`IdPessoa`
      WHERE p.`CPFCNPJ` = @cpf_admin AND d.`Situacao` = 'Ativo'
    ) >= 1
    THEN 'OK — pronto para teste FCM (morador + admin RBAC + dispositivo ativo).'
    ELSE 'INCOMPLETO — revise pré-requisitos ou variáveis no topo do script.'
  END AS ConferenciaFinal;