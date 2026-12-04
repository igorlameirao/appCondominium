-- Remove autorizações permanentes legadas (sem IdPessoaTerceiro). Ambiente de desenvolvimento.
-- Preserva pontuais e demais dados. Idempotente quando não há registros incompatíveis.

SET @tipo_perm := 1;

DROP TEMPORARY TABLE IF EXISTS `_tmp_auth_perm_sem_pessoa`;
CREATE TEMPORARY TABLE `_tmp_auth_perm_sem_pessoa` AS
SELECT `IdAutorizacaoRetirada`
FROM `EncomendaAutorizacaoRetirada`
WHERE `TipoAutorizacao` = @tipo_perm
  AND (`IdPessoaTerceiro` IS NULL OR `IdPessoaTerceiro` = 0);

UPDATE `GuardaEncomenda` g
INNER JOIN `_tmp_auth_perm_sem_pessoa` t ON t.`IdAutorizacaoRetirada` = g.`IdAutorizacaoRetirada`
SET g.`IdAutorizacaoRetirada` = NULL;

DELETE ev
FROM `EncomendaEvento` ev
INNER JOIN `_tmp_auth_perm_sem_pessoa` t ON t.`IdAutorizacaoRetirada` = ev.`IdAutorizacaoRetirada`;

DELETE a
FROM `EncomendaAutorizacaoRetirada` a
INNER JOIN `_tmp_auth_perm_sem_pessoa` t ON t.`IdAutorizacaoRetirada` = a.`IdAutorizacaoRetirada`;

DROP TEMPORARY TABLE IF EXISTS `_tmp_auth_perm_sem_pessoa`;