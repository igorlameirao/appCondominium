-- AppCondominium schema gerado (PK, FK, UNIQUE, INDEX)
CREATE DATABASE IF NOT EXISTS condominium CHARACTER SET utf8mb4;
USE condominium;

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `PerfilAcesso` (
  `IdPerfil` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Descricao` VARCHAR(150) NOT NULL,
  PRIMARY KEY (`IdPerfil`),
  KEY `idx_PerfilAcesso_Descricao` (`Descricao`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `PerfilAcesso` (Descricao) VALUES ('Administrador');
INSERT IGNORE INTO `PerfilAcesso` (Descricao) VALUES ('Síndico');
INSERT IGNORE INTO `PerfilAcesso` (Descricao) VALUES ('Subsíndico');
INSERT IGNORE INTO `PerfilAcesso` (Descricao) VALUES ('Conselheiro');
INSERT IGNORE INTO `PerfilAcesso` (Descricao) VALUES ('Funcionário Administração');
INSERT IGNORE INTO `PerfilAcesso` (Descricao) VALUES ('funcionário Manutenção');
INSERT IGNORE INTO `PerfilAcesso` (Descricao) VALUES ('Proprietário');
INSERT IGNORE INTO `PerfilAcesso` (Descricao) VALUES ('Morador');
CREATE TABLE IF NOT EXISTS `UF` (
  `SiglaUF` CHAR(2) NOT NULL,
  `Estado` VARCHAR(150) NOT NULL,
  `CodigoIBGE` TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (`SiglaUF`),
  UNIQUE KEY `uq_UF_Estado` (`Estado`),
  UNIQUE KEY `uq_UF_CodigoIBGE` (`CodigoIBGE`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Municipio` (
  `CodigoIBGEMunicipio` MEDIUMINT UNSIGNED NOT NULL,
  `Nome` VARCHAR(150) NOT NULL,
  `SiglaUF` CHAR(2) NOT NULL,
  PRIMARY KEY (`CodigoIBGEMunicipio`),
  UNIQUE KEY `uq_Municipio_Nome` (`Nome`),
  CONSTRAINT `fk_Municipio_SiglaUF` FOREIGN KEY (`SiglaUF`) REFERENCES `UF` (`SiglaUF`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Bairro` (
  `IdBairro` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Nome` VARCHAR(150) NOT NULL,
  `CodigoIBGEMunicipio` MEDIUMINT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdBairro`),
  KEY `idx_Bairro_Nome` (`Nome`),
  CONSTRAINT `fk_Bairro_CodigoIBGEMunicipio` FOREIGN KEY (`CodigoIBGEMunicipio`) REFERENCES `Municipio` (`CodigoIBGEMunicipio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Endereco` (
  `IdEndereco` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `CEP` CHAR(8) NOT NULL,
  `Logradouro` VARCHAR(100) NOT NULL,
  `IdBairro` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdEndereco`),
  KEY `idx_Endereco_CEP` (`CEP`),
  CONSTRAINT `fk_Endereco_IdBairro` FOREIGN KEY (`IdBairro`) REFERENCES `Bairro` (`IdBairro`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Condominio` (
  `IdCondominio` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Nome` VARCHAR(255) NOT NULL,
  `IdEndereco` INT UNSIGNED NOT NULL,
  `NumeroEndereco` INT UNSIGNED NOT NULL,
  `ComplementoEndereco` VARCHAR(255) NULL,
  `AreaTerreno` DECIMAL(10,3) UNSIGNED NOT NULL,
  `AreaTotalEdificada` DECIMAL(10,3) UNSIGNED NOT NULL,
  `AreaTotalUnidades` DECIMAL(10,3) UNSIGNED NULL,
  `QuantidadeTotalUnidades` INT UNSIGNED NULL,
  `QuantidadeVagas` INT NULL,
  `ModoControleLimiteVagas` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `CNPJ` CHAR(14) NULL,
  `Dominio` VARCHAR(255) NOT NULL,
  `Ativo` TINYINT UNSIGNED NOT NULL,
  `DataInativacao` DATETIME NULL,
  PRIMARY KEY (`IdCondominio`),
  UNIQUE KEY `uq_Condominio_Nome` (`Nome`),
  UNIQUE KEY `uq_Condominio_CNPJ` (`CNPJ`),
  CONSTRAINT `fk_Condominio_IdEndereco` FOREIGN KEY (`IdEndereco`) REFERENCES `Endereco` (`IdEndereco`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ConfiguracaoCondominio` (
  `IdConfiguracao` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `CorPadrao` CHAR(7) NULL,
  `RetencaoHistoricoEncomendasMeses` INT NULL,
  `RetencaoFotosEncomendasMeses` INT NULL,
  `MensagemAlertaLimiteUnidadeVeiculo` VARCHAR(500) NULL,
  `MensagemBloqueioLimiteUnidadeVeiculo` VARCHAR(500) NULL,
  `MensagemAlertaCapacidadeGeralVeiculo` VARCHAR(500) NULL,
  PRIMARY KEY (`IdConfiguracao`),
  CONSTRAINT `fk_ConfiguracaoCondominio_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Bloco` (
  `IdBloco` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Descricao` VARCHAR(100) NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdBloco`),
  UNIQUE KEY `uq_Bloco_Condo_DescricaoNorm` (`IdCondominio`, (LOWER(TRIM(`Descricao`)))),
  CONSTRAINT `fk_Bloco_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `TipoUnidade` (
  `IdTipoUnidade` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(255) NOT NULL,
  `QtdSalas` INT UNSIGNED NOT NULL,
  `QtdQuartos` INT UNSIGNED NOT NULL,
  `QtdSuites` INT UNSIGNED NOT NULL,
  `QtdBanheiros` INT UNSIGNED NOT NULL,
  `Area` DECIMAL(10,3) UNSIGNED NOT NULL,
  PRIMARY KEY (`IdTipoUnidade`),
  UNIQUE KEY `IdxCKTipoUnidade` (`IdCondominio`, `Descricao`),
  CONSTRAINT `fk_TipoUnidade_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Pessoa` (
  `IdPessoa` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `CPFCNPJ` VARCHAR(14) NOT NULL,
  `Nome` VARCHAR(255) NOT NULL,
  `Telefone` VARCHAR(15) NULL,
  PRIMARY KEY (`IdPessoa`),
  UNIQUE KEY `uq_Pessoa_CPFCNPJ` (`CPFCNPJ`),
  KEY `idx_Pessoa_Nome` (`Nome`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `PessoaEndereco` (
  `IdPessoa` INT UNSIGNED NOT NULL,
  `IdEndereco` INT UNSIGNED NOT NULL,
  `NumeroEndereco` INT UNSIGNED NULL,
  `ComplementoEndereco` VARCHAR(100) NULL,
  `TipoEndereco` TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdPessoa`, `IdEndereco`),
  CONSTRAINT `fk_PessoaEndereco_IdPessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaEndereco_IdEndereco` FOREIGN KEY (`IdEndereco`) REFERENCES `Endereco` (`IdEndereco`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `pessoafisica` (
  `IdPessoa` INT UNSIGNED NOT NULL,
  `DataNascimento` DATE NOT NULL,
  `email` VARCHAR(255) NULL,
  `Senha` VARCHAR(60) NULL,
  `FotoEmbedding` JSON NULL,
  PRIMARY KEY (`IdPessoa`),
  UNIQUE KEY `uq_pessoafisica_email` (`email`),
  KEY `idx_pessoafisica_DataNascimento` (`DataNascimento`),
  CONSTRAINT `fk_pessoafisica_IdPessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `PessoaJuridica` (
  `IdPessoa` INT UNSIGNED NOT NULL,
  `IdResponsavel` INT UNSIGNED NULL,
  `NomeFantasia` VARCHAR(255) NULL,
  `DataFundacao` DATE NULL,
  `InscricaoEstadual` VARCHAR(40) NULL,
  `InscricaoMunicipal` VARCHAR(40) NULL,
  PRIMARY KEY (`IdPessoa`),
  KEY `idx_PessoaJuridica_NomeFantasia` (`NomeFantasia`),
  CONSTRAINT `fk_PessoaJuridica_IdPessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaJuridica_IdResponsavel` FOREIGN KEY (`IdResponsavel`) REFERENCES `pessoafisica` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Fornecedor` (
  `IdFornecedor` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdPessoa` INT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Ativo` TINYINT(1) NOT NULL,
  PRIMARY KEY (`IdFornecedor`),
  UNIQUE KEY `IdxUKFornecedorPessoaCondominio` (`IdPessoa`, `IdCondominio`),
  KEY `idx_Fornecedor_Ativo` (`Ativo`),
  CONSTRAINT `fk_Fornecedor_IdPessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Fornecedor_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `TipoAtividadeEconomica` (
  `CodigoTipoAtividadeEconomica` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`CodigoTipoAtividadeEconomica`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `AtividadeEconomica` (
  `CodigoAtividadeEconomica` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(255) NOT NULL,
  `CodigoTipoAtividadeEconomica` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`CodigoAtividadeEconomica`),
  CONSTRAINT `fk_AtividadeEconomica_CodigoTipoAtividadeEconomica` FOREIGN KEY (`CodigoTipoAtividadeEconomica`) REFERENCES `TipoAtividadeEconomica` (`CodigoTipoAtividadeEconomica`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `FornecedorAtividade` (
  `IdPessoa` INT UNSIGNED NOT NULL,
  `CodigoAtividadeEconomica` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdPessoa`, `CodigoAtividadeEconomica`),
  CONSTRAINT `fk_FornecedorAtividade_IdPessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_FornecedorAtividade_CodigoAtividadeEconomica` FOREIGN KEY (`CodigoAtividadeEconomica`) REFERENCES `AtividadeEconomica` (`CodigoAtividadeEconomica`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `PapelVinculo` (
  `CodigoPapelVinculo` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(150) NOT NULL,
  `EscopoPapel` TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (`CodigoPapelVinculo`),
  UNIQUE KEY `uq_PapelVinculo_Descricao` (`Descricao`),
  KEY `idx_PapelVinculo_EscopoPapel` (`EscopoPapel`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (1, 'Proprietário', 2);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (2, 'Morador', 2);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (3, 'Locatário', 2);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (4, 'Dependente', 2);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (5, 'Familiar', 2);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (6, 'Hóspede', 2);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (7, 'Corretor', 2);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (10, 'Síndico', 1);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (11, 'Subsíndico', 1);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (12, 'Conselheiro', 1);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (13, 'Administradora', 1);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (14, 'Funcionário', 1);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (15, 'Prestador', 1);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (16, 'Terceirizado', 1);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (17, 'Fornecedor', 1);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (20, 'Representante Legal', 3);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (21, 'Familiar (pessoa)', 3);
INSERT IGNORE INTO `PapelVinculo` (`CodigoPapelVinculo`, `Descricao`, `EscopoPapel`) VALUES (22, 'Dependente (pessoa)', 3);

CREATE TABLE IF NOT EXISTS `Equipamento` (
  `IdEquipamento` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(255) NOT NULL,
  `ValorAluguel` DECIMAL(10,2) UNSIGNED NOT NULL,
  `DuracaoHoras` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdEquipamento`),
  CONSTRAINT `fk_Equipamento_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `TipoDespesa` (
  `idTipoDespesa` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(255) NOT NULL,
  `TipoRateio` CHAR(1) NOT NULL,
  `CodigoContabil` VARCHAR(50) NULL,
  PRIMARY KEY (`idTipoDespesa`),
  CONSTRAINT `fk_TipoDespesa_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Concorrencia` (
  `IdConcorrencia` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `idTipoDespesa` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(255) NULL,
  `TipoConcorrencia` TINYINT UNSIGNED NOT NULL,
  `Fase` TINYINT UNSIGNED NOT NULL,
  `DataAbertura` DATETIME NOT NULL,
  `DataPrevistaEncerramento` DATETIME NOT NULL,
  `DataEncerramento` DATETIME NULL,
  PRIMARY KEY (`IdConcorrencia`),
  KEY `idx_Concorrencia_DataAbertura` (`DataAbertura`),
  KEY `idx_Concorrencia_DataPrevistaEncerramento` (`DataPrevistaEncerramento`),
  KEY `idx_Concorrencia_DataEncerramento` (`DataEncerramento`),
  CONSTRAINT `fk_Concorrencia_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Concorrencia_idTipoDespesa` FOREIGN KEY (`idTipoDespesa`) REFERENCES `TipoDespesa` (`idTipoDespesa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Despesa` (
  `IdDespesa` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdFornecedor` INT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdConcorrencia` INT UNSIGNED NULL,
  `idTipoDespesa` INT UNSIGNED NOT NULL,
  `DataDespesa` DATE NOT NULL,
  `Descricao` VARCHAR(255) NOT NULL,
  `DataLancamento` DATETIME NOT NULL,
  `Valor` DECIMAL(10,2) UNSIGNED NOT NULL,
  `Observacoes` VARCHAR(255) NULL,
  PRIMARY KEY (`IdDespesa`),
  CONSTRAINT `fk_Despesa_IdFornecedor` FOREIGN KEY (`IdFornecedor`) REFERENCES `Fornecedor` (`IdFornecedor`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Despesa_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Despesa_IdConcorrencia` FOREIGN KEY (`IdConcorrencia`) REFERENCES `Concorrencia` (`IdConcorrencia`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Despesa_idTipoDespesa` FOREIGN KEY (`idTipoDespesa`) REFERENCES `TipoDespesa` (`idTipoDespesa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `OfertaConcorrencia` (
  `IdOfertaConcorrencia` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdFornecedor` INT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdConcorrencia` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(255) NULL,
  `Preco` DECIMAL(10,2) UNSIGNED NOT NULL,
  `DataOferta` DATE NOT NULL,
  `DataValidade` DATE NOT NULL,
  `Vencedora` TINYINT(1) NULL,
  `Justificativa` VARCHAR(255) NULL,
  `Desistente` TINYINT(1) NULL,
  PRIMARY KEY (`IdOfertaConcorrencia`),
  KEY `idx_OfertaConcorrencia_DataValidade` (`DataValidade`),
  CONSTRAINT `fk_OfertaConcorrencia_IdFornecedor` FOREIGN KEY (`IdFornecedor`) REFERENCES `Fornecedor` (`IdFornecedor`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_OfertaConcorrencia_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_OfertaConcorrencia_IdConcorrencia` FOREIGN KEY (`IdConcorrencia`) REFERENCES `Concorrencia` (`IdConcorrencia`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Banco` (
  `CodigoBanco` CHAR(3) NOT NULL,
  `DigitoVerificador` CHAR(1) NOT NULL,
  `Nome` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`CodigoBanco`),
  UNIQUE KEY `uq_Banco_Nome` (`Nome`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `DadosBancarios` (
  `Conta` INT UNSIGNED NOT NULL,
  `CodigoBanco` INT UNSIGNED NOT NULL,
  `Agencia` CHAR(4) NOT NULL,
  `DigitoAgencia` CHAR(1) NULL,
  `DigitoConta` CHAR(1) NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Ativo` TINYINT(1) NOT NULL,
  `DataCadastro` DATETIME NOT NULL,
  `CodigoEmpresaCobranca` INT UNSIGNED NULL,
  PRIMARY KEY (`Conta`, `CodigoBanco`, `Agencia`),
  CONSTRAINT `fk_DadosBancarios_CodigoBanco` FOREIGN KEY (`CodigoBanco`) REFERENCES `Banco` (`CodigoBanco`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_DadosBancarios_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Local` (
  `IdLocal` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Descricao` VARCHAR(100) NOT NULL,
  `IdLocalPai` INT UNSIGNED NULL,
  `TipoLocal` TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdLocal`),
  KEY `idx_Local_Descricao` (`Descricao`),
  CONSTRAINT `fk_Local_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Local_IdLocalPai` FOREIGN KEY (`IdLocalPai`) REFERENCES `Local` (`IdLocal`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `TipoMaterial` (
  `IdTipoMaterial` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Descricao` VARCHAR(100) NOT NULL,
  `Classificacao` TINYINT UNSIGNED NULL,
  PRIMARY KEY (`IdTipoMaterial`),
  UNIQUE KEY `uq_TipoMaterial_Descricao` (`Descricao`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `TipoMaterialCondominio` (
  `IdTipoMaterial` INT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdTipoMaterial`, `IdCondominio`),
  CONSTRAINT `fk_TipoMaterialCondominio_IdTipoMaterial` FOREIGN KEY (`IdTipoMaterial`) REFERENCES `TipoMaterial` (`IdTipoMaterial`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_TipoMaterialCondominio_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Material` (
  `IdMaterial` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `DataAquisicao` DATE NOT NULL,
  `Patrimonio` VARCHAR(30) NOT NULL,
  `Descricao` VARCHAR(255) NULL,
  `IdTipoMaterial` INT UNSIGNED NOT NULL,
  `VidaUtil` SMALLINT UNSIGNED NOT NULL,
  `ValorAquisicao` DECIMAL(10,2) UNSIGNED NOT NULL,
  `ValorDepreciavel` DECIMAL(10,2) UNSIGNED NOT NULL,
  `ValorDepreciacao` VARCHAR(255) NULL,
  `ValorQuotaDepreciacao` VARCHAR(255) NULL,
  `ValorContabil` VARCHAR(255) NULL,
  PRIMARY KEY (`IdMaterial`),
  UNIQUE KEY `uq_Material_Patrimonio` (`Patrimonio`),
  KEY `idx_Material_DataAquisicao` (`DataAquisicao`),
  KEY `idx_Material_Descricao` (`Descricao`),
  CONSTRAINT `fk_Material_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Material_IdTipoMaterial` FOREIGN KEY (`IdTipoMaterial`) REFERENCES `TipoMaterial` (`IdTipoMaterial`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `EstoqueMaterialConsumo` (
  `IdEstoqueMaterialConsumo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdTipoMaterial` INT UNSIGNED NOT NULL,
  `DataValidade` DATETIME NULL,
  `Lote` VARCHAR(20) NULL,
  `DataUltimaAquisicao` DATETIME NOT NULL,
  `ValorUnitarioUltimaAquisicao` DECIMAL(10,2) UNSIGNED NULL,
  `ValorUnitarioMedio` DECIMAL(10,2) UNSIGNED NULL,
  `Quantidade` DECIMAL(10,3) UNSIGNED NOT NULL,
  `ValorTotal` VARCHAR(255) NULL,
  `UnidadeMedida` TINYINT UNSIGNED NOT NULL,
  `IdLocal` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`IdEstoqueMaterialConsumo`),
  KEY `idx_EstoqueMaterialConsumo_DataValidade` (`DataValidade`),
  KEY `idx_EstoqueMaterialConsumo_Lote` (`Lote`),
  KEY `idx_EstoqueMaterialConsumo_DataUltimaAquisicao` (`DataUltimaAquisicao`),
  CONSTRAINT `fk_EstoqueMaterialConsumo_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EstoqueMaterialConsumo_IdTipoMaterial` FOREIGN KEY (`IdTipoMaterial`) REFERENCES `TipoMaterial` (`IdTipoMaterial`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EstoqueMaterialConsumo_IdLocal` FOREIGN KEY (`IdLocal`) REFERENCES `Local` (`IdLocal`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `PermissionKey` (
  `IdPermissionKey` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Chave` VARCHAR(80) NOT NULL,
  `Nome` VARCHAR(150) NOT NULL,
  `Modulo` VARCHAR(80) NOT NULL,
  PRIMARY KEY (`IdPermissionKey`),
  UNIQUE KEY `uq_PermissionKey_Chave` (`Chave`),
  KEY `idx_PermissionKey_Nome` (`Nome`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `PerfilPermissao` (
  `IdPerfil` INT UNSIGNED NOT NULL,
  `IdPermissionKey` INT UNSIGNED NOT NULL,
  `Visualizar` TINYINT(1) NOT NULL,
  `Incluir` TINYINT(1) NOT NULL,
  `Alterar` TINYINT(1) NOT NULL,
  `Excluir` TINYINT(1) NOT NULL,
  PRIMARY KEY (`IdPerfil`, `IdPermissionKey`),
  CONSTRAINT `fk_PerfilPermissao_IdPerfil` FOREIGN KEY (`IdPerfil`) REFERENCES `PerfilAcesso` (`IdPerfil`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PerfilPermissao_IdPermissionKey` FOREIGN KEY (`IdPermissionKey`) REFERENCES `PermissionKey` (`IdPermissionKey`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `PessoaPermissaoExcecao` (
  `IdPessoa` INT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdPermissionKey` INT UNSIGNED NOT NULL,
  `Visualizar` TINYINT(1) NOT NULL,
  `Incluir` TINYINT(1) NOT NULL,
  `Alterar` TINYINT(1) NOT NULL,
  `Excluir` TINYINT(1) NOT NULL,
  PRIMARY KEY (`IdPessoa`, `IdCondominio`, `IdPermissionKey`),
  CONSTRAINT `fk_PessoaPermissaoExcecao_IdPessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaPermissaoExcecao_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaPermissaoExcecao_IdPermissionKey` FOREIGN KEY (`IdPermissionKey`) REFERENCES `PermissionKey` (`IdPermissionKey`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Unidade` (
  `IdUnidade` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdBloco` INT UNSIGNED NULL,
  `Numero` INT UNSIGNED NOT NULL,
  `IdTipoUnidade` INT UNSIGNED NOT NULL,
  `IdHidrometro` INT UNSIGNED NULL,
  `QuantidadeVagas` INT NULL,
  PRIMARY KEY (`IdUnidade`),
  UNIQUE KEY `uq_Unidade_Condo_BlocoNumero` (`IdCondominio`, (IFNULL(`IdBloco`, 0)), `Numero`),
  CONSTRAINT `fk_Unidade_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Unidade_IdBloco` FOREIGN KEY (`IdBloco`) REFERENCES `Bloco` (`IdBloco`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Unidade_IdTipoUnidade` FOREIGN KEY (`IdTipoUnidade`) REFERENCES `TipoUnidade` (`IdTipoUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Unidade_IdHidrometro` FOREIGN KEY (`IdHidrometro`) REFERENCES `Hidrometro` (`IdHidrometro`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Hidrometro` (
  `IdHidrometro` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NOT NULL,
  `NumeroSerie` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`IdHidrometro`),
  UNIQUE KEY `IdxCKHidrometro` (`IdCondominio`, `NumeroSerie`),
  CONSTRAINT `fk_Hidrometro_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Hidrometro_IdUnidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ConsumoAgua` (
  `IdConsumo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NOT NULL,
  `IdHidrometro` INT UNSIGNED NOT NULL,
  `DataLeitura` DATETIME NOT NULL,
  `LeituraHidrometro` INT UNSIGNED NOT NULL,
  `Consumo` INT UNSIGNED NULL,
  `MesReferencia` CHAR(7) NULL,
  PRIMARY KEY (`IdConsumo`),
  UNIQUE KEY `uq_ConsumoAgua_MesReferencia` (`MesReferencia`),
  UNIQUE KEY `IdxCKConsumoAgua` (`IdUnidade`, `MesReferencia`, `IdHidrometro`),
  CONSTRAINT `fk_ConsumoAgua_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConsumoAgua_IdUnidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConsumoAgua_IdHidrometro` FOREIGN KEY (`IdHidrometro`) REFERENCES `Hidrometro` (`IdHidrometro`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `PessoaVinculo` (
  `IdVinculo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdPessoa` INT UNSIGNED NOT NULL,
  `CodigoPapelVinculo` INT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NULL,
  `IdPessoaRelacionada` INT UNSIGNED NULL,
  `DataInicio` DATE NOT NULL,
  `DataFim` DATE NULL,
  `IdPerfil` INT UNSIGNED NULL,
  `Responsavel` TINYINT(1) NOT NULL,
  `Observacao` VARCHAR(500) NULL,
  PRIMARY KEY (`IdVinculo`),
  KEY `IdxPessoaVinculoAtivo` (`IdPessoa`, `IdCondominio`, `CodigoPapelVinculo`, `DataInicio`, `DataFim`),
  KEY `idx_PessoaVinculo_DataInicio` (`DataInicio`),
  KEY `idx_PessoaVinculo_DataFim` (`DataFim`),
  KEY `idx_PessoaVinculo_Responsavel` (`Responsavel`),
  CONSTRAINT `fk_PessoaVinculo_IdPessoa` FOREIGN KEY (`IdPessoa`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaVinculo_CodigoPapelVinculo` FOREIGN KEY (`CodigoPapelVinculo`) REFERENCES `PapelVinculo` (`CodigoPapelVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaVinculo_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaVinculo_IdUnidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaVinculo_IdPessoaRelacionada` FOREIGN KEY (`IdPessoaRelacionada`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_PessoaVinculo_IdPerfil` FOREIGN KEY (`IdPerfil`) REFERENCES `PerfilAcesso` (`IdPerfil`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `AutorizacaoAcessoTemporario` (
  `IdAutorizacao` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NULL,
  `IdPessoaVisitante` INT UNSIGNED NULL,
  `NomeVisitante` VARCHAR(255) NULL,
  `DocumentoVisitante` VARCHAR(14) NULL,
  `IdPessoaAutorizador` INT UNSIGNED NOT NULL,
  `DataHoraInicio` DATETIME NOT NULL,
  `DataHoraFim` DATETIME NOT NULL,
  `TipoAcesso` TINYINT UNSIGNED NOT NULL,
  `Motivo` VARCHAR(500) NULL,
  PRIMARY KEY (`IdAutorizacao`),
  KEY `idx_AutorizacaoAcessoTemporario_NomeVisitante` (`NomeVisitante`),
  KEY `idx_AutorizacaoAcessoTemporario_DataHoraInicio` (`DataHoraInicio`),
  KEY `idx_AutorizacaoAcessoTemporario_DataHoraFim` (`DataHoraFim`),
  KEY `idx_AutorizacaoAcessoTemporario_TipoAcesso` (`TipoAcesso`),
  CONSTRAINT `fk_AutorizacaoAcessoTemporario_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AutorizacaoAcessoTemporario_IdUnidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AutorizacaoAcessoTemporario_IdPessoaVisitante` FOREIGN KEY (`IdPessoaVisitante`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AutorizacaoAcessoTemporario_IdPessoaAutorizador` FOREIGN KEY (`IdPessoaAutorizador`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ConviteAcesso` (
  `IdConvite` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdPessoaDestinatario` INT UNSIGNED NULL,
  `EmailDestinatario` VARCHAR(255) NOT NULL,
  `CpfDestinatario` VARCHAR(11) NULL,
  `TipoConvite` TINYINT UNSIGNED NOT NULL,
  `CodigoPapelVinculo` INT UNSIGNED NOT NULL,
  `IdPerfil` INT UNSIGNED NULL,
  `IdUnidade` INT UNSIGNED NULL,
  `IdPessoaRelacionada` INT UNSIGNED NULL,
  `TokenHash` VARCHAR(64) NOT NULL,
  `DataEmissao` DATETIME NOT NULL,
  `DataExpiracao` DATETIME NOT NULL,
  `Estado` TINYINT UNSIGNED NOT NULL,
  `IdPessoaEmissor` INT UNSIGNED NOT NULL,
  `DataAceite` DATETIME NULL,
  `IdVinculoCriado` INT UNSIGNED NULL,
  `IdConviteAnterior` INT UNSIGNED NULL,
  `EstadoEnvioEmail` TINYINT UNSIGNED NOT NULL,
  `TentativasEnvioEmail` INT UNSIGNED NOT NULL,
  `UltimoErroEnvio` VARCHAR(500) NULL,
  `Observacao` VARCHAR(500) NULL,
  PRIMARY KEY (`IdConvite`),
  UNIQUE KEY `uq_ConviteAcesso_TokenHash` (`TokenHash`),
  KEY `IdxConviteAcessoPendenteDest` (`IdCondominio`, `EmailDestinatario`, `Estado`),
  KEY `idx_ConviteAcesso_EmailDestinatario` (`EmailDestinatario`),
  KEY `idx_ConviteAcesso_CpfDestinatario` (`CpfDestinatario`),
  KEY `idx_ConviteAcesso_TipoConvite` (`TipoConvite`),
  KEY `idx_ConviteAcesso_DataEmissao` (`DataEmissao`),
  KEY `idx_ConviteAcesso_DataExpiracao` (`DataExpiracao`),
  KEY `idx_ConviteAcesso_Estado` (`Estado`),
  KEY `idx_ConviteAcesso_EstadoEnvioEmail` (`EstadoEnvioEmail`),
  CONSTRAINT `fk_ConviteAcesso_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConviteAcesso_IdPessoaDestinatario` FOREIGN KEY (`IdPessoaDestinatario`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConviteAcesso_CodigoPapelVinculo` FOREIGN KEY (`CodigoPapelVinculo`) REFERENCES `PapelVinculo` (`CodigoPapelVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConviteAcesso_IdPerfil` FOREIGN KEY (`IdPerfil`) REFERENCES `PerfilAcesso` (`IdPerfil`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConviteAcesso_IdUnidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConviteAcesso_IdPessoaRelacionada` FOREIGN KEY (`IdPessoaRelacionada`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConviteAcesso_IdPessoaEmissor` FOREIGN KEY (`IdPessoaEmissor`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConviteAcesso_IdVinculoCriado` FOREIGN KEY (`IdVinculoCriado`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ConviteAcesso_IdConviteAnterior` FOREIGN KEY (`IdConviteAnterior`) REFERENCES `ConviteAcesso` (`IdConvite`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `AluguelEquipamento` (
  `IdAluguelEquipamento` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdUnidade` INT UNSIGNED NOT NULL,
  `IdEquipamento` INT UNSIGNED NOT NULL,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `DataInicio` DATETIME NULL,
  `DataFim` DATETIME NULL,
  `Valor` DECIMAL(10,2) UNSIGNED NULL,
  PRIMARY KEY (`IdAluguelEquipamento`),
  CONSTRAINT `fk_AluguelEquipamento_IdUnidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AluguelEquipamento_IdEquipamento` FOREIGN KEY (`IdEquipamento`) REFERENCES `Equipamento` (`IdEquipamento`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AluguelEquipamento_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Cobranca` (
  `IdCobranca` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdArquivoCobrancaRetorno` INT UNSIGNED NULL,
  `SequencialRegistroRetorno` INT UNSIGNED NULL,
  `IdArquivoCobrancaRemessa` INT UNSIGNED NULL,
  `SequencialRegistroRemessa` INT UNSIGNED NULL,
  `IdUnidade` INT UNSIGNED NOT NULL,
  `DataGeracao` DATE NULL,
  `DataVencimento` DATE NULL,
  PRIMARY KEY (`IdCobranca`),
  KEY `idx_Cobranca_SequencialRegistroRetorno` (`SequencialRegistroRetorno`),
  KEY `idx_Cobranca_SequencialRegistroRemessa` (`SequencialRegistroRemessa`),
  CONSTRAINT `fk_Cobranca_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_Cobranca_IdUnidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `CobrancaDetalhe` (
  `IdCobrancaDetalhe` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdAluguelEquipamento` INT UNSIGNED NULL,
  `IdDespesa` BIGINT UNSIGNED NULL,
  `IdCobranca` BIGINT UNSIGNED NULL,
  `Descricao` VARCHAR(255) NULL,
  `Valor` DECIMAL(10,2) UNSIGNED NOT NULL,
  PRIMARY KEY (`IdCobrancaDetalhe`),
  CONSTRAINT `fk_CobrancaDetalhe_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_CobrancaDetalhe_IdAluguelEquipamento` FOREIGN KEY (`IdAluguelEquipamento`) REFERENCES `AluguelEquipamento` (`IdAluguelEquipamento`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_CobrancaDetalhe_IdDespesa` FOREIGN KEY (`IdDespesa`) REFERENCES `Despesa` (`IdDespesa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_CobrancaDetalhe_IdCobranca` FOREIGN KEY (`IdCobranca`) REFERENCES `Cobranca` (`IdCobranca`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `GuardaEncomenda` (
  `IdGuardaEncomenda` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdUnidade` INT UNSIGNED NOT NULL,
  `IdVinculoDestinatario` INT UNSIGNED NOT NULL,
  `CodigoEncomenda` VARCHAR(32) NOT NULL,
  `Situacao` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `IdLocal` INT UNSIGNED NULL,
  `Transportadora` VARCHAR(120) NULL,
  `CodigoRastreio` VARCHAR(120) NULL,
  `ChaveFotoEncomenda` VARCHAR(512) NULL,
  `DataHoraEntrada` DATETIME NOT NULL,
  `IdPessoaEntrada` INT UNSIGNED NOT NULL,
  `TipoRetirante` TINYINT UNSIGNED NULL,
  `NomeRetirante` VARCHAR(200) NULL,
  `DocumentoRetirante` VARCHAR(40) NULL,
  `MetodoValidacao` TINYINT UNSIGNED NULL,
  `IdAutorizacaoRetirada` BIGINT UNSIGNED NULL,
  `IdPassaporteRetirada` BIGINT UNSIGNED NULL,
  `IdPessoaFuncionarioRetirada` INT UNSIGNED NULL,
  `DataHoraRetirada` DATETIME NULL,
  PRIMARY KEY (`IdGuardaEncomenda`),
  UNIQUE KEY `uq_GuardaEncomenda_Condominio_Codigo` (`IdCondominio`, `CodigoEncomenda`),
  KEY `idx_GuardaEncomenda_CodigoEncomenda` (`CodigoEncomenda`),
  KEY `idx_GuardaEncomenda_DataHoraEntrada` (`DataHoraEntrada`),
  CONSTRAINT `fk_GuardaEncomenda_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_GuardaEncomenda_IdUnidade` FOREIGN KEY (`IdUnidade`) REFERENCES `Unidade` (`IdUnidade`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_GuardaEncomenda_IdVinculoDestinatario` FOREIGN KEY (`IdVinculoDestinatario`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_GuardaEncomenda_IdLocal` FOREIGN KEY (`IdLocal`) REFERENCES `Local` (`IdLocal`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_GuardaEncomenda_IdPessoaEntrada` FOREIGN KEY (`IdPessoaEntrada`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_GuardaEncomenda_IdPessoaFuncionarioRetirada` FOREIGN KEY (`IdPessoaFuncionarioRetirada`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `EncomendaSequenciaCodigo` (
  `IdCondominio` INT UNSIGNED NOT NULL,
  `Ano` SMALLINT UNSIGNED NOT NULL,
  `UltimoSequencial` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`IdCondominio`, `Ano`),
  CONSTRAINT `fk_EncomendaSequenciaCodigo_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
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
  CONSTRAINT `fk_EncomendaAutorizacao_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaAutorizacao_IdGuardaEncomenda` FOREIGN KEY (`IdGuardaEncomenda`) REFERENCES `GuardaEncomenda` (`IdGuardaEncomenda`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaAutorizacao_IdVinculoConcedente` FOREIGN KEY (`IdVinculoConcedente`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaAutorizacao_IdPessoaTerceiro` FOREIGN KEY (`IdPessoaTerceiro`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaAutorizacao_IdPessoaCriador` FOREIGN KEY (`IdPessoaCriador`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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
  CONSTRAINT `fk_EncomendaEvento_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaEvento_IdGuardaEncomenda` FOREIGN KEY (`IdGuardaEncomenda`) REFERENCES `GuardaEncomenda` (`IdGuardaEncomenda`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaEvento_IdAutorizacaoRetirada` FOREIGN KEY (`IdAutorizacaoRetirada`) REFERENCES `EncomendaAutorizacaoRetirada` (`IdAutorizacaoRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaEvento_IdPessoaAtor` FOREIGN KEY (`IdPessoaAtor`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EncomendaEvento_IdVinculoAtor` FOREIGN KEY (`IdVinculoAtor`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE `GuardaEncomenda`
  ADD CONSTRAINT `fk_GuardaEncomenda_IdAutorizacaoRetirada` FOREIGN KEY (`IdAutorizacaoRetirada`) REFERENCES `EncomendaAutorizacaoRetirada` (`IdAutorizacaoRetirada`) ON UPDATE CASCADE ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS `AlocacaoMaterial` (
  `IdAlocacaoMaterial` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `IdMaterial` INT UNSIGNED NOT NULL,
  `IdVinculo` INT UNSIGNED NOT NULL,
  `IdLocal` INT UNSIGNED NOT NULL,
  `DataHoraInicio` DATETIME NOT NULL,
  `DataHoraFim` DATETIME NULL,
  PRIMARY KEY (`IdAlocacaoMaterial`),
  KEY `idx_AlocacaoMaterial_DataHoraInicio` (`DataHoraInicio`),
  KEY `idx_AlocacaoMaterial_DataHoraFim` (`DataHoraFim`),
  CONSTRAINT `fk_AlocacaoMaterial_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AlocacaoMaterial_IdMaterial` FOREIGN KEY (`IdMaterial`) REFERENCES `Material` (`IdMaterial`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AlocacaoMaterial_IdVinculo` FOREIGN KEY (`IdVinculo`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AlocacaoMaterial_IdLocal` FOREIGN KEY (`IdLocal`) REFERENCES `Local` (`IdLocal`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `EntradaSaidaMaterialConsumo` (
  `IdEntradaSaidaMaterialConsumo` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `IdCondominio` INT UNSIGNED NOT NULL,
  `TipoLancamento` TINYINT UNSIGNED NOT NULL,
  `IdEstoqueMaterialConsumo` INT UNSIGNED NOT NULL,
  `IdTipoMaterial` INT UNSIGNED NOT NULL,
  `DataValidade` DATETIME NULL,
  `Lote` VARCHAR(20) NULL,
  `ValorUnitarioAquisicao` DECIMAL(10,2) UNSIGNED NULL,
  `Quantidade` DECIMAL(10,3) UNSIGNED NOT NULL,
  `UnidadeMedida` TINYINT UNSIGNED NOT NULL,
  `IdVinculo` INT UNSIGNED NULL,
  PRIMARY KEY (`IdEntradaSaidaMaterialConsumo`),
  KEY `idx_EntradaSaidaMaterialConsumo_DataValidade` (`DataValidade`),
  KEY `idx_EntradaSaidaMaterialConsumo_Lote` (`Lote`),
  CONSTRAINT `fk_EntradaSaidaMaterialConsumo_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EntradaSaidaMaterialConsumo_IdEstoqueMaterialConsumo` FOREIGN KEY (`IdEstoqueMaterialConsumo`) REFERENCES `EstoqueMaterialConsumo` (`IdEstoqueMaterialConsumo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EntradaSaidaMaterialConsumo_IdTipoMaterial` FOREIGN KEY (`IdTipoMaterial`) REFERENCES `TipoMaterial` (`IdTipoMaterial`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_EntradaSaidaMaterialConsumo_IdVinculo` FOREIGN KEY (`IdVinculo`) REFERENCES `PessoaVinculo` (`IdVinculo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Módulo Chamados v3 (espelho de migrations/20261204_chamados_v3.sql)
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

ALTER TABLE `Chamado`
  ADD CONSTRAINT `fk_Chamado_ReaberturaPendente` FOREIGN KEY (`IdChamadoHistoricoReaberturaPendente`) REFERENCES `ChamadoHistorico` (`IdChamadoHistorico`);

ALTER TABLE `ChamadoHistorico`
  ADD CONSTRAINT `fk_ChamadoHistorico_Referencia` FOREIGN KEY (`IdChamadoHistoricoReferencia`) REFERENCES `ChamadoHistorico` (`IdChamadoHistorico`);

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

CREATE TABLE `AppBanner` (
  `IdBanner` int unsigned NOT NULL AUTO_INCREMENT,
  `IdCondominio` int unsigned NOT NULL,
  `Situacao` tinyint unsigned NOT NULL DEFAULT 1,
  `Formato` tinyint unsigned NOT NULL,
  `Titulo` varchar(120) NOT NULL,
  `Subtitulo` varchar(255) DEFAULT NULL,
  `RotuloAcao` varchar(60) DEFAULT NULL,
  `DescricaoCompleta` text,
  `CodigoCategoria` tinyint unsigned NOT NULL,
  `EstiloVisual` tinyint unsigned NOT NULL DEFAULT 1,
  `CodigoIcone` varchar(60) DEFAULT NULL,
  `CorDestaque` char(7) DEFAULT NULL,
  `ModeloTemplateId` varchar(40) DEFAULT NULL,
  `ChaveImagemLateral` varchar(512) DEFAULT NULL,
  `ChaveArteCompleta` varchar(512) DEFAULT NULL,
  `EnquadramentoImagemJson` json DEFAULT NULL,
  `DataInicio` datetime(3) NOT NULL,
  `DataFim` datetime(3) DEFAULT NULL,
  `OrdemPrioridade` int NOT NULL DEFAULT 100,
  `VersaoConteudo` int unsigned NOT NULL DEFAULT 1,
  `TipoDestino` tinyint unsigned NOT NULL DEFAULT 1,
  `DestinoPayload` json DEFAULT NULL,
  `SegmentacaoAtiva` tinyint(1) NOT NULL DEFAULT 0,
  `PublicoAlvoPapeisJson` json DEFAULT NULL,
  `PublicoAlvoPerfisJson` json DEFAULT NULL,
  `NotificarPush` tinyint(1) NOT NULL DEFAULT 0,
  `NotificarEmail` tinyint(1) NOT NULL DEFAULT 0,
  `NotificacaoTitulo` varchar(120) DEFAULT NULL,
  `NotificacaoMensagem` varchar(500) DEFAULT NULL,
  `PrimeiraVigenciaNotificacaoEm` datetime(3) DEFAULT NULL,
  `IdBannerOrigem` int unsigned DEFAULT NULL,
  `IdPessoaCriador` int unsigned NOT NULL,
  `DataHoraCriacao` datetime(3) NOT NULL,
  `IdPessoaAtualizador` int unsigned DEFAULT NULL,
  `DataHoraAtualizacao` datetime(3) DEFAULT NULL,
  `DataHoraPrimeiraVigencia` datetime(3) DEFAULT NULL,
  `DataHoraArquivamento` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`IdBanner`),
  UNIQUE KEY `uq_AppBanner_IdCondominio` (`IdBanner`,`IdCondominio`),
  KEY `idx_AppBanner_Listagem` (`IdCondominio`,`Situacao`,`OrdemPrioridade`,`DataInicio`),
  KEY `idx_AppBanner_Vigencia` (`IdCondominio`,`Situacao`,`DataInicio`,`DataFim`),
  KEY `idx_AppBanner_Agendado` (`Situacao`,`DataInicio`),
  KEY `idx_AppBanner_Notificacao` (`Situacao`,`PrimeiraVigenciaNotificacaoEm`,`DataInicio`),
  CONSTRAINT `fk_AppBanner_IdCondominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AppBanner_IdPessoaCriador` FOREIGN KEY (`IdPessoaCriador`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AppBanner_IdPessoaAtualizador` FOREIGN KEY (`IdPessoaAtualizador`) REFERENCES `Pessoa` (`IdPessoa`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_AppBanner_IdBannerOrigem` FOREIGN KEY (`IdBannerOrigem`, `IdCondominio`) REFERENCES `AppBanner` (`IdBanner`, `IdCondominio`) ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `CondominioAppSyncRevision` (
  `IdCondominio` int unsigned NOT NULL,
  `CodigoModulo` varchar(40) NOT NULL,
  `Revision` bigint unsigned NOT NULL DEFAULT 0,
  `DataHoraAtualizacaoUtc` datetime(6) NOT NULL,
  PRIMARY KEY (`IdCondominio`, `CodigoModulo`),
  KEY `idx_CondominioAppSyncRevision_Atualizado` (`DataHoraAtualizacaoUtc`),
  CONSTRAINT `fk_CondominioAppSyncRevision_Condominio` FOREIGN KEY (`IdCondominio`) REFERENCES `Condominio` (`IdCondominio`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

CREATE TABLE `AuditoriaLog` (
  `IdAuditoria` bigint unsigned NOT NULL AUTO_INCREMENT,
  `IdCondominio` int unsigned DEFAULT NULL,
  `Entidade` varchar(64) NOT NULL,
  `EntidadeId` varchar(64) NOT NULL,
  `TipoOperacao` tinyint unsigned NOT NULL,
  `Acao` varchar(40) NOT NULL,
  `IdPessoaAtor` int unsigned DEFAULT NULL,
  `IdVinculoAtor` int unsigned DEFAULT NULL,
  `IdPerfilAtor` int unsigned DEFAULT NULL,
  `DataHora` datetime(3) NOT NULL,
  `Origem` tinyint unsigned NOT NULL,
  `Ip` varchar(45) DEFAULT NULL,
  `Dados` json DEFAULT NULL,
  PRIMARY KEY (`IdAuditoria`),
  KEY `idx_AuditoriaLog_Condo_Data` (`IdCondominio`,`DataHora`,`IdAuditoria`),
  KEY `idx_AuditoriaLog_Condo_Entidade` (`IdCondominio`,`Entidade`,`EntidadeId`,`DataHora`),
  KEY `idx_AuditoriaLog_Condo_Pessoa` (`IdCondominio`,`IdPessoaAtor`,`DataHora`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Imutabilidade mesmo fora do SaveChanges.
-- Pendência 2026-12-21: criação dos triggers no RDS adiada. Scripts preservados para implantação futura via migrate-auditoria.
-- CREATE TRIGGER trg_AuditoriaLog_bu BEFORE UPDATE ON AuditoriaLog FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'AuditoriaLog é imutável';
-- CREATE TRIGGER trg_AuditoriaLog_bd BEFORE DELETE ON AuditoriaLog FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'AuditoriaLog é imutável';

SET FOREIGN_KEY_CHECKS = 1;

