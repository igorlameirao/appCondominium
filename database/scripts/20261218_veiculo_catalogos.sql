-- Catálogos globais Veículo (AppCondominium) — DDL + seed tipos SCO 1–6.
-- Fabricantes/modelos: dotnet run --project WebApi/AppCondominium.Tools -- migrate-veiculo-catalogo
-- Insp.: dotnet run --project WebApi/AppCondominium.Tools -- inspect-veiculo-catalogo

CREATE TABLE IF NOT EXISTS `VeiculoTipo` (
  `IdVeiculoTipo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Nome` VARCHAR(50) NOT NULL,
  `Ativo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`IdVeiculoTipo`),
  UNIQUE KEY `uq_VeiculoTipo_Nome` (`Nome`),
  KEY `idx_VeiculoTipo_Ativo` (`Ativo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `VeiculoFabricante` (
  `IdVeiculoFabricante` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Nome` VARCHAR(100) NOT NULL,
  `Excluido` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`IdVeiculoFabricante`),
  KEY `idx_VeiculoFabricante_Nome` (`Nome`),
  KEY `idx_VeiculoFabricante_Excluido` (`Excluido`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `VeiculoModelo` (
  `IdVeiculoModelo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `Nome` VARCHAR(100) NOT NULL,
  `IdVeiculoFabricante` INT UNSIGNED NOT NULL,
  `IdVeiculoTipo` INT UNSIGNED NOT NULL,
  `Excluido` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`IdVeiculoModelo`),
  KEY `idx_VeiculoModelo_Fab_Nome` (`IdVeiculoFabricante`,`Nome`),
  KEY `idx_VeiculoModelo_Excluido` (`Excluido`),
  CONSTRAINT `fk_VeiculoModelo_Fabricante` FOREIGN KEY (`IdVeiculoFabricante`) REFERENCES `VeiculoFabricante` (`IdVeiculoFabricante`) ON DELETE RESTRICT,
  CONSTRAINT `fk_VeiculoModelo_Tipo` FOREIGN KEY (`IdVeiculoTipo`) REFERENCES `VeiculoTipo` (`IdVeiculoTipo`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO VeiculoTipo (IdVeiculoTipo, Nome, Ativo) VALUES
(1, 'Moto', 1),
(2, 'Carro', 1),
(3, 'Ônibus', 1),
(4, 'Caminhão', 1),
(5, 'Quadriciclo', 1),
(6, 'UTV', 1)
ON DUPLICATE KEY UPDATE Nome = VALUES(Nome);

ALTER TABLE `VeiculoTipo` AUTO_INCREMENT = 7;