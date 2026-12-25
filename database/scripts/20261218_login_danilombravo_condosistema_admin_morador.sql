-- =============================================================================
-- AppCondominium — Homologação danilombravo@msn.com no Condomínio Sistema
-- IdPessoa=1 | IdCondominio=1 | Unidade 101 = IdUnidade=2
--
-- Objetivos:
--   • RBAC Administrador no vínculo de condomínio (IdVinculo=1) → menu admin (acessoTotal)
--   • Papel Morador ativo na unidade 2 → Minha unidade / encomendas / chamados (areaMorador)
--   • Login com 2 perfis no mesmo condomínio (Administrador + Morador) via API ListarVinculos
--
-- Locatário (IdVinculo=21): NÃO alterado (convive com Morador — papéis distintos, RN de sobreposição).
-- Morador FCM (IdVinculo=16): reaberto (DataFim=NULL), histórico e Observacao preservados.
--
-- Nota arquitetura RBAC: perfil Morador na matriz tem só HOME:Visualizar (concessoes-perfil.json).
--   Rotas /minhas-encomendas e /meus-chamados são liberadas no permission.guard; o menu usa
--   areaMoradorVisivel (minhas-unidades com papel Morador). Não expandir PerfilPermissao aqui.
-- =============================================================================

USE condominium;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1) DIAGNÓSTICO (somente leitura)
-- ─────────────────────────────────────────────────────────────────────────────

SELECT '=== PESSOA ===' AS Secao;
SELECT pf.IdPessoa, pf.email, p.Nome, p.CPFCNPJ
FROM pessoafisica pf
JOIN Pessoa p ON p.IdPessoa = pf.IdPessoa
WHERE pf.IdPessoa = 1;

SELECT '=== UNIDADE 101 ===' AS Secao;
SELECT u.IdUnidade, u.IdCondominio, u.Numero, c.Nome AS Condominio
FROM Unidade u
JOIN Condominio c ON c.IdCondominio = u.IdCondominio
WHERE u.IdCondominio = 1 AND u.IdUnidade = 2;

SELECT '=== PERFIS RBAC (referência) ===' AS Secao;
SELECT IdPerfil, Descricao
FROM PerfilAcesso
WHERE IdPerfil IN (1, 8);

SELECT '=== VINCULOS IdPessoa=1 IdCondominio=1 (antes) ===' AS Secao;
SELECT
  v.IdVinculo,
  v.IdUnidade,
  u.Numero AS UnidadeNumero,
  v.CodigoPapelVinculo,
  pv.Descricao AS Papel,
  v.IdPerfil,
  pa.Descricao AS PerfilRbac,
  v.DataInicio,
  v.DataFim,
  v.Responsavel,
  v.Observacao,
  (v.DataInicio <= CURDATE() AND (v.DataFim IS NULL OR v.DataFim >= CURDATE())) AS AtivoHoje
FROM PessoaVinculo v
LEFT JOIN Unidade u ON u.IdUnidade = v.IdUnidade
LEFT JOIN PapelVinculo pv ON pv.CodigoPapelVinculo = v.CodigoPapelVinculo
LEFT JOIN PerfilAcesso pa ON pa.IdPerfil = v.IdPerfil
WHERE v.IdPessoa = 1 AND v.IdCondominio = 1
ORDER BY v.IdVinculo;

SELECT '=== PRÉ-CONDIÇÕES ===' AS Secao;
SELECT
  EXISTS(
    SELECT 1 FROM PessoaVinculo
    WHERE IdVinculo = 1 AND IdPessoa = 1 AND IdCondominio = 1
      AND IdUnidade IS NULL AND CodigoPapelVinculo = 14
  ) AS Ok_Vinculo_Admin_Existe,
  EXISTS(
    SELECT 1 FROM PerfilAcesso WHERE IdPerfil = 1 AND LOWER(TRIM(Descricao)) = 'administrador'
  ) AS Ok_Perfil_Admin_Catalogo,
  EXISTS(
    SELECT 1 FROM PessoaVinculo
    WHERE IdVinculo = 21 AND IdPessoa = 1 AND IdCondominio = 1 AND IdUnidade = 2
      AND CodigoPapelVinculo = 3
      AND DataInicio <= CURDATE()
      AND (DataFim IS NULL OR DataFim >= CURDATE())
  ) AS Ok_Locatario_21_Ativo_Inalterado,
  EXISTS(
    SELECT 1 FROM PessoaVinculo
    WHERE IdVinculo = 16 AND IdPessoa = 1 AND IdCondominio = 1 AND IdUnidade = 2
      AND CodigoPapelVinculo = 2
  ) AS Ok_Morador_16_Existe_Historico;

-- Abortar manualmente se alguma pré-condição crítica for 0 (vinculo 1 / perfil admin / unidade 2).

-- ─────────────────────────────────────────────────────────────────────────────
-- 2) CORREÇÃO (revisar resultado do diagnóstico; COMMIT manual ao final)
-- ─────────────────────────────────────────────────────────────────────────────

START TRANSACTION;

-- 2a) RBAC Administrador no vínculo de condomínio (Funcionário, sem unidade)
UPDATE PessoaVinculo
SET IdPerfil = 1
WHERE IdVinculo = 1
  AND IdPessoa = 1
  AND IdCondominio = 1
  AND IdUnidade IS NULL
  AND CodigoPapelVinculo = 14
  AND (IdPerfil IS NULL OR IdPerfil <> 1);

-- 2b) Reativar papel Morador na unidade 101 (histórico IdVinculo=16; não altera Locatário 21)
UPDATE PessoaVinculo
SET DataFim = NULL
WHERE IdVinculo = 16
  AND IdPessoa = 1
  AND IdCondominio = 1
  AND IdUnidade = 2
  AND CodigoPapelVinculo = 2
  AND DataFim IS NOT NULL;

-- Idempotência: se já existir OUTRO Morador ativo na mesma unidade para a mesma pessoa, não inserir duplicata.
-- (Reativação do 16 é suficiente quando foi o único Morador encerrado.)

-- ─────────────────────────────────────────────────────────────────────────────
-- 3) VALIDAÇÃO (ainda dentro da transação — confira antes do COMMIT)
-- ─────────────────────────────────────────────────────────────────────────────

SELECT '=== VINCULOS ATIVOS IdCondominio=1 (pós-correção, transação aberta) ===' AS Secao;
SELECT
  v.IdVinculo,
  v.IdUnidade,
  u.Numero,
  pv.Descricao AS Papel,
  v.IdPerfil,
  pa.Descricao AS PerfilRbac,
  v.DataInicio,
  v.DataFim,
  v.Observacao
FROM PessoaVinculo v
LEFT JOIN Unidade u ON u.IdUnidade = v.IdUnidade
LEFT JOIN PapelVinculo pv ON pv.CodigoPapelVinculo = v.CodigoPapelVinculo
LEFT JOIN PerfilAcesso pa ON pa.IdPerfil = v.IdPerfil
WHERE v.IdPessoa = 1
  AND v.IdCondominio = 1
  AND v.DataInicio <= CURDATE()
  AND (v.DataFim IS NULL OR v.DataFim >= CURDATE())
ORDER BY v.IdUnidade, v.IdVinculo;

SELECT '=== CHECKS OBRIGATÓRIOS (todos devem ser 1 antes do COMMIT) ===' AS Secao;
SELECT
  (SELECT IdPerfil FROM PessoaVinculo WHERE IdVinculo = 1) = 1 AS Admin_IdPerfil_1,
  EXISTS(
    SELECT 1 FROM PessoaVinculo
    WHERE IdVinculo = 16 AND IdPessoa = 1 AND IdUnidade = 2 AND CodigoPapelVinculo = 2
      AND DataFim IS NULL AND DataInicio <= CURDATE()
  ) AS Morador_16_Ativo,
  EXISTS(
    SELECT 1 FROM PessoaVinculo
    WHERE IdVinculo = 21 AND IdPessoa = 1 AND CodigoPapelVinculo = 3
      AND DataFim IS NULL AND DataInicio <= CURDATE()
  ) AS Locatario_21_Preservado,
  NOT EXISTS(
    SELECT 1 FROM PessoaVinculo
    WHERE IdPessoa = 1 AND IdCondominio = 1 AND IdUnidade = 2 AND CodigoPapelVinculo = 2
      AND IdVinculo <> 16 AND DataFim IS NULL AND DataInicio <= CURDATE()
  ) AS Sem_Outro_Morador_Ativo_Duplicado;

-- Validação funcional (após COMMIT, fora do SQL):
--   POST /api/auth/vinculos  → condomínio 1: perfis idPerfil 1 (Administrador) e 8 (Morador)
--   Login tenant com seleção → idPerfil 1: JWT acessoTotal; idPerfil 8: role Morador + HOME
--   GET /api/auth/minhas-unidades → unidade 2 com idVinculo do morador (16)

-- Se algo estiver errado:
-- ROLLBACK;

-- Se todos os checks = 1:
-- COMMIT;