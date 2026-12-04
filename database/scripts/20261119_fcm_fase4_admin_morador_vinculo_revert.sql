-- =============================================================================
-- AppCondominium — REVERT — Remove apenas o vínculo Morador de teste FCM (Fase 4)
-- RDS compartilhado: DELETE estrito (marca + admin bootstrap + Morador + IdPerfil
-- NULL + Responsavel=0). Não remove encomendas nem notificações.
-- =============================================================================
-- FKs em PessoaVinculo (schema): GuardaEncomenda.IdVinculoDestinatario,
-- EncomendaAutorizacao.IdVinculoConcedente, EncomendaEvento.IdVinculoAtor,
-- ConviteAcesso.IdVinculoCriado, AlocacaoMaterial.IdVinculo,
-- EntradaSaidaMaterialConsumo.IdVinculo.
-- EncomendaNotificacaoEmail / EncomendaNotificacaoPush referenciam apenas
-- GuardaEncomenda (bloqueio indireto se houver encomenda de teste).
-- =============================================================================

-- USE condominium;

SET @filtro_condominio := '%Condomínio Sistema%';
SET @cpf_admin := '00000000191';
SET @nome_admin := 'Administrador do Sistema';
SET @email_admin := 'admin@condominium.local';
SET @observacao_teste := 'DEV TESTE FCM F4 — vínculo morador do Administrador para push';
SET @escopo_unidade := 2;

DROP PROCEDURE IF EXISTS `dev_fcm_f4_vinculo_morador_admin_revert`;

DELIMITER $$

CREATE PROCEDURE `dev_fcm_f4_vinculo_morador_admin_revert`()
BEGIN
  DECLARE v_id_pessoa INT UNSIGNED DEFAULT NULL;
  DECLARE v_papel_morador INT UNSIGNED DEFAULT NULL;
  DECLARE v_qtd_alvo INT UNSIGNED DEFAULT 0;
  DECLARE v_ref_dest INT UNSIGNED DEFAULT 0;
  DECLARE v_ref_conc INT UNSIGNED DEFAULT 0;
  DECLARE v_ref_evento INT UNSIGNED DEFAULT 0;
  DECLARE v_ref_convite INT UNSIGNED DEFAULT 0;
  DECLARE v_ref_material INT UNSIGNED DEFAULT 0;
  DECLARE v_ref_consumo INT UNSIGNED DEFAULT 0;
  DECLARE v_ref_notif_email INT UNSIGNED DEFAULT 0;
  DECLARE v_ref_notif_push INT UNSIGNED DEFAULT 0;
  DECLARE v_removidos INT UNSIGNED DEFAULT 0;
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
    SET v_msg = 'Administrador bootstrap não encontrado — nada a reverter.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT pv.`CodigoPapelVinculo`
  INTO v_papel_morador
  FROM `PapelVinculo` pv
  WHERE pv.`Descricao` = 'Morador' AND pv.`EscopoPapel` = @escopo_unidade
  LIMIT 1;

  IF v_papel_morador IS NULL THEN
    SET v_msg = 'Papel Morador (escopo unidade) não encontrado no catálogo.';
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  END IF;

  SELECT COUNT(*)
  INTO v_qtd_alvo
  FROM `PessoaVinculo` v
  INNER JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
  WHERE v.`IdPessoa` = v_id_pessoa
    AND v.`CodigoPapelVinculo` = v_papel_morador
    AND v.`Observacao` = @observacao_teste
    AND v.`IdUnidade` IS NOT NULL
    AND v.`IdPerfil` IS NULL
    AND v.`Responsavel` = 0
    AND c.`Nome` LIKE @filtro_condominio;

  IF v_qtd_alvo = 0 THEN
    SELECT
      v_id_pessoa AS IdPessoaAdmin,
      0 AS VinculosRemovidos,
      'OK — nenhum vínculo com a marca FCM F4; ambiente já limpo.' AS Diagnostico;
  ELSEIF v_qtd_alvo > 1 THEN
    SET v_msg = CONCAT(
      'Mais de um (', v_qtd_alvo,
      ') vínculo alvo com a mesma marca FCM F4 — abortado; resolva manualmente antes do revert.'
    );
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
  ELSE
    SELECT COUNT(*)
    INTO v_ref_dest
    FROM `GuardaEncomenda` g
    INNER JOIN `PessoaVinculo` v ON v.`IdVinculo` = g.`IdVinculoDestinatario`
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`Observacao` = @observacao_teste
      AND v.`CodigoPapelVinculo` = v_papel_morador
      AND v.`IdPerfil` IS NULL
      AND v.`Responsavel` = 0;

    SELECT COUNT(*)
    INTO v_ref_conc
    FROM `EncomendaAutorizacao` a
    INNER JOIN `PessoaVinculo` v ON v.`IdVinculo` = a.`IdVinculoConcedente`
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`Observacao` = @observacao_teste
      AND v.`CodigoPapelVinculo` = v_papel_morador;

    SELECT COUNT(*)
    INTO v_ref_evento
    FROM `EncomendaEvento` e
    INNER JOIN `PessoaVinculo` v ON v.`IdVinculo` = e.`IdVinculoAtor`
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`Observacao` = @observacao_teste
      AND v.`CodigoPapelVinculo` = v_papel_morador;

    SELECT COUNT(*)
    INTO v_ref_convite
    FROM `ConviteAcesso` ca
    INNER JOIN `PessoaVinculo` v ON v.`IdVinculo` = ca.`IdVinculoCriado`
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`Observacao` = @observacao_teste
      AND v.`CodigoPapelVinculo` = v_papel_morador;

    SELECT COUNT(*)
    INTO v_ref_material
    FROM `AlocacaoMaterial` am
    INNER JOIN `PessoaVinculo` v ON v.`IdVinculo` = am.`IdVinculo`
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`Observacao` = @observacao_teste
      AND v.`CodigoPapelVinculo` = v_papel_morador;

    SELECT COUNT(*)
    INTO v_ref_consumo
    FROM `EntradaSaidaMaterialConsumo` es
    INNER JOIN `PessoaVinculo` v ON v.`IdVinculo` = es.`IdVinculo`
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`Observacao` = @observacao_teste
      AND v.`CodigoPapelVinculo` = v_papel_morador;

    IF v_ref_dest > 0 THEN
      SELECT COUNT(*)
      INTO v_ref_notif_email
      FROM `EncomendaNotificacaoEmail` ne
      INNER JOIN `GuardaEncomenda` g ON g.`IdGuardaEncomenda` = ne.`IdGuardaEncomenda`
      INNER JOIN `PessoaVinculo` v ON v.`IdVinculo` = g.`IdVinculoDestinatario`
      WHERE v.`IdPessoa` = v_id_pessoa
        AND v.`Observacao` = @observacao_teste;

      SELECT COUNT(*)
      INTO v_ref_notif_push
      FROM `EncomendaNotificacaoPush` np
      INNER JOIN `GuardaEncomenda` g ON g.`IdGuardaEncomenda` = np.`IdGuardaEncomenda`
      INNER JOIN `PessoaVinculo` v ON v.`IdVinculo` = g.`IdVinculoDestinatario`
      WHERE v.`IdPessoa` = v_id_pessoa
        AND v.`Observacao` = @observacao_teste;
    END IF;

    IF v_ref_dest + v_ref_conc + v_ref_evento + v_ref_convite + v_ref_material + v_ref_consumo > 0 THEN
      SELECT
        v_ref_dest AS Ref_GuardaEncomenda,
        v_ref_conc AS Ref_EncomendaAutorizacao,
        v_ref_evento AS Ref_EncomendaEvento,
        v_ref_convite AS Ref_ConviteAcesso,
        v_ref_material AS Ref_AlocacaoMaterial,
        v_ref_consumo AS Ref_MaterialConsumo,
        v_ref_notif_email AS Ref_NotifEmailIndireta,
        v_ref_notif_push AS Ref_NotifPushIndireta,
        'ABORTADO — há FKs; não exclui encomendas/notificações. Trate manualmente.' AS DiagnosticoBloqueio;
      SET v_msg = 'Revert abortado: IdVinculo de teste referenciado (veja DiagnosticoBloqueio).';
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
    END IF;

    START TRANSACTION;

    DELETE v
    FROM `PessoaVinculo` v
    INNER JOIN `Condominio` c ON c.`IdCondominio` = v.`IdCondominio`
    WHERE v.`IdPessoa` = v_id_pessoa
      AND v.`CodigoPapelVinculo` = v_papel_morador
      AND v.`Observacao` = @observacao_teste
      AND v.`IdUnidade` IS NOT NULL
      AND v.`IdPerfil` IS NULL
      AND v.`Responsavel` = 0
      AND c.`Nome` LIKE @filtro_condominio;

    SET v_removidos = ROW_COUNT();

    IF v_removidos <> 1 THEN
      ROLLBACK;
      SET v_msg = CONCAT('DELETE afetou ', v_removidos, ' linha(s); esperado exatamente 1 — revert cancelado.');
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
    END IF;

    COMMIT;

    SELECT
      v_id_pessoa AS IdPessoaAdmin,
      v_removidos AS VinculosRemovidos,
      'OK — único vínculo de teste FCM removido.' AS Diagnostico;
  END IF;
END$$

DELIMITER ;

CALL `dev_fcm_f4_vinculo_morador_admin_revert`();

DROP PROCEDURE IF EXISTS `dev_fcm_f4_vinculo_morador_admin_revert`;

-- Conferência pós-revert: não deve restar vínculo com a marca FCM
SELECT
  v.`IdVinculo`,
  v.`Observacao`,
  pv.`Descricao` AS Papel,
  u.`Numero` AS Unidade
FROM `PessoaVinculo` v
JOIN `Pessoa` p ON p.`IdPessoa` = v.`IdPessoa`
JOIN `pessoafisica` pf ON pf.`IdPessoa` = p.`IdPessoa`
JOIN `PapelVinculo` pv ON pv.`CodigoPapelVinculo` = v.`CodigoPapelVinculo`
LEFT JOIN `Unidade` u ON u.`IdUnidade` = v.`IdUnidade`
WHERE p.`CPFCNPJ` = @cpf_admin
  AND p.`Nome` = @nome_admin
  AND LOWER(TRIM(pf.`email`)) = LOWER(TRIM(@email_admin))
  AND v.`Observacao` = @observacao_teste;

SELECT
  CASE
    WHEN NOT EXISTS (
      SELECT 1
      FROM `PessoaVinculo` v
      JOIN `Pessoa` p ON p.`IdPessoa` = v.`IdPessoa`
      WHERE p.`CPFCNPJ` = @cpf_admin
        AND v.`Observacao` = @observacao_teste
    )
    THEN 'OK — marca FCM F4 ausente; vínculo administrativo permanece intacto.'
    ELSE 'PENDENTE — ainda há vínculo com a observação de teste FCM.'
  END AS ConferenciaRevert;