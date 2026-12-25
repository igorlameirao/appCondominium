-- =============================================================================
-- AppCondominium — Diagnóstico de unicidade de Unidade e Bloco (somente leitura)
-- Executar ANTES da migração 20261224_unidade_bloco_unicidade.sql
-- Não altera dados. Resolver inconsistências manualmente com autorização.
-- =============================================================================

SELECT VERSION() AS MySqlVersion;

SELECT '=== 1) Unidade.Numero NULL ===' AS Secao;
SELECT u.IdUnidade, u.IdCondominio, u.IdBloco, u.Numero, u.IdTipoUnidade
FROM Unidade u
WHERE u.Numero IS NULL
ORDER BY u.IdCondominio, u.IdUnidade;

SELECT '=== 2) Duplicata Unidade COM bloco (IdCondominio, IdBloco, Numero) ===' AS Secao;
SELECT u.IdCondominio, u.IdBloco, u.Numero, COUNT(*) AS Qtd,
       GROUP_CONCAT(u.IdUnidade ORDER BY u.IdUnidade) AS IdsUnidade
FROM Unidade u
WHERE u.IdBloco IS NOT NULL AND u.Numero IS NOT NULL
GROUP BY u.IdCondominio, u.IdBloco, u.Numero
HAVING COUNT(*) > 1;

SELECT '=== 3) Duplicata Unidade SEM bloco (IdCondominio, Numero) ===' AS Secao;
SELECT u.IdCondominio, u.Numero, COUNT(*) AS Qtd,
       GROUP_CONCAT(u.IdUnidade ORDER BY u.IdUnidade) AS IdsUnidade
FROM Unidade u
WHERE u.IdBloco IS NULL AND u.Numero IS NOT NULL
GROUP BY u.IdCondominio, u.Numero
HAVING COUNT(*) > 1;

SELECT '=== 4) Unidade com IdBloco inexistente ou de outro condomínio ===' AS Secao;
SELECT u.IdUnidade, u.IdCondominio, u.IdBloco, u.Numero, b.IdCondominio AS BlocoIdCondominio
FROM Unidade u
LEFT JOIN Bloco b ON b.IdBloco = u.IdBloco
WHERE u.IdBloco IS NOT NULL
  AND (b.IdBloco IS NULL OR b.IdCondominio <> u.IdCondominio)
ORDER BY u.IdCondominio, u.IdUnidade;

SELECT '=== 5) IdBloco = 0 (incompatível com IFNULL(IdBloco,0) no índice) ===' AS Secao;
SELECT IdBloco, IdCondominio, Descricao FROM Bloco WHERE IdBloco = 0;
SELECT IdUnidade, IdCondominio, IdBloco, Numero FROM Unidade WHERE IdBloco = 0;

SELECT '=== 6) Bloco.Descricao duplicada no condomínio (TRIM + case-insensitive) ===' AS Secao;
SELECT b.IdCondominio,
       LOWER(TRIM(b.Descricao)) AS DescricaoNormalizada,
       COUNT(*) AS Qtd,
       GROUP_CONCAT(b.IdBloco ORDER BY b.IdBloco) AS IdsBloco,
       GROUP_CONCAT(b.Descricao ORDER BY b.IdBloco SEPARATOR ' | ') AS DescricoesOriginais
FROM Bloco b
GROUP BY b.IdCondominio, LOWER(TRIM(b.Descricao))
HAVING COUNT(*) > 1;

SELECT '=== 7) Bloco.Descricao vazia após TRIM ===' AS Secao;
SELECT b.IdBloco, b.IdCondominio, b.Descricao
FROM Bloco b
WHERE TRIM(b.Descricao) = '';

SELECT '=== 8) Contagens ===' AS Secao;
SELECT
  (SELECT COUNT(*) FROM Unidade) AS TotalUnidades,
  (SELECT COUNT(*) FROM Unidade WHERE Numero IS NULL) AS UnidadesNumeroNull,
  (SELECT COUNT(*) FROM Unidade WHERE IdBloco IS NULL) AS UnidadesSemBloco,
  (SELECT COUNT(*) FROM Bloco) AS TotalBlocos;
