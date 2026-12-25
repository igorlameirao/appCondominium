-- Índice para listagem do histórico veicular por condomínio e data de saída (idempotente).
SET @idx_exists := (
  SELECT COUNT(1)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'VeiculoMovimentacaoHistorico'
    AND index_name = 'idx_VeiculoMovHist_Condo_Saida'
);
SET @sql_idx := IF(
  @idx_exists = 0,
  'CREATE INDEX idx_VeiculoMovHist_Condo_Saida ON VeiculoMovimentacaoHistorico (IdCondominio, DataHoraSaida)',
  'SELECT ''idx_VeiculoMovHist_Condo_Saida já existe'' AS info'
);
PREPARE stmt FROM @sql_idx;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;