# Planejamento — Gestão de Veículos e Vagas (v3 — modelo definitivo para homologação)

**Fonte única V3 (caminho completo):**  
`c:\Users\danil\source\repos\appCondominium\docs\gestao_veiculos_vagas_v3.plan.md`  
(link relativo: [gestao_veiculos_vagas_v3.plan.md](gestao_veiculos_vagas_v3.plan.md) — este `planejamento-*.md` é índice, não substitui o `.plan.md`)

**Versão do modelo:** `schemaVersion` **3.1** (correções pós-avaliação externa 16/12/2026 — §II.4 do `.plan.md`).

**Status:** **não aprovado** para implementação. Aguardar aprovação expressa do modelo de dados definitivo.

**Supersede:** [planejamento-gestao-veiculos-vagas-v2.md](planejamento-gestao-veiculos-vagas-v2.md) — políticas revogadas listadas no §2 comparativo.

**Status (dez/2025):** planejamento **suspenso** — retomada da arquitetura V3 posteriormente. **Escopo em produção agora:** apenas catálogos globais `VeiculoTipo`, `VeiculoFabricante`, `VeiculoModelo` (fora deste documento).

**Escopo original do plano:** somente planejamento (sem código, DDL, DML, migrations, importações, commits).

**Decisões de negócio já homologadas e preservadas:** 1A capacidade agregada; 2A autorização unificada; SCO sem viaturas/cross-DB; demais requisitos §1–§18 do briefing original; mais decisões §1 deste documento.

---

## 1. Decisões aprovadas (V3 — não reabrir)

| # | Decisão |
|---|---------|
| D1 | CRUD centralizado **plataforma** (administração): `FabricanteVeiculo`, `ModeloVeiculo`, `VeiculoCor`, `TipoVeiculo` ampliado |
| D2 | Port SCO: estruturas, regras (`VeiculoCatalogoValidacao`, serviços exclusão lógica/restauração), telas reescritas padrão AppCondominium (`categoriachamado` / `lst-sge`) |
| D3 | `Vaga.IdUnidade` opcional — **0..1** unidade por vaga |
| D4 | Autorização veicular: **`IdVeiculo`** — sem cadastro/placa duplicados na autorização |
| D5 | Cores: tabela editável `VeiculoCor` |
| D6 | Relatórios: exportação Excel/PDF com permissão RBAC `Exportar` |
| D7 | Ampliar tipos além do enum SCO 1–6 via **`TipoVeiculo`**; **bicicleta convencional fora do escopo** |
| D8 | `ConfiguracaoUnidadeVeiculo` mantida (ver §6 comparativo) — **não** colunas em `Unidade` |

---

## 2. Comparativo V1 × V2 × V3

| Tema | V1 | V2 | **V3** |
|------|----|----|--------|
| Tabelas novas | ~18 | 15 | **16** (+`TipoVeiculo`) |
| Tipo veículo | Tabela + FK duplicada no veículo | Byte no modelo | **`TipoVeiculo` + FK em `ModeloVeiculo`** (CRUD + ampliação) |
| `Veiculo` FKs modelo | Tipo+fabricante+modelo | Só modelo | Só `IdModeloVeiculo` + cor |
| Placa persistida | Placa + normalizada | Normalizada + exibição | **Somente `PlacaNormalizada`** |
| `NaoEmplacado` | Sim | Mantido | **Eliminado — derivado** |
| `VeiculoMovimentacao.IdVeiculo` | NULL + fusão | NULL + fusão | **NOT NULL — cadastrar/localizar antes** |
| Anti-duplicata entrada | Placa | Placa | **`IdVeiculo` (presente aberto)** |
| Autorização placa | Snapshot | Placa condicional | **Só `IdVeiculo` (NULL a pé)** |
| `VeiculoUnidade` | Principal+Ativo | DataHoraDesvinculo | **Só vínculos ativos; eventos na desvinculação** |
| IRR auto idempotência | Por dia | Por dia | **Por fato gerador contínuo** |
| Capacidade | Risco double-count | Função derivada | **Função + exemplos E1–E6** |
| Catálogo admin | Indefinido | Seed vs CRUD | **CRUD plataforma aprovado** |
| Export | N/A | Greenfield | **RBAC Exportar aprovado** |

**Políticas V2 revogadas em V3:** `IdVeiculo` opcional em movimentação; fusão pós-entrada; `PlacaExibicao`; `PlacaNormalizadaInformada` em autorização; `NaoEmplacado` coluna; idempotência IRR diária; `VAGAUNIDADE` RBAC.

---

## 3. Contagens exatas de schema

| Métrica | Quantidade |
|---------|------------|
| **Tabelas novas** | **16** |
| **Tabelas alteradas** | **1** (`AutorizacaoAcessoTemporario`) |
| **Tabelas reutilizadas** | **12** |

**Novas (16):** `TipoVeiculo`, `FabricanteVeiculo`, `ModeloVeiculo`, `VeiculoCor`, `ConfiguracaoVeiculoGaragem`, `ConfiguracaoUnidadeVeiculo`, `Veiculo`, `VeiculoUnidade`, `VeiculoHistoricoPlaca`, `GaragemEstacionamento`, `GaragemSetor`, `Vaga`, `VeiculoMovimentacao`, `TipoIrregularidadeVeiculo`, `IrregularidadeVeiculo`, `VeiculoEvento`.

**Reutilizadas (12):** `Condominio`, `Unidade`, `Bloco`, `Pessoa`, `pessoafisica`, `PessoaJuridica`, `PessoaVinculo`, `PapelVinculo`, `Local`, `AutorizacaoAcessoTemporario`, `ArquivoArmazenado`, `PermissionKey` (+ `PerfilPermissao` / `PessoaPermissaoExcecao` via RBAC).

---

## 4. Comparativo `ConfiguracaoUnidadeVeiculo` × colunas em `Unidade`

| Critério | Colunas em `Unidade` | `ConfiguracaoUnidadeVeiculo` (escolhido) |
|----------|----------------------|------------------------------------------|
| Acoplamento | Mistura cadastro estrutural (bloco, número, tipo unidade) com regra de módulo opcional | Separação por domínio |
| Módulo desligado | Colunas nullable em toda unidade (“lixo” sem veículos) | **Sem linha** = herda padrão do condomínio |
| Cardinalidade | 1:1 implícita para todas as unidades | **Sparse** — só unidades com override |
| Consultas limite | `JOIN Unidade` sempre | `LEFT JOIN` config override |
| Padrão existente | `Unidade` mínima em `schema.sql` | Alinha a `ConfiguracaoCondominio` (tema) vs módulo veículos |
| Manutenção | Alterar `Unidade` afeta gerador/CRUD legado | Migração isolada do módulo |

**Decisão V3:** manter **`ConfiguracaoUnidadeVeiculo`**; **não** alterar `Unidade`.

---

## 5. Relacionamentos e cardinalidades

```text
TipoVeiculo 1───N ModeloVeiculo N───1 FabricanteVeiculo
VeiculoCor 1───N Veiculo
ModeloVeiculo 1───N Veiculo
Condominio 1───1 ConfiguracaoVeiculoGaragem
Condominio 1───N ConfiguracaoUnidadeVeiculo N───1 Unidade
Veiculo N───N Unidade via VeiculoUnidade (só vínculos ativos)
Veiculo 1───N VeiculoHistoricoPlaca
Veiculo 1───N VeiculoMovimentacao
Condominio 1───N GaragemEstacionamento 1───N GaragemSetor 1───N Vaga
Vaga N───0..1 Unidade
Veiculo 0..1───N AutorizacaoAcessoTemporario (IdVeiculo NULL = acesso a pé)
Veiculo 1───N IrregularidadeVeiculo
VeiculoMovimentacao 0..1───N IrregularidadeVeiculo (origem auto)
Veiculo / Movimentacao / Irregularidade ─── VeiculoEvento (trilha)
ArquivoArmazenado 0..1───1 IrregularidadeVeiculo (foto)
Local 0..1───N VeiculoMovimentacao (entrada e saída separadas)
```

---

## 6. Regras para informações derivadas

| Derivado | Regra |
|----------|--------|
| UI “Não emplacado” | `Veiculo.PlacaNormalizada IS NULL AND Veiculo.Chassi IS NOT NULL` |
| Tipo/marca no veículo | `JOIN ModeloVeiculo` → `TipoVeiculo`, `FabricanteVeiculo` |
| Situação autorização | Revogada ⇔ `DataHoraRevogacao IS NOT NULL`; Expirada ⇔ sem revogação ∧ fora janela (pontual `DataHoraFim` ou recorrente); Vigente ⇔ demais |
| Modalidade/destinação vaga | `COALESCE(Vaga, Setor, Garagem)` para cada atributo nullable na vaga/setor |
| Capacidade elegível condomínio | Função `CapacidadeElegivel(IdCondominio)` — §8 |
| Ocupação presente | `COUNT(DISTINCT IdVeiculo) FROM VeiculoMovimentacao WHERE DataHoraSaida IS NULL` |
| Ocupação histórica em T | Para cada instante T: movimentos com `DataHoraEntrada <= T AND (DataHoraSaida IS NULL OR DataHoraSaida > T)` |
| Placa válida para autorização/portaria | **Somente** `Veiculo.PlacaNormalizada` **atual** — histórico **não** autoriza |
| Limite unidade simultaneous | Conta presentes com `IdUnidade` e `ModeloVeiculo.IdTipoVeiculo IN TiposContabilizadosLimite` |

---

## 7. Dicionário de dados completo

Convenções: `ENGINE=InnoDB`, `utf8mb4`, `INT UNSIGNED` salvo indicação; catálogos globais **sem** `IdCondominio`; entidades operacionais com `IdCondominio NOT NULL` e FK compostas com tenant onde aplicável.

### 7.1 `TipoVeiculo` (catálogo global — CRUD plataforma)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdTipoVeiculo` | INT UNSIGNED | Não | AI | PK | Identificador |
| `CodigoLegado` | TINYINT UNSIGNED | Sim | NULL | UNIQUE (onde NOT NULL) | Mapeamento import SCO 1–6; NULL para tipos novos |
| `Nome` | VARCHAR(50) | Não | — | UNIQUE | Rótulo admin (Moto, Carro, … Van, etc.) |
| `Ativo` | TINYINT(1) | Não | 1 | INDEX | Situação; bicicleta **não** entra no seed |
| `OrdemExibicao` | SMALLINT UNSIGNED | Não | 0 | — | Combos |

**Seed:** registros 1–6 alinhados SCO (`CodigoLegado` 1–6); tipos adicionais condomínio com `CodigoLegado` NULL.

---

### 7.2 `FabricanteVeiculo` (catálogo global — port SCO)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdFabricanteVeiculo` | INT UNSIGNED | Não | AI | PK | |
| `Nome` | VARCHAR(100) | Não | — | UNIQUE lógico (ativos) | RN SCO fabricante |
| `Excluido` | TINYINT(1) | Não | 0 | INDEX | Exclusão lógica SCO |

---

### 7.3 `ModeloVeiculo` (catálogo global — port SCO)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdModeloVeiculo` | INT UNSIGNED | Não | AI | PK | |
| `IdFabricanteVeiculo` | INT UNSIGNED | Não | — | FK → FabricanteVeiculo | |
| `IdTipoVeiculo` | INT UNSIGNED | Não | — | FK → TipoVeiculo | Substitui byte SCO; ampliação tipos |
| `Nome` | VARCHAR(100) | Não | — | INDEX (IdFabricante, Nome) | Unicidade ativos no serviço |
| `Excluido` | TINYINT(1) | Não | 0 | INDEX | |

**Eliminado vs SCO:** `TipoCombustivel`.

---

### 7.4 `VeiculoCor` (catálogo global)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdVeiculoCor` | INT UNSIGNED | Não | AI | PK | |
| `Nome` | VARCHAR(40) | Não | — | UNIQUE | Cor obrigatória §3 |
| `Ativo` | TINYINT(1) | Não | 1 | | |

---

### 7.5 `ConfiguracaoVeiculoGaragem` (1:1 condomínio)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdConfiguracaoVeiculoGaragem` | INT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Não | — | UNIQUE, FK → Condominio | Tenant |
| `HabilitarCadastroVeiculos` | TINYINT(1) | Não | 0 | | Eixo §2 |
| `HabilitarEntradaSaida` | TINYINT(1) | Não | 0 | | Eixo §2 |
| `HabilitarGaragens` | TINYINT(1) | Não | 0 | | Eixo §2 |
| `HabilitarControleCapacidade` | TINYINT(1) | Não | 0 | | 1A |
| `IdentificacaoCondutor` | TINYINT UNSIGNED | Não | 0 | | 0/1/2 §8 |
| `ModoLimiteUnidade` | TINYINT UNSIGNED | Não | 0 | | 0 sem / 1 manual / 2 por vagas §7 |
| `LimitePadraoUnidade` | INT UNSIGNED | Sim | NULL | | |
| `AcaoExcederLimiteUnidade` | TINYINT UNSIGNED | Não | 0 | | 0 alerta / 1 autorização / 2 impedir |
| `AcaoExcederCapacidade` | TINYINT UNSIGNED | Não | 0 | | Idem |
| `TiposContabilizadosLimite` | JSON | Não | — | | Array de `IdTipoVeiculo` |
| `PrazoRegularizacaoPlacaDias` | INT UNSIGNED | Sim | NULL | | NULL = sem prazo |
| `LimiteVisitantesSimultaneosUnidade` | INT UNSIGNED | Sim | NULL | | §9 |
| `TempoMaxPermanenciaVisitanteMin` | INT UNSIGNED | Sim | NULL | | §9 |
| `ContabilizarVisitanteNoLimiteUnidade` | TINYINT(1) | Não | 0 | | §9 |
| `ContabilizarPrestadorNoLimiteUnidade` | TINYINT(1) | Não | 0 | | §10 |
| `TempoMaxRotativaMin` | INT UNSIGNED | Sim | NULL | | §11 |
| `CapacidadeManualCondominio` | INT UNSIGNED | Sim | NULL | | Fallback §8 |
| `MoradorVeHistoricoMovimentacoes` | TINYINT(1) | Não | 0 | | §14 |
| `MoradorVeIrregularidades` | TINYINT(1) | Não | 1 | | §14 |

---

### 7.6 `ConfiguracaoUnidadeVeiculo` (override sparse)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdCondominio` | INT UNSIGNED | Não | — | PK composta | |
| `IdUnidade` | INT UNSIGNED | Não | — | PK composta, FK composta → Unidade(IdUnidade,IdCondominio) | |
| `ModoLimite` | TINYINT UNSIGNED | Sim | NULL | | NULL herda condomínio |
| `LimiteManual` | INT UNSIGNED | Sim | NULL | | §7 |

---

### 7.7 `Veiculo` (por condomínio)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdVeiculo` | INT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Não | — | FK → Condominio, INDEX | Tenant |
| `PlacaNormalizada` | CHAR(7) | Sim | NULL | UNIQUE (IdCondominio, PlacaNormalizada) | Única forma persistida; UI formata |
| `Chassi` | VARCHAR(17) | Sim | NULL | UNIQUE (IdCondominio, Chassi) | Obrig. se sem placa §3 |
| `IdModeloVeiculo` | INT UNSIGNED | Não | — | FK → ModeloVeiculo | Tipo/marca derivados |
| `IdVeiculoCor` | INT UNSIGNED | Não | — | FK → VeiculoCor | §3 |
| `AnoFabricacao` | SMALLINT UNSIGNED | Sim | NULL | | Opcional §3 |
| `Observacoes` | VARCHAR(1000) | Sim | NULL | | |
| `Situacao` | TINYINT UNSIGNED | Não | 1 | INDEX | 1 Ativo / 0 Inativo |
| `DataLimiteRegularizacaoPlaca` | DATE | Sim | NULL | | Pendência emplacamento |
| `IdPessoaInclusao` | INT UNSIGNED | Não | — | FK → Pessoa | |
| `DataHoraInclusao` | DATETIME(3) | Não | — | | |
| `IdPessoaAlteracao` | INT UNSIGNED | Sim | NULL | FK | |
| `DataHoraAlteracao` | DATETIME(3) | Sim | NULL | | |

**CHECK (aplicação + migration):** (`PlacaNormalizada IS NOT NULL`) XOR (emplacado futuro: chassi obrigatório se placa nula); veículo ativo emplacado exige placa.

**Eliminado:** `NaoEmplacado`, `PlacaExibicao`, FK tipo/fabricante redundantes.

---

### 7.8 `VeiculoUnidade` (somente vínculos ativos)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdCondominio` | INT UNSIGNED | Não | — | FK composta | |
| `IdVeiculo` | INT UNSIGNED | Não | — | PK composta, FK composta → Veiculo | |
| `IdUnidade` | INT UNSIGNED | Não | — | PK composta, FK composta → Unidade | |
| `IdPessoaInclusao` | INT UNSIGNED | Não | — | FK | |
| `DataHoraInclusao` | DATETIME(3) | Não | — | | |

**PK:** (`IdCondominio`, `IdVeiculo`, `IdUnidade`). **Desvincular:** `DELETE` após `VeiculoEvento` `VINCULO_UNIDADE_REMOVIDO`. Sem vigência/colunas Ativo/Principal.

---

### 7.9 `VeiculoHistoricoPlaca`

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdHistoricoPlaca` | BIGINT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Não | — | FK composta | |
| `IdVeiculo` | INT UNSIGNED | Não | — | FK composta → Veiculo | |
| `PlacaNormalizadaAnterior` | CHAR(7) | Sim | NULL | INDEX | Primeira placa: NULL |
| `PlacaNormalizadaNova` | CHAR(7) | Não | — | INDEX | |
| `DataHora` | DATETIME(3) | Não | — | | |
| `IdPessoa` | INT UNSIGNED | Não | — | FK | |
| `Origem` | TINYINT UNSIGNED | Não | — | | 1 Web / 2 Mobile / 3 Integração |

`VeiculoEvento` referencia `IdHistoricoPlaca` — **não** duplica placas no JSON.

---

### 7.10 `GaragemEstacionamento`

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdGaragem` | INT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Não | — | FK, UNIQUE(IdCondominio,Nome) | |
| `Nome` | VARCHAR(100) | Não | — | | §5 |
| `Modalidade` | TINYINT UNSIGNED | Não | — | | 1 Fixa / 2 Livre / 3 Rotativa |
| `Destinacao` | TINYINT UNSIGNED | Não | — | | 1 Moradores / 2 Visitantes / 3 Prestadores / 4 Compartilhada — **administrativa** |
| `CapacidadeManual` | INT UNSIGNED | Sim | NULL | | Somente se **zero** vagas nesta garagem |
| `Observacoes` | VARCHAR(1000) | Sim | NULL | | |
| `Situacao` | TINYINT UNSIGNED | Não | 1 | | 1 Ativa / 0 Inativa |

---

### 7.11 `GaragemSetor`

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdSetor` | INT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Não | — | FK composta | |
| `IdGaragem` | INT UNSIGNED | Não | — | FK composta → Garagem | |
| `Nome` | VARCHAR(80) | Não | — | UNIQUE(IdGaragem,Nome) | |
| `Modalidade` | TINYINT UNSIGNED | Sim | NULL | | Herda garagem |
| `Destinacao` | TINYINT UNSIGNED | Sim | NULL | | Herda |
| `CapacidadeManual` | INT UNSIGNED | Sim | NULL | | Se zero vagas no setor |
| `Situacao` | TINYINT UNSIGNED | Não | 1 | | |

---

### 7.12 `Vaga`

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdVaga` | INT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Não | — | FK composta | |
| `IdGaragem` | INT UNSIGNED | Não | — | FK composta | |
| `IdSetor` | INT UNSIGNED | Sim | NULL | FK composta | |
| `IdUnidade` | INT UNSIGNED | Sim | NULL | FK composta → Unidade | **0..1** §6 D3 |
| `Identificacao` | VARCHAR(30) | Não | — | UNIQUE(IdGaragem, IdSetor, Identificacao)* | *setor NULL: índice funcional ou sentinela 0 |
| `Modalidade` | TINYINT UNSIGNED | Sim | NULL | | Herança |
| `Destinacao` | TINYINT UNSIGNED | Sim | NULL | | Herança |
| `Dimensao` | TINYINT UNSIGNED | Sim | NULL | | 1 P / 2 Padrão / 3 G |
| `Cobertura` | TINYINT UNSIGNED | Sim | NULL | | 1 Coberta / 2 Descoberta |
| `ReservaEspecial` | TINYINT UNSIGNED | Sim | NULL | | 1 PCD / 2 Idoso |
| `TemCarregadorEletrico` | TINYINT(1) | Não | 0 | | |
| `Disposicao` | TINYINT UNSIGNED | Sim | NULL | | 1 Indep. / 2 Dep. |
| `IdVagaBloqueadora` | INT UNSIGNED | Sim | NULL | FK self | Dependente |
| `Observacoes` | VARCHAR(1000) | Sim | NULL | | |
| `SituacaoAdmin` | TINYINT UNSIGNED | Não | 1 | INDEX | 1 Ativa / 0 Inativa / 2 Interditada |
| `MotivoInterdicao` | VARCHAR(500) | Sim | NULL | | |
| `PrevisaoLiberacao` | DATE | Sim | NULL | | |

---

### 7.13 `VeiculoMovimentacao`

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdMovimentacao` | BIGINT UNSIGNED | Não | AI | PK | Volume |
| `IdCondominio` | INT UNSIGNED | Não | — | FK, INDEX | Tenant |
| `IdVeiculo` | INT UNSIGNED | Não | — | FK composta → Veiculo | **Obrigatório V3** |
| `IdUnidade` | INT UNSIGNED | Sim | NULL | FK composta | Morador/visitante |
| `Finalidade` | TINYINT UNSIGNED | Não | — | INDEX | 1 Morador / 2 Visitante / 3 Prestador / 4 Outro |
| `IdAutorizacao` | INT UNSIGNED | Sim | NULL | FK composta | |
| `IdPessoaCondutor` | INT UNSIGNED | Sim | NULL | FK | Config condutor |
| `IdLocalEntrada` | INT UNSIGNED | Sim | NULL | FK → Local | Portaria entrada |
| `IdLocalSaida` | INT UNSIGNED | Sim | NULL | FK → Local | Portaria saída |
| `DataHoraEntrada` | DATETIME(3) | Não | — | | |
| `IdPessoaEntrada` | INT UNSIGNED | Não | — | FK | |
| `DataHoraSaida` | DATETIME(3) | Sim | NULL | | Presente = NULL |
| `IdPessoaSaida` | INT UNSIGNED | Sim | NULL | FK | |
| `ObservacoesEntrada` | VARCHAR(500) | Sim | NULL | | |
| `ObservacoesSaida` | VARCHAR(500) | Sim | NULL | | |
| `OrigemEntrada` | TINYINT UNSIGNED | Não | 1 | | Web/Mobile/Integração |
| `OrigemSaida` | TINYINT UNSIGNED | Sim | NULL | | |
| `IdempotencyKey` | VARCHAR(64) | Sim | NULL | UNIQUE (IdCondominio, IdempotencyKey) | |
| `IdMovimentacaoSubstituida` | BIGINT UNSIGNED | Sim | NULL | FK self | Regularização substitui inconsistência |
| `MotivoRegularizacao` | VARCHAR(1000) | Sim | NULL | | Obrig. se regularizada |

**Integridade presente:** na aplicação, no máximo uma linha com `DataHoraSaida IS NULL` por (`IdCondominio`, `IdVeiculo`) — validada na TX com lock em `Veiculo` ou config.

**Eliminado:** `PlacaNormalizada` na movimentação.

---

### 7.14 `AutorizacaoAcessoTemporario` — colunas **novas** (ALTER)

Mantidos campos atuais: `IdAutorizacao`, `IdCondominio`, `IdUnidade`, `IdPessoaVisitante`, `NomeVisitante`, `DocumentoVisitante`, `IdPessoaAutorizador`, `DataHoraInicio`, `DataHoraFim`, `TipoAcesso`, `Motivo`.

| Campo novo | Tipo | Nulo | Default | Justificativa |
|------------|------|------|---------|---------------|
| `IdVeiculo` | INT UNSIGNED | Sim | NULL | NULL = acesso **a pé**; NOT NULL = autorização veicular (D4) |
| `ModoRecorrencia` | TINYINT UNSIGNED | Não | 0 | 0 pontual / 1 recorrente |
| `DiasSemana` | TINYINT UNSIGNED | Sim | NULL | Bitmask se recorrente |
| `HoraInicioDia` | TIME | Sim | NULL | Recorrente |
| `HoraFimDia` | TIME | Sim | NULL | Recorrente |
| `DataInicioVigencia` | DATE | Sim | NULL | Recorrente |
| `DataFimVigencia` | DATE | Sim | NULL | Recorrente |
| `DataHoraRevogacao` | DATETIME(3) | Sim | NULL | Revogação (fato) |
| `IdPessoaRevogacao` | INT UNSIGNED | Sim | NULL | FK |
| `MotivoRevogacao` | VARCHAR(500) | Sim | NULL | |
| `IdPessoaEmpresa` | INT UNSIGNED | Sim | NULL | Prestador PJ |
| `FinalidadeAcesso` | VARCHAR(200) | Sim | NULL | Prestador |
| `AtendeSomenteCondominio` | TINYINT(1) | Não | 0 | |

**Pontual:** usa `DataHoraInicio`/`DataHoraFim` existentes (`ModoRecorrencia=0`). **Recorrente:** campos de vigência + horário; validação de janela na entrada.

**Eliminados vs V2:** `PlacaNormalizadaInformada`, `SituacaoAutorizacao`, qualquer placa duplicada.

---

### 7.15 `TipoIrregularidadeVeiculo`

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdTipoIrregularidade` | INT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Sim | NULL | UNIQUE parcial | NULL = sistema |
| `Codigo` | VARCHAR(40) | Não | — | UNIQUE (IdCondominio, Codigo) | Ex. `LIMITE_UNIDADE` |
| `Nome` | VARCHAR(100) | Não | — | | |
| `Ativo` | TINYINT(1) | Não | 1 | | |

---

### 7.16 `IrregularidadeVeiculo`

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdIrregularidade` | BIGINT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Não | — | FK | |
| `IdTipoIrregularidade` | INT UNSIGNED | Não | — | FK | |
| `IdVeiculo` | INT UNSIGNED | Sim | NULL | FK composta | |
| `IdUnidade` | INT UNSIGNED | Sim | NULL | FK composta | |
| `IdVaga` | INT UNSIGNED | Sim | NULL | FK composta | |
| `IdMovimentacaoOrigem` | BIGINT UNSIGNED | Sim | NULL | FK | Fato gerador auto |
| `ChaveFatoGerador` | VARCHAR(128) | Não | — | UNIQUE (IdCondominio, ChaveFatoGerador) WHERE Situacao=1** | **Idempotência contínua** |
| `Descricao` | VARCHAR(2000) | Não | — | | Manuais obrigatória |
| `DataHoraFato` | DATETIME(3) | Não | — | | |
| `DataHoraUltimaDeteccao` | DATETIME(3) | Não | — | | Atualizada se fato persiste |
| `DataHoraRegistro` | DATETIME(3) | Não | — | | |
| `IdPessoaRegistro` | INT UNSIGNED | Não | — | FK | |
| `IdArquivoArmazenado` | BIGINT UNSIGNED | Sim | NULL | FK (+ IdCondominio) | 1 foto |
| `Situacao` | TINYINT UNSIGNED | Não | 1 | INDEX | 1 Pendente / 2 Resolvida / 3 Cancelada |
| `JustificativaTratamento` | VARCHAR(1000) | Sim | NULL | | Resolução/cancelamento |
| `DataHoraTratamento` | DATETIME(3) | Sim | NULL | | |
| `IdPessoaTratamento` | INT UNSIGNED | Sim | NULL | FK | |
| `Origem` | TINYINT UNSIGNED | Não | — | | 1 Auto / 2 Manual |

**ChaveFatoGerador (exemplos):** `CAP:{IdCondominio}`, `LIM_U:{IdUnidade}:{IdVeiculo}`, `MOV:{IdMovimentacao}:PERMANENCIA`, `PLACA_VENC:{IdVeiculo}` — mesma pendência contínua **atualiza** `DataHoraUltimaDeteccao`, não INSERT novo.

---

### 7.17 `VeiculoEvento` (padrão `EncomendaEvento`)

| Campo | Tipo | Nulo | Default | PK/FK/Índice | Justificativa |
|-------|------|------|---------|--------------|---------------|
| `IdVeiculoEvento` | BIGINT UNSIGNED | Não | AI | PK | |
| `IdCondominio` | INT UNSIGNED | Não | — | INDEX | |
| `IdVeiculo` | INT UNSIGNED | Sim | NULL | FK | |
| `IdMovimentacao` | BIGINT UNSIGNED | Sim | NULL | FK | |
| `IdHistoricoPlaca` | BIGINT UNSIGNED | Sim | NULL | FK | Ponteiro — sem copiar placa |
| `IdIrregularidade` | BIGINT UNSIGNED | Sim | NULL | FK | |
| `TipoEvento` | VARCHAR(40) | Não | — | INDEX | Constantes domínio |
| `DataHoraEvento` | DATETIME(3) | Não | — | INDEX | |
| `IdPessoaAtor` | INT UNSIGNED | Sim | NULL | FK | |
| `IdVinculoAtor` | INT UNSIGNED | Sim | NULL | FK | |
| `Detalhe` | VARCHAR(2000) | Sim | NULL | JSON enxuto | Justificativas, ids |

Tipos: `ENTRADA`, `SAIDA`, `MOVIMENTACAO_REGULARIZADA`, `PLACA_ALTERADA`, `VINCULO_UNIDADE_INCLUIDO`, `VINCULO_UNIDADE_REMOVIDO`, `VEICULO_INATIVADO`, `CONFIG_ALTERADA`, …

---

## 8. Capacidade agregada (1A) — fórmula e exemplos

**Algoritmo `CapacidadeElegivel(c)`:**

```text
total := 0
para cada GaragemEstacionamento g de c onde g.Situacao = Ativa:
  se existe Vaga v em g (ou setores de g) com qualquer registro:
    total += count(v onde v.SituacaoAdmin = Ativa)
  senão se g.CapacidadeManual IS NOT NULL:
    total += g.CapacidadeManual
  (setores: mesma regra em folha — se setor tem vagas, só vagas do setor; senão CapacidadeManual do setor)

se total = 0 e todas garagens inativas ou vazias sem manual:
  se Config.CapacidadeManualCondominio IS NOT NULL:
    total := Config.CapacidadeManualCondominio

retornar total
```

| ID | Cenário | Resultado | Erro proibido |
|----|---------|-----------|---------------|
| E1 | Garagem A: 10 vagas ativas, manual=50 | **10** | Somar 60 |
| E2 | Garagem B: 0 vagas, manual=30 | **30** | Ignorar manual |
| E3 | Garagem C: 5 vagas, 2 interditadas | **3** | Contar interditadas |
| E4 | Garagem inativa, 20 vagas | **0** | Contar inativa |
| E5 | Setor com 4 vagas; garagem manual=100 | **4** naquele ramo | Double-count pai |
| E6 | Nenhuma garagem ativa com contribuição; manual condomínio=100 | **100** | Usar fallback com garagem vazia cadastrada ativa sem manual |

**Ocupação:** `COUNT` movimentos abertos (`DataHoraSaida IS NULL`) — **todos** os veículos presentes; destinação de vaga **não** filtra.

---

## 9. Atomicidade e concorrência (entrada)

```text
BEGIN;
  SELECT * FROM ConfiguracaoVeiculoGaragem WHERE IdCondominio = @c FOR UPDATE;
  SELECT * FROM Veiculo WHERE IdVeiculo = @v AND IdCondominio = @c FOR UPDATE;
  -- falha se EXISTS movimento aberto para (@c, @v)
  -- validar Veiculo.Situacao, autorização (IdVeiculo + placa ATUAL), limites, capacidade
INSERT VeiculoMovimentacao (IdVeiculo NOT NULL, ...);
INSERT VeiculoEvento TIPO=ENTRADA;
  -- IRR auto: UPSERT por ChaveFatoGerador
COMMIT;
```

**Validações na mesma transação:** capacidade 1A; limite unidade/finalidade; uma entrada aberta por `IdVeiculo`.

---

## 10. Exemplos de validação de regras críticas

| Cenário | Entrada | Resultado esperado |
|---------|---------|-------------------|
| V1 | 2ª entrada mesmo `IdVeiculo` sem saída | **Rejeitar** (duplicata) |
| V2 | Entrada não emplacado | Veículo com `Chassi`, `PlacaNormalizada` NULL — OK |
| V3 | Autorização com `IdVeiculo` A; placa do veículo alterada após autorização | Valida **placa atual** no veículo + autorização ainda vigente |
| V4 | LPR lê placa antiga no histórico | **Não** autoriza; opcional IRR |
| V5 | 2 threads na última vaga capacidade | Apenas uma `COMMIT`; outra falha capacidade |
| V6 | Limite unidade=2, já 2 presentes mesma unidade | Ação conforme config (alerta/autorização/bloqueio) |
| V7 | IRR capacidade excedida persiste 5 dias | **1** IRR Pendente; `DataHoraUltimaDeteccao` atualiza |
| V8 | Regularização saída sem entrada | Nova movimentação ou `IdMovimentacaoSubstituida` + evento + motivo |
| V9 | Visitante a pé | Autorização `IdVeiculo` NULL; movimentação veicular exige veículo cadastrado |
| V10 | Desvincular unidade | DELETE `VeiculoUnidade` + evento; histórico em `VeiculoEvento` |

---

## 11. Estimativa de crescimento (premissas explícitas)

| Tabela | Premissa | Ordem de grandeza (5 anos) |
|--------|----------|----------------------------|
| `VeiculoMovimentacao` | 200 condomínios × 300 unidades × 4 entradas/dia/unidade média × 365 × 5 | **~4,4×10⁸** linhas — **particionar** por `DataHoraEntrada` ano/mês antes de escala |
| `VeiculoEvento` | ~1,2 eventos por movimentação | Proporcional a movimentações |
| `VeiculoHistoricoPlaca` | &lt;5% veículos/ano alteram placa | Baixo |
| `IrregularidadeVeiculo` | 2% movimentações geram IRR | Médio |
| Catálogos globais | Estável (&lt;500 modelos) | Desprezível |

**Mitigação V1:** índices listados; retenção/arquivamento movimentações após N meses (campo config **futuro**, não obrigatório na primeira migration).

---

## 12. Matriz de rastreabilidade (requisitos aprovados)

| Requisito original | Atendimento V3 |
|--------------------|----------------|
| §1 Reaproveitamento / análise | Diagnóstico V1–V2 preservado; SCO port §1 D2 |
| §2 Eixos independentes | `ConfiguracaoVeiculoGaragem` flags |
| §3 Cadastro veículo | `Veiculo`, validação placa SCO, histórico placa |
| §3 Não emplacado | Chassi + placa derivada UI |
| §3 Multi-unidade | `VeiculoUnidade` |
| §4 Cadastro só condomínio | RBAC `VEICULO` |
| §5 Garagens/vagas/lote | `Garagem*`, `Vaga` |
| §6 Vaga↔unidade sem veículo-vaga | `Vaga.IdUnidade` |
| §7 Limite simultâneo | Config + presentes por unidade/tipo |
| §8 Entrada/saída | `VeiculoMovimentacao` + veículo obrigatório |
| §9 Visitantes | `Autorizacao` + `Finalidade` |
| §10 Prestadores | Campos autorização + finalidade |
| §11 Capacidade 1A | §8 deste doc |
| §12 Irregularidades | `Irregularidade*` + foto FK |
| §13 Sem notificações | Nenhuma tabela mensageria |
| §14 App morador | Config visibilidade + APIs leitura |
| §15 Portaria | Movimentação compartilhada web/mobile |
| §16 Dashboard/relatórios/export | Queries + RBAC Exportar (D6) |
| §17 RBAC/auditoria | Permissões + `VeiculoEvento` |
| §18 Integrações | `Origem*`, `IdempotencyKey` |
| Decisões V3 §1 | D1–D8 neste documento |

---

## 13. Parecer final revisor independente (`mdatec-qualidade`)

Referência: [6224e07a-4c4b-4329-a22b-8fe93b2780d3](6224e07a-4c4b-4329-a22b-8fe93b2780d3).

| Item | Situação pós-documento V3 |
|------|---------------------------|
| Veredito DDL | **Ainda reprovado** até homologação explícita vossa |
| Direção V3 | **Aprovada conceitualmente** |
| Artefato V3 no repo | **Presente** (este ficheiro) |
| Contagem 16+1 | **Fechada** com `TipoVeiculo` |
| FK compostas / atomicidade | **Especificadas** §7 e §9 |
| Capacidade E1–E6 | **Incorporadas** §8 |
| Pendência revisor | Implementar índice parcial MySQL ou lock pessimista em testes Tier A antes migration |

---

## 14. Decisões realmente pendentes

| # | Assunto | Nota |
|---|---------|------|
| P1 | Índice único “presente por veículo” | MySQL 8.0.13+ índice funcional vs lock `FOR UPDATE` em `Veiculo` — **implementação**, não modelo |
| P2 | Múltiplos veículos numa autorização | Fora do escopo aprovado (0..1 `IdVeiculo`) |
| P3 | Retenção/arquivamento movimentações | Política de anos — não bloqueia DDL inicial |

**Não são pendências:** itens D1–D8 §1.

---

## 15. RBAC, API, UI, fases (V3)

- **Plataforma:** `TIPOVEICULO`, `FABRICANTEVEICULO`, `MODELOVEICULO`, `VEICULOCOR` — CRUD administração central.
- **Condomínio:** `VEICULO`, `GARAGEM`, `VAGA`, `CONFIGVEICULOGARAGEM`, `VEICULOMOVIMENTACAO`, `VEICULOREGULARIZACAO`, `VEICULOIRREGULARIDADE`, `VEICULODASHBOARD`, `VEICULORELATORIO` com **`Exportar`** onde aplicável.
- **Port SCO:** serviços/validações; telas Angular conforme `categoriachamado`.
- **Flutter:** mesmas APIs; entrada exige fluxo “resolver `IdVeiculo`”.

**Fases (após aprovação):** (1) catálogos + import seed SCO; (2) config + veículo; (3) garagens; (4) autorização ALTER; (5) movimentação + TX; (6) IRR + eventos; (7) dashboard/export; (8) mobile.

---

## Restrição final

Modelo V3 documentado para **homologação**. Sem implementação até aprovação expressa e `APP-AUTORIZAR` nos paths aplicáveis.