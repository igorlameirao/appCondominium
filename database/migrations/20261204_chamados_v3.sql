-- Módulo Chamados v3 — 8 tabelas (idempotente). Sem ALTER em tabelas legadas.
USE condominium;

CREATE TABLE IF NOT EXISTS `CategoriaChamado` (
  `IdCategoriaChamado` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Nome` VARCHAR(120) NOT NULL,
  `Ordem` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `Ativo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`IdCategoriaChamado`),
  KEY `idx_CategoriaChamado_Condominio` (`IdCondominio`),
  CONSTRAINT `fk_CategoriaChamado_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Chamado` (
  `IdChamado` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdCategoriaChamado` INT UNSIGNED NOT NULL,
  `Assunto` VARCHAR(200) NOT NULL,
  `Descricao` TEXT NOT NULL,
  `LocalProblema` VARCHAR(300) NOT NULL,
  `Visibilidade` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `Situacao` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `DataHoraAbertura` DATETIME(3) NOT NULL,
  `IdPessoaAutor` INT UNSIGNED NOT NULL,
  `IdVinculoAutor` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NULL,
  `IdBloco` INT UNSIGNED NULL,
  `AbertoPelaAdministracao` TINYINT(1) NOT NULL DEFAULT 0,
  `IdChamadoHistoricoReaberturaPendente` BIGINT UNSIGNED NULL,
  `DataHoraUltimaMovimentacao` DATETIME(3) NOT NULL,
  PRIMARY KEY (`IdChamado`),
  UNIQUE KEY `uq_Chamado_IdCondominio` (`IdChamado`, `IdCondominio`),
  KEY `idx_Chamado_Condominio_Situacao` (`IdCondominio`, `Situacao`),
  KEY `idx_Chamado_Condominio_Visibilidade` (`IdCondominio`, `Visibilidade`),
  KEY `idx_Chamado_Bloco` (`IdCondominio`, `IdBloco`),
  KEY `idx_Chamado_VinculoAutor` (`IdVinculoAutor`),
  CONSTRAINT `fk_Chamado_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`),
  CONSTRAINT `fk_Chamado_Categoria` FOREIGN KEY (`IdCategoriaChamado`) REFERENCES `CategoriaChamado` (`IdCategoriaChamado`),
  CONSTRAINT `fk_Chamado_PessoaAutor` FOREIGN KEY (`IdPessoaAutor`) REFERENCES `Pessoa` (`IdPessoa`),
  CONSTRAINT `fk_Chamado_VinculoAutor` FOREIGN KEY (`IdVinculoAutor`) REFERENCES `PessoaVinculo` (`IdVinculo`),
  CONSTRAINT `fk_Chamado_Unidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`),
  CONSTRAINT `fk_Chamado_Bloco` FOREIGN KEY (`IdBloco`) REFERENCES `Bloco` (`IdBloco`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ChamadoHistorico` (
  `IdChamadoHistorico` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdChamado` BIGINT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `TipoHistorico` VARCHAR(40) NOT NULL,
  `DataHora` DATETIME(3) NOT NULL,
  `IdPessoaAtor` INT UNSIGNED NULL,
  `IdVinculoAtor` INT UNSIGNED NULL,
  `Conteudo` TEXT NULL,
  `SituacaoAnterior` TINYINT UNSIGNED NULL,
  `SituacaoNova` TINYINT UNSIGNED NULL,
  `VisibilidadeAnterior` TINYINT UNSIGNED NULL,
  `VisibilidadeNova` TINYINT UNSIGNED NULL,
  `IdChamadoHistoricoReferencia` BIGINT UNSIGNED NULL,
  `Publicado` TINYINT(1) NOT NULL DEFAULT 0,
  `ChavePublicacao` VARCHAR(64) NULL,
  PRIMARY KEY (`IdChamadoHistorico`),
  UNIQUE KEY `uq_ChamadoHistorico_IdCondominio` (`IdChamadoHistorico`, `IdCondominio`),
  UNIQUE KEY `uq_ChamadoHistorico_ChavePublicacao` (`IdChamado`, `ChavePublicacao`),
  KEY `idx_ChamadoHistorico_Chamado` (`IdChamado`, `DataHora`),
  KEY `idx_ChamadoHistorico_Publicado` (`IdChamado`, `Publicado`),
  KEY `idx_ChamadoHistorico_Limpeza` (`Publicado`, `DataHora`),
  CONSTRAINT `fk_ChamadoHistorico_Chamado` FOREIGN KEY (`IdChamado`, `IdCondominio`) REFERENCES `Chamado` (`IdChamado`, `IdCondominio`),
  CONSTRAINT `fk_ChamadoHistorico_PessoaAtor` FOREIGN KEY (`IdPessoaAtor`) REFERENCES `Pessoa` (`IdPessoa`),
  CONSTRAINT `fk_ChamadoHistorico_VinculoAtor` FOREIGN KEY (`IdVinculoAtor`) REFERENCES `PessoaVinculo` (`IdVinculo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @fk_chamado_reabertura := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Chamado'
    AND CONSTRAINT_NAME = 'fk_Chamado_ReaberturaPendente' AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @add_fk_chamado_reabertura := IF(
  @fk_chamado_reabertura IS NULL,
  'ALTER TABLE `Chamado` ADD CONSTRAINT `fk_Chamado_ReaberturaPendente` FOREIGN KEY (`IdChamadoHistoricoReaberturaPendente`) REFERENCES `ChamadoHistorico` (`IdChamadoHistorico`)',
  'SELECT 1'
);
PREPARE stmt FROM @add_fk_chamado_reabertura;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_hist_ref := (
  SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ChamadoHistorico'
    AND CONSTRAINT_NAME = 'fk_ChamadoHistorico_Referencia' AND CONSTRAINT_TYPE = 'FOREIGN KEY'
  LIMIT 1
);
SET @add_fk_hist_ref := IF(
  @fk_hist_ref IS NULL,
  'ALTER TABLE `ChamadoHistorico` ADD CONSTRAINT `fk_ChamadoHistorico_Referencia` FOREIGN KEY (`IdChamadoHistoricoReferencia`) REFERENCES `ChamadoHistorico` (`IdChamadoHistorico`)',
  'SELECT 1'
);
PREPARE stmt FROM @add_fk_hist_ref;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS `ArquivoArmazenado` (
  `IdArquivoArmazenado` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NULL,
  `ChaveArmazenamento` VARCHAR(512) NOT NULL,
  `ContentType` VARCHAR(127) NOT NULL,
  `TamanhoBytes` BIGINT UNSIGNED NOT NULL,
  `IdPessoaInclusao` INT UNSIGNED NOT NULL,
  `DataHoraInclusao` DATETIME(3) NOT NULL,
  PRIMARY KEY (`IdArquivoArmazenado`),
  UNIQUE KEY `uq_ArquivoArmazenado_Chave` (`ChaveArmazenamento`),
  UNIQUE KEY `uq_ArquivoArmazenado_IdCondominio` (`IdArquivoArmazenado`, `IdCondominio`),
  CONSTRAINT `fk_ArquivoArmazenado_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`),
  CONSTRAINT `fk_ArquivoArmazenado_Pessoa` FOREIGN KEY (`IdPessoaInclusao`) REFERENCES `Pessoa` (`IdPessoa`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ChamadoHistoricoArquivo` (
  `IdChamadoHistoricoArquivo` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdChamadoHistorico` BIGINT UNSIGNED NOT NULL,
  `IdArquivoArmazenado` BIGINT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Ordem` SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdChamadoHistoricoArquivo`),
  UNIQUE KEY `uq_ChamadoHistArq_Arquivo` (`IdArquivoArmazenado`),
  UNIQUE KEY `uq_ChamadoHistArq_Hist_Ordem` (`IdChamadoHistorico`, `Ordem`),
  CONSTRAINT `fk_ChamadoHistArq_Historico` FOREIGN KEY (`IdChamadoHistorico`, `IdCondominio`) REFERENCES `ChamadoHistorico` (`IdChamadoHistorico`, `IdCondominio`),
  CONSTRAINT `fk_ChamadoHistArq_Arquivo` FOREIGN KEY (`IdArquivoArmazenado`, `IdCondominio`) REFERENCES `ArquivoArmazenado` (`IdArquivoArmazenado`, `IdCondominio`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ChamadoSeguidor` (
  `IdChamadoSeguidor` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdChamado` BIGINT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdVinculo` INT UNSIGNED NOT NULL,
  `IdPessoa` INT UNSIGNED NOT NULL,
  `DataHoraInclusao` DATETIME(3) NOT NULL,
  PRIMARY KEY (`IdChamadoSeguidor`),
  UNIQUE KEY `uq_ChamadoSeguidor_Chamado_Vinculo` (`IdChamado`, `IdVinculo`),
  KEY `idx_ChamadoSeguidor_Pessoa` (`IdCondominio`, `IdPessoa`),
  CONSTRAINT `fk_ChamadoSeguidor_Chamado` FOREIGN KEY (`IdChamado`, `IdCondominio`) REFERENCES `Chamado` (`IdChamado`, `IdCondominio`),
  CONSTRAINT `fk_ChamadoSeguidor_Vinculo` FOREIGN KEY (`IdVinculo`) REFERENCES `PessoaVinculo` (`IdVinculo`),
  CONSTRAINT `fk_ChamadoSeguidor_Pessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ChamadoNotificacaoDestinatario` (
  `IdChamadoNotificacaoDestinatario` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdPerfil` INT UNSIGNED NULL,
  `IdPessoa` INT UNSIGNED NULL,
  PRIMARY KEY (`IdChamadoNotificacaoDestinatario`),
  CONSTRAINT `chk_ChamadoNotifDest_xor` CHECK (
    (`IdPerfil` IS NOT NULL AND `IdPessoa` IS NULL) OR (`IdPerfil` IS NULL AND `IdPessoa` IS NOT NULL)
  ),
  UNIQUE KEY `uq_ChamadoNotifDest_Cond_Perfil` (`IdCondominio`, `IdPerfil`),
  UNIQUE KEY `uq_ChamadoNotifDest_Cond_Pessoa` (`IdCondominio`, `IdPessoa`),
  CONSTRAINT `fk_ChamadoNotifDest_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`),
  CONSTRAINT `fk_ChamadoNotifDest_Perfil` FOREIGN KEY (`IdPerfil`) REFERENCES `PerfilAcesso` (`IdPerfil`),
  CONSTRAINT `fk_ChamadoNotifDest_Pessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ChamadoNotificacaoEntrega` (
  `IdChamadoNotificacaoEntrega` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdChamado` BIGINT UNSIGNED NOT NULL,
  `IdChamadoHistorico` BIGINT UNSIGNED NULL,
  `CodigoTipo` VARCHAR(60) NOT NULL,
  `Canal` VARCHAR(10) NOT NULL,
  `IdPessoa` INT UNSIGNED NOT NULL,
  `ChaveIdempotencia` VARCHAR(80) NOT NULL,
  `Situacao` VARCHAR(30) NOT NULL DEFAULT 'Pendente',
  `Tentativas` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `ProximaTentativaEm` DATETIME(3) NULL,
  `UltimoErro` VARCHAR(500) NULL,
  `IdEmailQueue` BIGINT NULL,
  `EstadoEnvioPush` JSON NULL,
  `DataCriacao` DATETIME(3) NOT NULL,
  `DataUltimaTentativa` DATETIME(3) NULL,
  PRIMARY KEY (`IdChamadoNotificacaoEntrega`),
  UNIQUE KEY `uq_ChamadoNotifEntrega_Chave` (`ChaveIdempotencia`),
  KEY `idx_ChamadoNotifEntrega_Situacao` (`Situacao`, `ProximaTentativaEm`, `DataCriacao`),
  KEY `idx_ChamadoNotifEntrega_Chamado` (`IdChamado`),
  CONSTRAINT `fk_ChamadoNotifEntrega_Chamado` FOREIGN KEY (`IdChamado`, `IdCondominio`) REFERENCES `Chamado` (`IdChamado`, `IdCondominio`),
  CONSTRAINT `fk_ChamadoNotifEntrega_Pessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;