-- Unicidade cadastral de Unidade e Bloco.
-- Pré-requisito: executar database/scripts/20261224_unidade_bloco_unicidade_diagnostico.sql
-- e corrigir inconsistências manualmente. Esta migração aborta se ainda houver bloqueios.
-- MySQL 8.0.13+ (índices funcionais). Ambiente de referência: 8.4.11.

-- Abortar se Numero NULL, duplicatas de unidade ou descrição de bloco duplicada.
SET @bloqueio := (
  SELECT
    (SELECT COUNT(*) FROM Unidade WHERE Numero IS NULL)
    + (SELECT COUNT(*) FROM (
        SELECT 1 FROM Unidade
        WHERE IdBloco IS NOT NULL AND Numero IS NOT NULL
        GROUP BY IdCondominio, IdBloco, Numero HAVING COUNT(*) > 1
      ) d1)
    + (SELECT COUNT(*) FROM (
        SELECT 1 FROM Unidade
        WHERE IdBloco IS NULL AND Numero IS NOT NULL
        GROUP BY IdCondominio, Numero HAVING COUNT(*) > 1
      ) d2)
    + (SELECT COUNT(*) FROM (
        SELECT 1 FROM Bloco
        GROUP BY IdCondominio, LOWER(TRIM(Descricao)) HAVING COUNT(*) > 1
      ) d3)
    + (SELECT COUNT(*) FROM Bloco WHERE IdBloco = 0)
    + (SELECT COUNT(*) FROM Unidade WHERE IdBloco = 0)
);
SET @sql_abort := IF(@bloqueio > 0,
  'SIGNAL SQLSTATE ''45000'' SET MESSAGE_TEXT = ''Migracao abortada: execute o diagnostico de unicidade e corrija os dados.''',
  'SELECT 1');
PREPARE stmt FROM @sql_abort; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Unidade.IdBloco opcional
SET @nullable_bloco := (
  SELECT IS_NULLABLE FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Unidade' AND COLUMN_NAME = 'IdBloco' LIMIT 1);
SET @sql_bloco := IF(@nullable_bloco = 'NO',
  'ALTER TABLE `Unidade` MODIFY COLUMN `IdBloco` INT UNSIGNED NULL',
  'SELECT 1');
PREPARE stmt FROM @sql_bloco; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Unidade.Numero obrigatório
SET @nullable_num := (
  SELECT IS_NULLABLE FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Unidade' AND COLUMN_NAME = 'Numero' LIMIT 1);
SET @sql_num := IF(@nullable_num = 'YES',
  'ALTER TABLE `Unidade` MODIFY COLUMN `Numero` INT UNSIGNED NOT NULL',
  'SELECT 1');
PREPARE stmt FROM @sql_num; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Índice funcional: condomínio + bloco (NULL → 0) + número
SET @idx_uni := (
  SELECT INDEX_NAME FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Unidade' AND INDEX_NAME = 'uq_Unidade_Condo_BlocoNumero' LIMIT 1);
SET @sql_idx_uni := IF(@idx_uni IS NULL,
  'CREATE UNIQUE INDEX `uq_Unidade_Condo_BlocoNumero` ON `Unidade` (`IdCondominio`, (IFNULL(`IdBloco`, 0)), `Numero`)',
  'SELECT 1');
PREPARE stmt FROM @sql_idx_uni; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Índice funcional: descrição de bloco única por condomínio (trim + case)
SET @idx_bloco := (
  SELECT INDEX_NAME FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Bloco' AND INDEX_NAME = 'uq_Bloco_Condo_DescricaoNorm' LIMIT 1);
SET @sql_idx_bloco := IF(@idx_bloco IS NULL,
  'CREATE UNIQUE INDEX `uq_Bloco_Condo_DescricaoNorm` ON `Bloco` (`IdCondominio`, (LOWER(TRIM(`Descricao`))))',
  'SELECT 1');
PREPARE stmt FROM @sql_idx_bloco; EXECUTE stmt; DEALLOCATE PREPARE stmt;
