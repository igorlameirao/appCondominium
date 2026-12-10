-- Revisão incremental de sincronização FCM (módulos). Idempotente.
CREATE TABLE IF NOT EXISTS `CondominioAppSyncRevision` (
  `IdCondominio` int unsigned NOT NULL,
  `CodigoModulo` varchar(40) NOT NULL,
  `Revision` bigint unsigned NOT NULL DEFAULT 0,
  `DataHoraAtualizacaoUtc` datetime(6) NOT NULL,
  PRIMARY KEY (`IdCondominio`, `CodigoModulo`),
  KEY `idx_CondominioAppSyncRevision_Atualizado` (`DataHoraAtualizacaoUtc`),
  CONSTRAINT `fk_CondominioAppSyncRevision_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;