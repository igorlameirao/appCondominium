-- Sequência global de IdVeiculoMovimentacao via AUTO_INCREMENT na tabela corrente (D2 revisado).
-- Histórico mantém PK manual com o mesmo ID (checkout / saída avulsa).
-- Cancelamento de entrada: DELETE na corrente; o contador InnoDB não retrocede — IDs não reutilizados.

ALTER TABLE `VeiculoMovimentacao`
  MODIFY `IdVeiculoMovimentacao` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT;

SET @next_id := (
  SELECT GREATEST(
    IFNULL((SELECT MAX(`IdVeiculoMovimentacao`) FROM `VeiculoMovimentacao`), 0),
    IFNULL((SELECT MAX(`IdVeiculoMovimentacao`) FROM `VeiculoMovimentacaoHistorico`), 0)
  ) + 1
);

SET @ddl := CONCAT('ALTER TABLE `VeiculoMovimentacao` AUTO_INCREMENT = ', @next_id);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;