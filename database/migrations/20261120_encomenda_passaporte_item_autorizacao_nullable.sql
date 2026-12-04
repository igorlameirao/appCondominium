-- Corrige EncomendaPassaporteItem para emissão Minhas encomendas (sem autorização prévia).
-- O serviço grava IdAutorizacaoRetirada NULL em TipoVinculo EncomendasMorador.
USE condominium;

ALTER TABLE `EncomendaPassaporteItem`
  MODIFY COLUMN `IdAutorizacaoRetirada` BIGINT UNSIGNED NULL;