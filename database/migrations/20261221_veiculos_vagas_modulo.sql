-- Módulo Gestão de Veículos e Vagas (4 tabelas novas + colunas em Condominio, Unidade, ConfiguracaoCondominio).
-- Aplicar: dotnet run --project WebApi/AppCondominium.Tools -- migrate-veiculos-modulo
-- Catálogos VeiculoTipo/Fabricante/Modelo: migration 20261218_veiculo_catalogos_globais.sql (inalterada).

USE condominium;

-- Condomínio: capacidade agregada e modo de limite
SET @col_qv_cond := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Condominio' AND COLUMN_NAME = 'QuantidadeVagas' LIMIT 1);
SET @sql_qv_cond := IF(@col_qv_cond IS NULL,
  'ALTER TABLE `Condominio` ADD COLUMN `QuantidadeVagas` INT NULL AFTER `QuantidadeTotalUnidades`',
  'SELECT 1');
PREPARE stmt FROM @sql_qv_cond; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_modo := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Condominio' AND COLUMN_NAME = 'ModoControleLimiteVagas' LIMIT 1);
SET @sql_modo := IF(@col_modo IS NULL,
  'ALTER TABLE `Condominio` ADD COLUMN `ModoControleLimiteVagas` TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER `QuantidadeVagas`',
  'SELECT 1');
PREPARE stmt FROM @sql_modo; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Unidade: direito de vagas
SET @col_qv_uni := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Unidade' AND COLUMN_NAME = 'QuantidadeVagas' LIMIT 1);
SET @sql_qv_uni := IF(@col_qv_uni IS NULL,
  'ALTER TABLE `Unidade` ADD COLUMN `QuantidadeVagas` INT NULL AFTER `IdHidrometro`',
  'SELECT 1');
PREPARE stmt FROM @sql_qv_uni; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Mensagens personalizáveis (NULL = padrão do sistema)
SET @col_msg1 := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ConfiguracaoCondominio' AND COLUMN_NAME = 'MensagemAlertaLimiteUnidadeVeiculo' LIMIT 1);
SET @sql_msg1 := IF(@col_msg1 IS NULL,
  'ALTER TABLE `ConfiguracaoCondominio` ADD COLUMN `MensagemAlertaLimiteUnidadeVeiculo` VARCHAR(500) NULL AFTER `RetencaoFotosEncomendasMeses`',
  'SELECT 1');
PREPARE stmt FROM @sql_msg1; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_msg2 := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ConfiguracaoCondominio' AND COLUMN_NAME = 'MensagemBloqueioLimiteUnidadeVeiculo' LIMIT 1);
SET @sql_msg2 := IF(@col_msg2 IS NULL,
  'ALTER TABLE `ConfiguracaoCondominio` ADD COLUMN `MensagemBloqueioLimiteUnidadeVeiculo` VARCHAR(500) NULL AFTER `MensagemAlertaLimiteUnidadeVeiculo`',
  'SELECT 1');
PREPARE stmt FROM @sql_msg2; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_msg3 := (
  SELECT COLUMN_NAME FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ConfiguracaoCondominio' AND COLUMN_NAME = 'MensagemAlertaCapacidadeGeralVeiculo' LIMIT 1);
SET @sql_msg3 := IF(@col_msg3 IS NULL,
  'ALTER TABLE `ConfiguracaoCondominio` ADD COLUMN `MensagemAlertaCapacidadeGeralVeiculo` VARCHAR(500) NULL AFTER `MensagemBloqueioLimiteUnidadeVeiculo`',
  'SELECT 1');
PREPARE stmt FROM @sql_msg3; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS `Veiculo` (
  `IdVeiculo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NULL,
  `IdVeiculoModelo` INT UNSIGNED NOT NULL,
  `Placa` VARCHAR(50) NOT NULL,
  `Cor` TINYINT UNSIGNED NOT NULL,
  `Ativo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`IdVeiculo`),
  UNIQUE KEY `uq_Veiculo_Condo_Placa` (`IdCondominio`, `Placa`),
  KEY `idx_Veiculo_Condo_Ativo` (`IdCondominio`, `Ativo`),
  KEY `idx_Veiculo_Unidade` (`IdCondominio`, `IdUnidade`),
  KEY `idx_Veiculo_Modelo` (`IdVeiculoModelo`),
  CONSTRAINT `fk_Veiculo_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_Veiculo_Unidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_Veiculo_Modelo` FOREIGN KEY (`IdVeiculoModelo`) REFERENCES `VeiculoModelo` (`IdVeiculoModelo`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Vaga` (
  `IdVaga` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `CodigoVaga` VARCHAR(30) NOT NULL,
  `IdUnidade` INT UNSIGNED NULL,
  `Status` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (`IdVaga`),
  UNIQUE KEY `uq_Vaga_Condo_Codigo` (`IdCondominio`, `CodigoVaga`),
  KEY `idx_Vaga_Condo_Unidade` (`IdCondominio`, `IdUnidade`),
  CONSTRAINT `fk_Vaga_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_Vaga_Unidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Corrente: sequência AUTO_INCREMENT (ver 20261222_veiculos_mov_id_autoincrement.sql em bases já criadas).
CREATE TABLE IF NOT EXISTS `VeiculoMovimentacao` (
  `IdVeiculoMovimentacao` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdVeiculo` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NULL,
  `DataHoraEntrada` DATETIME(3) NOT NULL,
  `IdPessoaEntrada` INT UNSIGNED NULL,
  `FinalidadeEntrada` TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdVeiculoMovimentacao`),
  UNIQUE KEY `uq_VeiculoMov_Condo_Veiculo` (`IdCondominio`, `IdVeiculo`),
  KEY `idx_VeiculoMov_Condo_Unidade` (`IdCondominio`, `IdUnidade`),
  KEY `idx_VeiculoMov_Veiculo` (`IdVeiculo`),
  CONSTRAINT `fk_VeiculoMov_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_VeiculoMov_Veiculo` FOREIGN KEY (`IdVeiculo`) REFERENCES `Veiculo` (`IdVeiculo`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_VeiculoMov_Unidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_VeiculoMov_PessoaEntrada` FOREIGN KEY (`IdPessoaEntrada`) REFERENCES `Pessoa` (`IdPessoa`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `VeiculoMovimentacaoHistorico` (
  `IdVeiculoMovimentacao` BIGINT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdVeiculo` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NULL,
  `DataHoraEntrada` DATETIME(3) NULL,
  `IdPessoaEntrada` INT UNSIGNED NULL,
  `FinalidadeEntrada` TINYINT UNSIGNED NOT NULL,
  `DataHoraSaida` DATETIME(3) NOT NULL,
  `IdPessoaSaida` INT UNSIGNED NULL,
  PRIMARY KEY (`IdVeiculoMovimentacao`),
  KEY `idx_VeiculoMovHist_Condo_Saida` (`IdCondominio`, `DataHoraSaida`),
  KEY `idx_VeiculoMovHist_Condo_Veiculo` (`IdCondominio`, `IdVeiculo`, `DataHoraSaida`),
  KEY `idx_VeiculoMovHist_Condo_Unidade` (`IdCondominio`, `IdUnidade`, `DataHoraSaida`),
  CONSTRAINT `fk_VeiculoMovHist_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_VeiculoMovHist_Veiculo` FOREIGN KEY (`IdVeiculo`) REFERENCES `Veiculo` (`IdVeiculo`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_VeiculoMovHist_Unidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_VeiculoMovHist_PessoaEntrada` FOREIGN KEY (`IdPessoaEntrada`) REFERENCES `Pessoa` (`IdPessoa`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_VeiculoMovHist_PessoaSaida` FOREIGN KEY (`IdPessoaSaida`) REFERENCES `Pessoa` (`IdPessoa`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;