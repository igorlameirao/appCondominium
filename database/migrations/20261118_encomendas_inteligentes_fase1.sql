-- Fase 1 — Encomendas Inteligentes: reestruturação GuardaEncomenda e tabelas auxiliares.
-- Ambiente de desenvolvimento/RDS: sem migração de dados legados de encomendas.
-- RDS pode ainda conter IdPessoaSaida + fk_GuardaEncomenda_IdPessoaSaida (composta → PessoaUnidade).
USE condominium;

-- FKs legadas de retirada (idempotente)
SET @fk_pessoa_saida := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'GuardaEncomenda'
    AND CONSTRAINT_NAME = 'fk_GuardaEncomenda_IdPessoaSaida'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @drop_fk_pessoa_saida := IF(
  @fk_pessoa_saida IS NOT NULL,
  'ALTER TABLE `GuardaEncomenda` DROP FOREIGN KEY `fk_GuardaEncomenda_IdPessoaSaida`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_fk_pessoa_saida;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_vinculo_retirada := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'GuardaEncomenda'
    AND CONSTRAINT_NAME = 'fk_GuardaEncomenda_IdVinculoRetirada'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @drop_fk_vinculo_retirada := IF(
  @fk_vinculo_retirada IS NOT NULL,
  'ALTER TABLE `GuardaEncomenda` DROP FOREIGN KEY `fk_GuardaEncomenda_IdVinculoRetirada`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_fk_vinculo_retirada;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Colunas legadas (idempotente)
SET @col_id_pessoa_saida := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'IdPessoaSaida'
  LIMIT 1
);
SET @drop_col_id_pessoa_saida := IF(
  @col_id_pessoa_saida IS NOT NULL,
  'ALTER TABLE `GuardaEncomenda` DROP COLUMN `IdPessoaSaida`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_col_id_pessoa_saida;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_id_vinculo_retirada := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'IdVinculoRetirada'
  LIMIT 1
);
SET @drop_col_id_vinculo_retirada := IF(
  @col_id_vinculo_retirada IS NOT NULL,
  'ALTER TABLE `GuardaEncomenda` DROP COLUMN `IdVinculoRetirada`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_col_id_vinculo_retirada;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_data_hora_saida := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'DataHoraSaida'
  LIMIT 1
);
SET @drop_col_data_hora_saida := IF(
  @col_data_hora_saida IS NOT NULL,
  'ALTER TABLE `GuardaEncomenda` DROP COLUMN `DataHoraSaida`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_col_data_hora_saida;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE `GuardaEncomenda`
  MODIFY COLUMN `CodigoEncomenda` VARCHAR(32) NOT NULL;

SET @col_id_vinculo_destinatario := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'IdVinculoDestinatario'
  LIMIT 1
);
SET @add_col_id_vinculo_destinatario := IF(
  @col_id_vinculo_destinatario IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `IdVinculoDestinatario` INT UNSIGNED NOT NULL AFTER `IdUnidade`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_id_vinculo_destinatario;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_situacao := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'Situacao'
  LIMIT 1
);
SET @add_col_situacao := IF(
  @col_situacao IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `Situacao` TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER `CodigoEncomenda`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_situacao;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_transportadora := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'Transportadora'
  LIMIT 1
);
SET @add_col_transportadora := IF(
  @col_transportadora IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `Transportadora` VARCHAR(120) NULL AFTER `IdLocal`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_transportadora;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_codigo_rastreio := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'CodigoRastreio'
  LIMIT 1
);
SET @add_col_codigo_rastreio := IF(
  @col_codigo_rastreio IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `CodigoRastreio` VARCHAR(120) NULL AFTER `Transportadora`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_codigo_rastreio;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_chave_foto := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'ChaveFotoEncomenda'
  LIMIT 1
);
SET @add_col_chave_foto := IF(
  @col_chave_foto IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `ChaveFotoEncomenda` VARCHAR(512) NULL AFTER `CodigoRastreio`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_chave_foto;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_tipo_retirante := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'TipoRetirante'
  LIMIT 1
);
SET @add_col_tipo_retirante := IF(
  @col_tipo_retirante IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `TipoRetirante` TINYINT UNSIGNED NULL AFTER `IdPessoaEntrada`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_tipo_retirante;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_nome_retirante := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'NomeRetirante'
  LIMIT 1
);
SET @add_col_nome_retirante := IF(
  @col_nome_retirante IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `NomeRetirante` VARCHAR(200) NULL AFTER `TipoRetirante`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_nome_retirante;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_documento_retirante := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'DocumentoRetirante'
  LIMIT 1
);
SET @add_col_documento_retirante := IF(
  @col_documento_retirante IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `DocumentoRetirante` VARCHAR(40) NULL AFTER `NomeRetirante`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_documento_retirante;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_metodo_validacao := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'MetodoValidacao'
  LIMIT 1
);
SET @add_col_metodo_validacao := IF(
  @col_metodo_validacao IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `MetodoValidacao` TINYINT UNSIGNED NULL AFTER `DocumentoRetirante`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_metodo_validacao;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_id_autorizacao := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'IdAutorizacaoRetirada'
  LIMIT 1
);
SET @add_col_id_autorizacao := IF(
  @col_id_autorizacao IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `IdAutorizacaoRetirada` BIGINT UNSIGNED NULL AFTER `MetodoValidacao`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_id_autorizacao;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_id_passaporte := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'IdPassaporteRetirada'
  LIMIT 1
);
SET @add_col_id_passaporte := IF(
  @col_id_passaporte IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `IdPassaporteRetirada` BIGINT UNSIGNED NULL AFTER `IdAutorizacaoRetirada`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_id_passaporte;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_id_func_retirada := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'IdPessoaFuncionarioRetirada'
  LIMIT 1
);
SET @add_col_id_func_retirada := IF(
  @col_id_func_retirada IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `IdPessoaFuncionarioRetirada` INT UNSIGNED NULL AFTER `IdPassaporteRetirada`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_id_func_retirada;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_data_hora_retirada := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GuardaEncomenda' AND COLUMN_NAME = 'DataHoraRetirada'
  LIMIT 1
);
SET @add_col_data_hora_retirada := IF(
  @col_data_hora_retirada IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD COLUMN `DataHoraRetirada` DATETIME NULL AFTER `IdPessoaFuncionarioRetirada`',
  'SELECT 1'
);
PREPARE stmt FROM @add_col_data_hora_retirada;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_vinculo_dest := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'GuardaEncomenda'
    AND CONSTRAINT_NAME = 'fk_GuardaEncomenda_IdVinculoDestinatario'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @add_fk_vinculo_dest := IF(
  @fk_vinculo_dest IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD CONSTRAINT `fk_GuardaEncomenda_IdVinculoDestinatario` FOREIGN KEY (`IdVinculoDestinatario`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT',
  'SELECT 1'
);
PREPARE stmt FROM @add_fk_vinculo_dest;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_func_retirada := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'GuardaEncomenda'
    AND CONSTRAINT_NAME = 'fk_GuardaEncomenda_IdPessoaFuncionarioRetirada'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @add_fk_func_retirada := IF(
  @fk_func_retirada IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD CONSTRAINT `fk_GuardaEncomenda_IdPessoaFuncionarioRetirada` FOREIGN KEY (`IdPessoaFuncionarioRetirada`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT',
  'SELECT 1'
);
PREPARE stmt FROM @add_fk_func_retirada;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_uq := (
  SELECT INDEX_NAME FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'GuardaEncomenda'
    AND INDEX_NAME = 'uq_GuardaEncomenda_Condominio_Codigo'
  LIMIT 1
);
SET @create_uq := IF(
  @idx_uq IS NULL,
  'CREATE UNIQUE INDEX `uq_GuardaEncomenda_Condominio_Codigo` ON `GuardaEncomenda` (`IdCondominio`, `CodigoEncomenda`)',
  'SELECT 1'
);
PREPARE stmt FROM @create_uq;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS `EncomendaSequenciaCodigo` (
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Ano` SMALLINT UNSIGNED NOT NULL,
  `UltimoSequencial` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`IdCondominio`, `Ano`),
  CONSTRAINT `fk_EncomendaSequenciaCodigo_IdCondominio`
    FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `EncomendaAutorizacaoRetirada` (
  `IdAutorizacaoRetirada` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `TipoAutorizacao` TINYINT UNSIGNED NOT NULL,
  `IdGuardaEncomenda` BIGINT UNSIGNED NULL,
  `IdVinculoConcedente` INT UNSIGNED NOT NULL,
  `IdPessoaTerceiro` INT UNSIGNED NULL,
  `NomeTerceiro` VARCHAR(200) NOT NULL,
  `Situacao` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `DataCriacao` DATETIME NOT NULL,
  `IdPessoaCriador` INT UNSIGNED NOT NULL,
  `DataValidade` DATETIME NULL,
  `DataRevogacao` DATETIME NULL,
  PRIMARY KEY (`IdAutorizacaoRetirada`),
  KEY `idx_EncomendaAutorizacao_Concedente` (`IdCondominio`, `IdVinculoConcedente`, `Situacao`),
  KEY `idx_EncomendaAutorizacao_Encomenda` (`IdGuardaEncomenda`),
  CONSTRAINT `fk_EncomendaAutorizacao_IdCondominio`
    FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaAutorizacao_IdVinculoConcedente`
    FOREIGN KEY (`IdVinculoConcedente`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaAutorizacao_IdPessoaTerceiro`
    FOREIGN KEY (`IdPessoaTerceiro`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaAutorizacao_IdPessoaCriador`
    FOREIGN KEY (`IdPessoaCriador`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @fk_auth_encomenda := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'EncomendaAutorizacaoRetirada'
    AND CONSTRAINT_NAME = 'fk_EncomendaAutorizacao_IdGuardaEncomenda'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @add_fk_auth_encomenda := IF(
  @fk_auth_encomenda IS NULL,
  'ALTER TABLE `EncomendaAutorizacaoRetirada` ADD CONSTRAINT `fk_EncomendaAutorizacao_IdGuardaEncomenda` FOREIGN KEY (`IdGuardaEncomenda`) REFERENCES `GuardaEncomenda` (`IdGuardaEncomenda`) ON UPDATE CASCADE ON DELETE RESTRICT',
  'SELECT 1'
);
PREPARE stmt FROM @add_fk_auth_encomenda;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_enc_auth := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'GuardaEncomenda'
    AND CONSTRAINT_NAME = 'fk_GuardaEncomenda_IdAutorizacaoRetirada'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @add_fk_enc_auth := IF(
  @fk_enc_auth IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD CONSTRAINT `fk_GuardaEncomenda_IdAutorizacaoRetirada` FOREIGN KEY (`IdAutorizacaoRetirada`) REFERENCES `EncomendaAutorizacaoRetirada` (`IdAutorizacaoRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT',
  'SELECT 1'
);
PREPARE stmt FROM @add_fk_enc_auth;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS `EncomendaEvento` (
  `IdEncomendaEvento` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdGuardaEncomenda` BIGINT UNSIGNED NULL,
  `IdAutorizacaoRetirada` BIGINT UNSIGNED NULL,
  `TipoEvento` VARCHAR(40) NOT NULL,
  `DataHoraEvento` DATETIME NOT NULL,
  `IdPessoaAtor` INT UNSIGNED NULL,
  `IdVinculoAtor` INT UNSIGNED NULL,
  `Detalhe` VARCHAR(2000) NULL,
  PRIMARY KEY (`IdEncomendaEvento`),
  KEY `idx_EncomendaEvento_Encomenda` (`IdGuardaEncomenda`, `DataHoraEvento`),
  KEY `idx_EncomendaEvento_Condominio_Data` (`IdCondominio`, `DataHoraEvento`),
  CONSTRAINT `fk_EncomendaEvento_IdCondominio`
    FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaEvento_IdGuardaEncomenda`
    FOREIGN KEY (`IdGuardaEncomenda`) REFERENCES `GuardaEncomenda` (`IdGuardaEncomenda`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaEvento_IdAutorizacaoRetirada`
    FOREIGN KEY (`IdAutorizacaoRetirada`) REFERENCES `EncomendaAutorizacaoRetirada` (`IdAutorizacaoRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaEvento_IdPessoaAtor`
    FOREIGN KEY (`IdPessoaAtor`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaEvento_IdVinculoAtor`
    FOREIGN KEY (`IdVinculoAtor`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;