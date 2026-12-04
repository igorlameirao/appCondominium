-- Fase 6 — Passaporte Digital de Retirada (EncomendaPassaporte*).
-- Aplicar no RDS com o procedimento padrão do projeto (não executar automaticamente nesta rodada).
USE condominium;

CREATE TABLE IF NOT EXISTS `EncomendaPassaporteRetirada` (
  `IdPassaporteRetirada` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `TipoVinculo` TINYINT UNSIGNED NOT NULL,
  `IdAutorizacaoRetirada` BIGINT UNSIGNED NULL,
  `IdVinculoConcedente` INT UNSIGNED NOT NULL,
  `NomeTerceiroExibicao` VARCHAR(200) NULL,
  `CredencialHash` CHAR(64) NOT NULL,
  `DataEmissao` DATETIME NOT NULL,
  `DataValidade` DATETIME NOT NULL,
  `Situacao` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `IdPessoaEmissor` INT UNSIGNED NOT NULL,
  `IdPassaporteSubstituido` BIGINT UNSIGNED NULL,
  PRIMARY KEY (`IdPassaporteRetirada`),
  UNIQUE KEY `uq_EncomendaPassaporte_CredencialHash` (`CredencialHash`),
  KEY `idx_EncomendaPassaporte_Tenant_Situacao` (`IdCondominio`, `Situacao`, `DataValidade`),
  KEY `idx_EncomendaPassaporte_Concedente` (`IdCondominio`, `IdVinculoConcedente`, `Situacao`),
  CONSTRAINT `fk_EncomendaPassaporte_IdCondominio`
    FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporte_IdAutorizacao`
    FOREIGN KEY (`IdAutorizacaoRetirada`) REFERENCES `EncomendaAutorizacaoRetirada` (`IdAutorizacaoRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporte_IdVinculoConcedente`
    FOREIGN KEY (`IdVinculoConcedente`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporte_IdPessoaEmissor`
    FOREIGN KEY (`IdPessoaEmissor`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporte_Substituido`
    FOREIGN KEY (`IdPassaporteSubstituido`) REFERENCES `EncomendaPassaporteRetirada` (`IdPassaporteRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `EncomendaPassaporteItem` (
  `IdPassaporteItem` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdPassaporteRetirada` BIGINT UNSIGNED NOT NULL,
  `IdGuardaEncomenda` BIGINT UNSIGNED NOT NULL,
  `IdAutorizacaoRetirada` BIGINT UNSIGNED NULL,
  `SituacaoItem` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`IdPassaporteItem`),
  KEY `idx_EncomendaPassaporteItem_Passaporte` (`IdPassaporteRetirada`, `SituacaoItem`),
  KEY `idx_EncomendaPassaporteItem_Encomenda` (`IdGuardaEncomenda`),
  CONSTRAINT `fk_EncomendaPassaporteItem_IdCondominio`
    FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporteItem_IdPassaporte`
    FOREIGN KEY (`IdPassaporteRetirada`) REFERENCES `EncomendaPassaporteRetirada` (`IdPassaporteRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporteItem_IdGuardaEncomenda`
    FOREIGN KEY (`IdGuardaEncomenda`) REFERENCES `GuardaEncomenda` (`IdGuardaEncomenda`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporteItem_IdAutorizacao`
    FOREIGN KEY (`IdAutorizacaoRetirada`) REFERENCES `EncomendaAutorizacaoRetirada` (`IdAutorizacaoRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `EncomendaPassaporteValidacaoSessao` (
  `IdPassaporteValidacaoSessao` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `TokenHash` CHAR(64) NOT NULL,
  `IdPassaporteRetirada` BIGINT UNSIGNED NOT NULL,
  `IdPessoaPorteiro` INT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `DataCriacao` DATETIME NOT NULL,
  `DataExpiracao` DATETIME NOT NULL,
  `Situacao` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`IdPassaporteValidacaoSessao`),
  UNIQUE KEY `uq_EncomendaPassaporteSessao_TokenHash` (`TokenHash`),
  KEY `idx_EncomendaPassaporteSessao_Passaporte` (`IdPassaporteRetirada`, `Situacao`),
  CONSTRAINT `fk_EncomendaPassaporteSessao_IdCondominio`
    FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporteSessao_IdPassaporte`
    FOREIGN KEY (`IdPassaporteRetirada`) REFERENCES `EncomendaPassaporteRetirada` (`IdPassaporteRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaPassaporteSessao_IdPessoaPorteiro`
    FOREIGN KEY (`IdPessoaPorteiro`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @fk_passaporte_retirada := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'GuardaEncomenda'
    AND CONSTRAINT_NAME = 'fk_GuardaEncomenda_IdPassaporteRetirada'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @add_fk_passaporte_retirada := IF(
  @fk_passaporte_retirada IS NULL,
  'ALTER TABLE `GuardaEncomenda` ADD CONSTRAINT `fk_GuardaEncomenda_IdPassaporteRetirada` FOREIGN KEY (`IdPassaporteRetirada`) REFERENCES `EncomendaPassaporteRetirada` (`IdPassaporteRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT',
  'SELECT 1'
);
PREPARE stmt FROM @add_fk_passaporte_retirada;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;