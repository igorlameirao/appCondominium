-- Auditoria centralizada: 13 campos, sem FK física, três índices compostos.
-- Aplicar com: dotnet run --project WebApi/AppCondominium.Tools -- migrate-auditoria
-- Os triggers trg_AuditoriaLog_bu e trg_AuditoriaLog_bd são criados pelo Tools, não por este ficheiro.
-- Pendência 2026-12-21: criação dos triggers no RDS adiada; scripts preservados para implantação futura.

CREATE TABLE IF NOT EXISTS `AuditoriaLog` (
  `IdAuditoria` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NULL,
  `Entidade` VARCHAR(64) NOT NULL,
  `EntidadeId` VARCHAR(64) NOT NULL,
  `TipoOperacao` TINYINT UNSIGNED NOT NULL,
  `Acao` VARCHAR(40) NOT NULL,
  `IdPessoaAtor` INT UNSIGNED NULL,
  `IdVinculoAtor` INT UNSIGNED NULL,
  `IdPerfilAtor` INT UNSIGNED NULL,
  `DataHora` DATETIME(3) NOT NULL,
  `Origem` TINYINT UNSIGNED NOT NULL,
  `Ip` VARCHAR(45) NULL,
  `Dados` JSON NULL,
  PRIMARY KEY (`IdAuditoria`),
  KEY `idx_AuditoriaLog_Condo_Data` (`IdCondominio`, `DataHora`, `IdAuditoria`),
  KEY `idx_AuditoriaLog_Condo_Entidade` (`IdCondominio`, `Entidade`, `EntidadeId`, `DataHora`),
  KEY `idx_AuditoriaLog_Condo_Pessoa` (`IdCondominio`, `IdPessoaAtor`, `DataHora`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
