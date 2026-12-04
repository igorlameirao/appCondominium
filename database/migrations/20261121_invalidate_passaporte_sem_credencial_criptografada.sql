-- Invalida passaportes legados (sem CredencialCriptografada) ainda ativos — idempotente.
-- Não apaga linhas nem histórico; apenas cancela passaporte e expira sessões de validação pendentes.
-- Homologação: opcional restringir a um ID (ex.: AND p.IdPassaporteRetirada = 123).

UPDATE `EncomendaPassaporteRetirada` p
SET p.`Situacao` = 3
WHERE p.`Situacao` = 0
  AND (p.`CredencialCriptografada` IS NULL OR TRIM(p.`CredencialCriptografada`) = '');

UPDATE `EncomendaPassaporteValidacaoSessao` s
INNER JOIN `EncomendaPassaporteRetirada` p
  ON p.`IdPassaporteRetirada` = s.`IdPassaporteRetirada`
SET s.`Situacao` = 2
WHERE s.`Situacao` = 0
  AND p.`Situacao` = 3
  AND (p.`CredencialCriptografada` IS NULL OR TRIM(p.`CredencialCriptografada`) = '');