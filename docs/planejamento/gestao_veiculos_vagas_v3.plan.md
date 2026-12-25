---
name: Gestão Veículos e Vagas V3
overview: Planejamento consolidado e autossuficiente — Gestão de Veículos e Vagas no AppCondominium (modelo V3). 16 tabelas novas, 1 alterada. Não aprovado para implementação.
status: aguardando_homologacao_modelo
schemaVersion: 3.1
revision: pós-avaliação-externa-2026-12-16
tabelas_novas: 16
tabelas_alteradas: 1
tabelas_reutilizadas: 12
isProject: true
---

# Gestão de Veículos e Vagas — Planejamento V3 (`.plan.md`)

## Local canónico — única fonte autossuficiente

| | |
|---|---|
| **Caminho completo (Windows)** | `c:\Users\danil\source\repos\appCondominium\docs\gestao_veiculos_vagas_v3.plan.md` |
| **Relativo ao repositório** | `docs/gestao_veiculos_vagas_v3.plan.md` |
| **Espelho de trabalho** | `docs/planejamento/gestao_veiculos_vagas_v3.plan.md` (manter sincronizado com o canónico) |

Qualquer outro caminho (`.cursor/plans/`, raiz do repo, `planejamento-*.md` sem este ficheiro) **não** é a fonte do V3 consolidado. Alterações de plano entram **só** neste ficheiro.

**Status:** **não aprovado** para implementação. Destina-se à avaliação externa e aprovação definitiva do modelo de dados.  
**Escopo:** somente planejamento — sem código, DDL/DML, migrations, importações, commits, push ou publicação.

---

## Parte I — Contexto e diagnóstico (evidências)

### I.1 Situação no AppCondominium (RDS `condominium`, leitura 16/12/2026)

- **76 tabelas** no schema `condominium`; **nenhuma** tabela de veículo, vaga, garagem, fabricante ou modelo.
- Estruturas âncora: `Unidade`, `Pessoa`, `PessoaVinculo`, `PapelVinculo`, `AutorizacaoAcessoTemporario` (11 campos, sem veículo/recorrência/revogação), `Local`, `ConfiguracaoCondominio`, `ArquivoArmazenado`, `EncomendaEvento`, `ChamadoHistorico`, RBAC (`PermissionKey`).
- Multi-tenant: JWT + middleware + `HasQueryFilter` por `IdCondominio`.
- Visitantes/prestadores: papéis em `PessoaVinculo` (códigos 8, 15, 23, etc.); não há entidade `Visitante` separada.
- Portaria operacional hoje: encomendas/chamados; **sem** entrada/saída de veículos.
- `Unidade` (schema atual): `IdUnidade`, `IdCondominio`, `IdBloco`, `Numero`, `IdTipoUnidade`, `IdHidrometro` — **sem** campos de módulo veículos.

### I.2 SCO (`controleocorrencias`, mesmo RDS — somente referência de port)

- `fabricanteveiculo` (68), `modeloveiculo` (309), `viatura` (52 — **não importar**).
- Import one-shot: fabricantes + modelos via `NovaTabelaVeiculosMd001.sql`; mapear tipos SCO 1–6 para `TipoVeiculo.CodigoLegado`.
- **Sem** dependência runtime entre schemas; portar validações/serviços para `AppCondominium.*`.

### I.3 Módulo greenfield

Cadastro veículos, garagens, movimentações e irregularidades são **novos**. Reaproveitamento: pessoas/vínculos, autorização temporária (ALTER), `Local` (portaria entrada/saída), RBAC, S3/`ArquivoArmazenado`, padrões SGE Angular e portaria mobile (encomendas/chamados).

---

## Parte II — Decisões homologadas (não reabrir)

### II.1 Decisões de negócio originais (briefing)

| ID | Decisão |
|----|---------|
| N1 | **1A** — Capacidade/ocupação **agregada do condomínio**; destinação de garagens/vagas é **administrativa**; limites por unidade/finalidade **independentes** |
| N2 | **2A** — Autorização unificada em `AutorizacaoAcessoTemporario` (a pé ou com veículo; pontual/recorrente/revogação) |
| N3 | Três eixos **independentes** por condomínio: cadastro veículos · entrada/saída · garagens/vagas |
| N4 | Cadastro permanente de veículos **somente** administração/portaria (RBAC); morador **consulta** |
| N5 | Sem workflow aprovação cadastral, notificações (adiadas), WhatsApp, cobrança, ocupação física por vaga |
| N6 | Cadastro **único** de veículo por condomínio; mesma placa não duplicada; histórico de placa |
| N7 | Vaga opcional à unidade; **sem** vínculo permanente veículo↔vaga |
| N8 | SCO: catálogos sem viaturas; sem cross-DB permanente |

### II.2 Decisões V3 (consolidadas neste chat)

| ID | Decisão |
|----|---------|
| D1 | CRUD **plataforma**: `TipoVeiculo`, `FabricanteVeiculo`, `ModeloVeiculo`, `VeiculoCor` |
| D2 | Port SCO: entidades, `VeiculoCatalogoValidacao`, serviços exclusão lógica/restauração; telas reescritas `categoriachamado` / `lst-sge` |
| D3 | `Vaga.IdUnidade` — **0..1** |
| D4 | Autorização veicular: **`IdVeiculo`** apenas (sem placa/cadastro duplicado) |
| D5 | `VeiculoCor` tabela editável |
| D6 | Export Excel/PDF com RBAC **`Exportar`** |
| D7 | Tipos ampliados via `TipoVeiculo`; **bicicleta convencional fora** do escopo inicial |
| D8 | Manter `ConfiguracaoUnidadeVeiculo`; **não** alterar `Unidade` |

### II.3 Correções estruturais V3 (obrigatórias)

1. `VeiculoMovimentacao.IdVeiculo` **NOT NULL** — localizar ou cadastrar veículo **antes** da entrada; sem fusão posterior.  
2. Não emplacado: **chassi** no cadastro; anti-duplicata entrada por **`IdVeiculo`**, não só placa.  
3. Persistir **somente** `PlacaNormalizada`; UI formata exibição.  
4. **Sem** coluna `NaoEmplacado` — derivado na UI.  
5. `VeiculoHistoricoPlaca` estruturado; placas antigas **não** autorizam acesso.  
6. `ConfiguracaoUnidadeVeiculo` vs `Unidade` — manter tabela sparse (§IV.4).  
7. `VeiculoUnidade`: só vínculos ativos; alterações em `VeiculoEvento`.  
8. IRR automática: idempotência por **fato gerador** (`ChaveFatoGerador`), não por dia.  
9. Fórmula capacidade 1A com exemplos E1–E10 (§VIII); setor `CapacidadeManual`.  
10. Atomicidade TX: capacidade, limites, duplicata (§IX).  
11. `AutorizacaoAcessoTemporario` sem campos deriváveis/redundantes.  
12. FK multi-tenant compostas, regularização, ocupação histórica, eventos.

### II.4 Correções pós-avaliação externa (V3.1 — obrigatórias antes da homologação)

1. **Capacidade:** algoritmo contempla `GaragemSetor.CapacidadeManual`, vagas por setor, vagas diretas na garagem (`IdSetor` NULL), combinações no mesmo ramo, garagens/setores inativos (contribuição 0) e vagas interditadas/inativas (excluídas do somatório). **Fallback** `CapacidadeManualCondominio` **somente** quando **não existir** estrutura de capacidade aplicável (ex.: nenhuma garagem ativa no condomínio), **nunca** porque o total calculado foi 0 com estrutura existente.  
2. **Regularização:** `SituacaoRegistro` em movimentação; substituídas/canceladas **fora** de ocupação atual, histórica efetiva, limites e unicidade de presentes; histórico preservado **sem** DELETE físico.  
3. **IRR automática:** `IdPessoaRegistro` opcional; idempotência **pendente** por `ChaveFatoGerador`; após resolver/cancelar, novo ciclo do fato pode gerar novo registro **sem** duplicar pendente contínua.  
4. **`VeiculoEvento`:** FKs opcionais para garagem, setor, vaga, unidade, autorização, configuração unidade e demais entidades do módulo; índices por tenant + entidade + período.  
5. **Autorização:** semântica explícita `DataHoraInicio/Fim` (pontual / envelope legado) vs `DataInicioVigencia`/`DataFimVigencia` + horários diários (recorrente); `AtendeSomenteCondominio` documentado sem duplicar `TipoAcesso`.  
6. **`IdSetorChaveUnicidade`:** coluna **gerada** `STORED` (`IFNULL(IdSetor,0)`); integridade garagem↔setor↔vaga; bloqueio de ciclos em `IdVagaBloqueadora`.  
7. **Placa histórica na movimentação:** função `PlacaVigenteEm(IdVeiculo, DataHora)` a partir de `Veiculo` + `VeiculoHistoricoPlaca` — **sem** coluna redundante obrigatória em `VeiculoMovimentacao`.  
8. **Catálogos:** unicidade sob concorrência (índice parcial ativo + TX); tipos IRR globais com `IdCondominioChave` gerado para UNIQUE com `NULL` seguro.  
9. **Canal × forma:** `OrigemEntrada`/`OrigemSaida` = canal operacional; `FormaIdentificacaoEntrada`/`FormaIdentificacaoSaida` = manual vs automática (sem equipamentos V1).  
10. **Índices** alinhados a consultas portaria/relatórios; FKs compostas validadas contra PKs tenant existentes.  
11. **Sem particionamento/arquivamento** nesta versão; nota de restrições MySQL (FK + UNIQUE) na Parte XVI.  
12. **Presente:** UNIQUE funcional + TX; locks também em alterações concorrentes de capacidade/limites.  
13. **Cobertura funcional** portaria mobile, autorizações antecipadas, dashboard, relatórios/filtros, rotativa e entrada por exceção (permissão, responsável, justificativa).

---

## Parte III — Comparativo V1 × V2 × V3

| Tema | V1 | V2 | V3 |
|------|----|----|-----|
| Tabelas novas | ~18 | 15 | **16** |
| Tipo veículo | Tabela + FKs duplicadas em `Veiculo` | Byte em modelo | **`TipoVeiculo` + FK em `ModeloVeiculo`** |
| Movimentação | Placa opcional / fusão | IdVeiculo opcional | **IdVeiculo obrigatório** |
| Placa persistida | Dupla | Normalizada + exibição | **Só normalizada** |
| Autorização veículo | — | Placa snapshot | **IdVeiculo** |
| IRR auto | — | Por dia | **Por ChaveFatoGerador** |
| Capacidade | Risco double-count | Função derivada | **Função + E1–E10; setor manual** |
| Catálogo | Indefinido | Seed | **CRUD plataforma** |
| Export | — | Greenfield | **RBAC Exportar** |

**Políticas revogadas (V1/V2):** fusão pós-entrada; `PlacaExibicao`; `PlacaNormalizadaInformada`; `NaoEmplacado` coluna; `VAGAUNIDADE`; `VeiculoAuditoria` genérica; `VagaUnidade`; placa em movimentação.

---

## Parte IV — Arquitetura

### IV.1 Princípios

- Regras de negócio na **Application** (web e mobile mesmas APIs).
- Tenant em todas as entidades operacionais; catálogos globais sem `IdCondominio`.
- Ocupação = movimentações abertas; **sem** tabela de ocupação física.
- **Canal** (`OrigemEntrada`/`OrigemSaida`: Web/Mobile/Integração/API) independente da **forma de identificação** (`FormaIdentificacao*`: manual/automática) — sem tabelas de equipamento na V1.
- Integrações futuras: `IdempotencyKey`; forma automática reservada para leitores futuros.
- Fotos IRR: `ArquivoArmazenado` + S3 (`funcionalidades/veiculos/condominios/{id}/irregularidades/...`).
- Notificações: **fora de escopo** (sem filas/tabelas provisórias).

### IV.2 Diagrama lógico

```mermaid
flowchart TB
  subgraph plat [Catalogo plataforma]
    TIP[TipoVeiculo]
    FAB[FabricanteVeiculo]
    MOD[ModeloVeiculo]
    COR[VeiculoCor]
  end
  subgraph tenant [Por condominio]
    CFG[ConfiguracaoVeiculoGaragem]
    CFU[ConfiguracaoUnidadeVeiculo]
    VEI[Veiculo]
    VU[VeiculoUnidade]
    VHP[VeiculoHistoricoPlaca]
    GAR[GaragemEstacionamento]
    SET[GaragemSetor]
    VAG[Vaga]
    MOV[VeiculoMovimentacao]
    IRR[IrregularidadeVeiculo]
    EVT[VeiculoEvento]
  end
  subgraph exist [Existentes reutilizados]
    AUT[AutorizacaoAcessoTemporario]
    UND[Unidade]
    LOC[Local]
    ARQ[ArquivoArmazenado]
  end
  TIP --> MOD
  FAB --> MOD
  MOD --> VEI
  COR --> VEI
  VEI --> VU
  UND --> VU
  VEI --> MOV
  VEI --> VHP
  GAR --> SET --> VAG
  VAG --> UND
  AUT -.->|IdVeiculo opcional| VEI
  MOV --> EVT
  IRR --> ARQ
  MOV --> LOC
```

### IV.3 Contagens de schema

| Métrica | Qtd |
|---------|-----|
| **Novas** | **16** |
| **Alteradas** | **1** (`AutorizacaoAcessoTemporario`) |
| **Reutilizadas** | **12** |

**Novas:** `TipoVeiculo`, `FabricanteVeiculo`, `ModeloVeiculo`, `VeiculoCor`, `ConfiguracaoVeiculoGaragem`, `ConfiguracaoUnidadeVeiculo`, `Veiculo`, `VeiculoUnidade`, `VeiculoHistoricoPlaca`, `GaragemEstacionamento`, `GaragemSetor`, `Vaga`, `VeiculoMovimentacao`, `TipoIrregularidadeVeiculo`, `IrregularidadeVeiculo`, `VeiculoEvento`.

**Reutilizadas:** `Condominio`, `Unidade`, `Bloco`, `Pessoa`, `pessoafisica`, `PessoaJuridica`, `PessoaVinculo`, `PapelVinculo`, `Local`, `AutorizacaoAcessoTemporario`, `ArquivoArmazenado`, `PermissionKey` (+ `PerfilPermissao`, `PessoaPermissaoExcecao`).

### IV.4 `ConfiguracaoUnidadeVeiculo` × colunas em `Unidade`

| Critério | Colunas em `Unidade` | `ConfiguracaoUnidadeVeiculo` |
|----------|----------------------|-------------------------------|
| Domínio | Cadastro estrutural permanente | Regra opcional módulo veículos |
| Módulo desligado | Nullable em todas unidades | Sem linha = herda condomínio |
| Overrides | 1:1 forçado | Sparse (só exceções) |
| Impacto legado/gerador | Alto | Isolado |
| Alinhamento | — | Padrão `ConfiguracaoCondominio` vs módulo |

**Decisão D8:** manter `ConfiguracaoUnidadeVeiculo`.

---

## Parte V — Regras de negócio (consolidadas)

### V.1 Cadastro de veículos

- Placa obrigatória exceto não emplacado → chassi obrigatório, placa NULL.
- Tipo, marca, modelo (via `IdModeloVeiculo`), cor obrigatórios; ano opcional; observações opcionais; ativo/inativo.
- Sem foto cadastral; sem vínculo pessoa responsável (usa responsável da unidade).
- Checkbox UI “não emplacado” = derivado (`PlacaNormalizada IS NULL AND Chassi IS NOT NULL`).
- Prazo regularização configurável por condomínio (`PrazoRegularizacaoPlacaDias`); sinalização pendência **sem** bloqueio automático só por isso.
- Normalização placa (Mercosul/legado); UNIQUE `(IdCondominio, PlacaNormalizada)`; histórico em `VeiculoHistoricoPlaca`.
- Mesmo veículo em várias unidades via `VeiculoUnidade` sem duplicar cadastro.
- Exclusão física só sem histórico/dependências; senão inativação.
- Quantidade cadastrada independente de vagas/limites.

### V.2 Garagens e vagas

- Hierarquia: Condomínio → Garagem → Setor opcional → Vaga.
- Modalidade: Fixa / Livre / Rotativa; destinação administrativa (moradores, visitantes, prestadores, compartilhada).
- Capacidade por nó: **vagas ativas** (exclui inativas/interditadas) **OU** `CapacidadeManual` do setor/garagem quando **aquele** nó não possui vagas cadastradas; setor com vagas **não** usa manual do setor em paralelo à contagem; garagem **não** soma manual do pai sobre ramo já coberto por setor/vagas (ver Parte VIII). Herança modalidade/destinação; lote numerado; interdição com motivo; vaga dependente com `IdVagaBloqueadora` (grafo acíclico, validação na Application).
- `Vaga.IdUnidade` opcional (0..1). Sem controle ocupação física individual.

### V.3 Limites por unidade

- Modo: sem limite / manual / por vagas vinculadas; padrão condomínio + override unidade.
- Conta veículos **presentes** simultâneos (`SituacaoRegistro`=Vigente e `DataHoraSaida` NULL); tipos em `TiposContabilizadosLimite` (JSON `IdTipoVeiculo`).
- Ao exceder: alertar / exigir autorização / impedir (config).

### V.4 Entrada e saída

- **Pré-requisito:** `IdVeiculo` resolvido (busca ou cadastro express).
- Uma permanência aberta por `(IdCondominio, IdVeiculo)`.
- Valida situação veículo, autorização (`IdVeiculo` + janela vigente), limites, capacidade 1A.
- `IdLocalEntrada` / `IdLocalSaida` opcionais (`Local`).
- Condutor conforme `IdentificacaoCondutor`.
- Saída: fecha movimentação; sem repetir cadastro.
- Desconhecido: fluxo cadastro/autorização visitante-prestador — **não** movimento sem veículo.
- Regularização: permissão `VEICULOREGULARIZACAO`, motivo, novo registro ligado por `IdMovimentacaoSubstituida`; registro anterior `SituacaoRegistro`=Substituída (ou Cancelada); **sem** DELETE; substituídas/canceladas **excluídas** de presentes, limites, capacidade e índice de unicidade.
- Entrada por **exceção** (capacidade/limite/autorização conforme config): permissão dedicada (`VEICULOENTRADAEXCECAO` ou ação configurada), `IdPessoaAutorizadorExcecao`, `JustificativaExcecao` obrigatórios; evento em `VeiculoEvento`.
- **Rotativa:** `TempoMaxRotativaMin` em config; permanência acima do limite gera IRR automática (tipo configurável) por ciclo de fato.

### V.5 Autorização

- A pé: `IdVeiculo` NULL. Veicular: `IdVeiculo` NOT NULL (um veículo por autorização — mantido).
- **Antecipada:** cadastro com janela futura; portaria valida na entrada com mesmas regras de vigência/revogação.
- Situação derivada (revogação persistida; expirada por tempo) — sem coluna `Situacao` persistida redundante.
- Placa atual do veículo na validação; **histórico não autoriza**.
- **Datas (compatibilidade fluxo legado):** ver VII.14 — pontual usa `DataHoraInicio`/`DataHoraFim`; recorrente usa `DataInicioVigencia`/`DataFimVigencia` + `HoraInicioDia`/`HoraFimDia`/`DiasSemana`; serviço preenche envelope `DataHoraInicio`/`DataHoraFim` derivado para índices/listagens existentes **sem** duplicar semântica de negócio.

### V.6 Irregularidades

- Automáticas e manuais; tipos configuráveis; foto única; pendente/resolvida/cancelada com justificativa.
- Auto: **uma pendente** por `ChaveFatoGerador` (UPSERT atualiza `DataHoraUltimaDeteccao`); `IdPessoaRegistro` NULL permitido; ao resolver/cancelar, mesma chave base pode reabrir **novo** registro apenas se o fato se manifestar de novo (novo ciclo), sem recriar pendente em loop na mesma violação contínua.

### V.7 Capacidade 1A e ocupação

- Ver Parte VIII. Destinação de vaga **não** filtra ocupação agregada.

### V.8 Morador e portaria

- Morador: consulta veículos, vagas, movimentações (se habilitado), irregularidades; autorizações no fluxo existente.
- Portaria/mobile: entrada/saída, lista presentes (filtros placa/unidade/finalidade), consulta autorizações antecipadas vigentes, IRR com foto, identificação manual de placa/veículo (`FormaIdentificacao*=Manual`); **sem** admin garagens/config no app portaria.
- Regras compartilhadas web/mobile; mesmas APIs e RBAC.

---

## Parte VI — Reaproveitamento SCO (estruturas e telas)

| Camada | Origem | Ação AppCondominium |
|--------|--------|---------------------|
| Domínio | `FabricanteVeiculo`, `ModeloVeiculo` | Port shape; `ModeloVeiculo` usa `IdTipoVeiculo` FK (não byte isolado) |
| Validação | `VeiculoCatalogoValidacao`, `ViaturaValidacao` (placa) | `AppCondominium.Application.Validation` |
| Services | `FabricanteVeiculoService`, `ModeloVeiculoService` | Exclusão lógica, restauração, `GetSituacao`, unicidade |
| API | Controllers CRUD + paginação | RBAC plataforma |
| Seed | `NovaTabelaVeiculosMd001.sql` | 68+309 registros |
| Angular | `fabricante-veiculo-*`, `modelo-veiculo-*` | Reescrever `cad-*`/`lst-sge`; sem combustível |
| Não portar | `Viatura*`, frota operacional SCO | — |

---

## Parte VII — Dicionário de dados completo

**Convenções gerais:** `ENGINE=InnoDB`, `DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`; `INT UNSIGNED` AI salvo indicação; `DATETIME(3)` onde indicado; catálogos **sem** `IdCondominio`.

**Padrão FK multi-tenant (entidades por condomínio):** toda referência a `Veiculo`, `Unidade`, `Vaga`, `GaragemEstacionamento`, `GaragemSetor`, `VeiculoMovimentacao`, `Local` (quando scoped) usa constraint composta incluindo `IdCondominio` alinhada ao padrão `ChamadoHistorico`/`ArquivoArmazenado`.

---

### VII.1 `TipoVeiculo`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdTipoVeiculo` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `CodigoLegado` | TINYINT UNSIGNED | SIM | NULL | UNIQUE (`CodigoLegado`) | Import SCO tipos 1–6 |
| `Nome` | VARCHAR(50) | NÃO | — | UNIQUE | CRUD plataforma D1/D7 |
| `Ativo` | TINYINT(1) | NÃO | 1 | INDEX `idx_TipoVeiculo_Ativo` | |
| `OrdemExibicao` | SMALLINT UNSIGNED | NÃO | 0 | — | Combos |

---

### VII.2 `FabricanteVeiculo`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdFabricanteVeiculo` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `Nome` | VARCHAR(100) | NÃO | — | UNIQUE `uq_FabricanteVeiculo_NomeAtivo` (`Nome`) WHERE `Excluido`=0 **ou** índice funcional equivalente MySQL 8.0.13+; concorrência: TX + retry em duplicata | RN SCO |
| `Excluido` | TINYINT(1) | NÃO | 0 | INDEX `idx_FabricanteVeiculo_Excluido` | Exclusão lógica |

---

### VII.3 `ModeloVeiculo`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdModeloVeiculo` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdFabricanteVeiculo` | INT UNSIGNED | NÃO | — | FK → `FabricanteVeiculo` | |
| `IdTipoVeiculo` | INT UNSIGNED | NÃO | — | FK → `TipoVeiculo` | Substitui byte SCO |
| `Nome` | VARCHAR(100) | NÃO | — | UNIQUE `uq_ModeloVeiculo_Fab_NomeAtivo` (`IdFabricanteVeiculo`,`Nome`) WHERE `Excluido`=0 | Unicidade ativa + TX |
| `Excluido` | TINYINT(1) | NÃO | 0 | INDEX | |

---

### VII.4 `VeiculoCor`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdVeiculoCor` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `Nome` | VARCHAR(40) | NÃO | — | UNIQUE | D5 |
| `Ativo` | TINYINT(1) | NÃO | 1 | — | |

---

### VII.5 `ConfiguracaoVeiculoGaragem`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdConfiguracaoVeiculoGaragem` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | UNIQUE, FK → `Condominio` | 1:1 |
| `HabilitarCadastroVeiculos` | TINYINT(1) | NÃO | 0 | — | Eixo §2 |
| `HabilitarEntradaSaida` | TINYINT(1) | NÃO | 0 | — | |
| `HabilitarGaragens` | TINYINT(1) | NÃO | 0 | — | |
| `HabilitarControleCapacidade` | TINYINT(1) | NÃO | 0 | — | 1A |
| `IdentificacaoCondutor` | TINYINT UNSIGNED | NÃO | 0 | — | 0/1/2 |
| `ModoLimiteUnidade` | TINYINT UNSIGNED | NÃO | 0 | — | 0/1/2 |
| `LimitePadraoUnidade` | INT UNSIGNED | SIM | NULL | — | |
| `AcaoExcederLimiteUnidade` | TINYINT UNSIGNED | NÃO | 0 | — | |
| `AcaoExcederCapacidade` | TINYINT UNSIGNED | NÃO | 0 | — | |
| `TiposContabilizadosLimite` | JSON | NÃO | `[]` | — | Array `IdTipoVeiculo` |
| `PrazoRegularizacaoPlacaDias` | INT UNSIGNED | SIM | NULL | — | |
| `LimiteVisitantesSimultaneosUnidade` | INT UNSIGNED | SIM | NULL | — | |
| `TempoMaxPermanenciaVisitanteMin` | INT UNSIGNED | SIM | NULL | — | |
| `ContabilizarVisitanteNoLimiteUnidade` | TINYINT(1) | NÃO | 0 | — | |
| `ContabilizarPrestadorNoLimiteUnidade` | TINYINT(1) | NÃO | 0 | — | |
| `TempoMaxRotativaMin` | INT UNSIGNED | SIM | NULL | — | |
| `CapacidadeManualCondominio` | INT UNSIGNED | SIM | NULL | — | Fallback global |
| `MoradorVeHistoricoMovimentacoes` | TINYINT(1) | NÃO | 0 | — | §14 |
| `MoradorVeIrregularidades` | TINYINT(1) | NÃO | 1 | — | §14 |

---

### VII.6 `ConfiguracaoUnidadeVeiculo`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdCondominio` | INT UNSIGNED | NÃO | — | PK, FK → `Condominio` | |
| `IdUnidade` | INT UNSIGNED | NÃO | — | PK, FK (`IdUnidade`,`IdCondominio`) → `Unidade` | |
| `ModoLimite` | TINYINT UNSIGNED | SIM | NULL | — | NULL herda |
| `LimiteManual` | INT UNSIGNED | SIM | NULL | — | |

---

### VII.7 `Veiculo`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdVeiculo` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | FK, INDEX `idx_Veiculo_Condominio_Situacao` | Tenant |
| `PlacaNormalizada` | CHAR(7) | SIM | NULL | UNIQUE (`IdCondominio`,`PlacaNormalizada`) | Só forma persistida |
| `Chassi` | VARCHAR(17) | SIM | NULL | UNIQUE (`IdCondominio`,`Chassi`) | Não emplacado |
| `IdModeloVeiculo` | INT UNSIGNED | NÃO | — | FK → `ModeloVeiculo` | |
| `IdVeiculoCor` | INT UNSIGNED | NÃO | — | FK → `VeiculoCor` | |
| `AnoFabricacao` | SMALLINT UNSIGNED | SIM | NULL | — | |
| `Observacoes` | VARCHAR(1000) | SIM | NULL | — | |
| `Situacao` | TINYINT UNSIGNED | NÃO | 1 | — | 1 Ativo / 0 Inativo |
| `DataLimiteRegularizacaoPlaca` | DATE | SIM | NULL | — | |
| `IdPessoaInclusao` | INT UNSIGNED | NÃO | — | FK → `Pessoa` | |
| `DataHoraInclusao` | DATETIME(3) | NÃO | CURRENT_TIMESTAMP(3) | — | |
| `IdPessoaAlteracao` | INT UNSIGNED | SIM | NULL | FK | |
| `DataHoraAlteracao` | DATETIME(3) | SIM | NULL | — | |

**CHECK aplicacional:** veículo ativo emplacado exige `PlacaNormalizada`; não emplacado exige `Chassi` e `PlacaNormalizada` NULL.

---

### VII.8 `VeiculoUnidade`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdCondominio` | INT UNSIGNED | NÃO | — | PK, FK | |
| `IdVeiculo` | INT UNSIGNED | NÃO | — | PK, FK (`IdVeiculo`,`IdCondominio`) | |
| `IdUnidade` | INT UNSIGNED | NÃO | — | PK, FK (`IdUnidade`,`IdCondominio`) | |
| `IdPessoaInclusao` | INT UNSIGNED | NÃO | — | FK | |
| `DataHoraInclusao` | DATETIME(3) | NÃO | — | — | |

**PK:** (`IdCondominio`,`IdVeiculo`,`IdUnidade`). Desvincular = `DELETE` + evento.

---

### VII.9 `VeiculoHistoricoPlaca`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdHistoricoPlaca` | BIGINT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | FK composta | |
| `IdVeiculo` | INT UNSIGNED | NÃO | — | FK composta, INDEX | |
| `PlacaNormalizadaAnterior` | CHAR(7) | SIM | NULL | INDEX | |
| `PlacaNormalizadaNova` | CHAR(7) | NÃO | — | INDEX | |
| `DataHora` | DATETIME(3) | NÃO | — | — | |
| `IdPessoa` | INT UNSIGNED | NÃO | — | FK | |
| `Origem` | TINYINT UNSIGNED | NÃO | — | — | 1 Web / 2 Mobile / 3 Integração |

---

### VII.10 `GaragemEstacionamento`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdGaragem` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | FK, UNIQUE(`IdCondominio`,`Nome`) | |
| `Nome` | VARCHAR(100) | NÃO | — | — | |
| `Modalidade` | TINYINT UNSIGNED | NÃO | — | — | 1/2/3 |
| `Destinacao` | TINYINT UNSIGNED | NÃO | — | — | 1–4 admin |
| `CapacidadeManual` | INT UNSIGNED | SIM | NULL | — | Sem vagas filhas |
| `Observacoes` | VARCHAR(1000) | SIM | NULL | — | |
| `Situacao` | TINYINT UNSIGNED | NÃO | 1 | — | 1 Ativa / 0 Inativa |

---

### VII.11 `GaragemSetor`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdSetor` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | FK composta | |
| `IdGaragem` | INT UNSIGNED | NÃO | — | FK (`IdGaragem`,`IdCondominio`) | |
| `Nome` | VARCHAR(80) | NÃO | — | UNIQUE(`IdGaragem`,`Nome`) | |
| `Modalidade` | TINYINT UNSIGNED | SIM | NULL | — | Herança |
| `Destinacao` | TINYINT UNSIGNED | SIM | NULL | — | |
| `CapacidadeManual` | INT UNSIGNED | SIM | NULL | — | |
| `Situacao` | TINYINT UNSIGNED | NÃO | 1 | — | |

---

### VII.12 `Vaga`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdVaga` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | FK | |
| `IdGaragem` | INT UNSIGNED | NÃO | — | FK composta | |
| `IdSetor` | INT UNSIGNED | SIM | NULL | FK composta | |
| `IdUnidade` | INT UNSIGNED | SIM | NULL | FK (`IdUnidade`,`IdCondominio`) | D3 0..1 |
| `IdSetorChaveUnicidade` | INT UNSIGNED | NÃO | — | **GENERATED ALWAYS AS** (`IFNULL`(`IdSetor`,0)) **STORED** | Unicidade MySQL sem ambiguidade NULL |
| `Identificacao` | VARCHAR(30) | NÃO | — | UNIQUE(`IdCondominio`,`IdGaragem`,`IdSetorChaveUnicidade`,`Identificacao`) | |
| `Modalidade` | TINYINT UNSIGNED | SIM | NULL | — | |
| `Destinacao` | TINYINT UNSIGNED | SIM | NULL | — | |
| `Dimensao` | TINYINT UNSIGNED | SIM | NULL | — | |
| `Cobertura` | TINYINT UNSIGNED | SIM | NULL | — | |
| `ReservaEspecial` | TINYINT UNSIGNED | SIM | NULL | — | |
| `TemCarregadorEletrico` | TINYINT(1) | NÃO | 0 | — | |
| `Disposicao` | TINYINT UNSIGNED | SIM | NULL | — | |
| `IdVagaBloqueadora` | INT UNSIGNED | SIM | NULL | FK (`IdVaga`,`IdCondominio`) self; **proibido** `IdVagaBloqueadora`=`IdVaga`; validação acíclica na Application | |
| `Observacoes` | VARCHAR(1000) | SIM | NULL | — | |
| `SituacaoAdmin` | TINYINT UNSIGNED | NÃO | 1 | INDEX | 1 Ativa / 0 Inativa / 2 Interditada |
| `MotivoInterdicao` | VARCHAR(500) | SIM | NULL | — | |
| `PrevisaoLiberacao` | DATE | SIM | NULL | — | |

---

### VII.13 `VeiculoMovimentacao`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdMovimentacao` | BIGINT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | FK | |
| `IdVeiculo` | INT UNSIGNED | NÃO | — | FK (`IdVeiculo`,`IdCondominio`) | **Obrigatório V3** |
| `IdUnidade` | INT UNSIGNED | SIM | NULL | FK composta | |
| `Finalidade` | TINYINT UNSIGNED | NÃO | — | INDEX | |
| `IdAutorizacao` | INT UNSIGNED | SIM | NULL | FK (`IdAutorizacao`,`IdCondominio`) | |
| `IdPessoaCondutor` | INT UNSIGNED | SIM | NULL | FK | |
| `IdLocalEntrada` | INT UNSIGNED | SIM | NULL | FK `Local` | |
| `IdLocalSaida` | INT UNSIGNED | SIM | NULL | FK `Local` | |
| `DataHoraEntrada` | DATETIME(3) | NÃO | — | INDEX `idx_Mov_Condo_Entrada` | |
| `IdPessoaEntrada` | INT UNSIGNED | NÃO | — | FK | |
| `DataHoraSaida` | DATETIME(3) | SIM | NULL | INDEX `idx_Mov_Presentes` (`IdCondominio`,`DataHoraSaida`) | |
| `IdPessoaSaida` | INT UNSIGNED | SIM | NULL | FK | |
| `ObservacoesEntrada` | VARCHAR(500) | SIM | NULL | — | |
| `ObservacoesSaida` | VARCHAR(500) | SIM | NULL | — | |
| `OrigemEntrada` | TINYINT UNSIGNED | NÃO | 1 | — | |
| `OrigemSaida` | TINYINT UNSIGNED | SIM | NULL | — | |
| `IdempotencyKey` | VARCHAR(64) | SIM | NULL | UNIQUE(`IdCondominio`,`IdempotencyKey`) | |
| `SituacaoRegistro` | TINYINT UNSIGNED | NÃO | 1 | INDEX `idx_Mov_Situacao`; 1 Vigente / 2 Substituída / 3 Cancelada | Regularização sem DELETE |
| `IdMovimentacaoSubstituida` | BIGINT UNSIGNED | SIM | NULL | FK | Nova movimentação aponta para a substituída |
| `MotivoRegularizacao` | VARCHAR(1000) | SIM | NULL | — | |
| `DataHoraEncerramentoEficacia` | DATETIME(3) | SIM | NULL | INDEX | Preenchido ao substituir/cancelar; intervalo efetivo para ocupação histórica |
| `FormaIdentificacaoEntrada` | TINYINT UNSIGNED | NÃO | 1 | — | 1 Manual / 2 Automática (futura) |
| `FormaIdentificacaoSaida` | TINYINT UNSIGNED | SIM | NULL | — | |
| `EntradaPorExcecao` | TINYINT(1) | NÃO | 0 | INDEX | |
| `IdPessoaAutorizadorExcecao` | INT UNSIGNED | SIM | NULL | FK | Obrigatório se exceção |
| `JustificativaExcecao` | VARCHAR(1000) | SIM | NULL | — | Obrigatório se exceção |

**Índices de consulta (tenant + operações reais):**

- `idx_Mov_Presentes`: (`IdCondominio`, `SituacaoRegistro`, `DataHoraSaida`) — lista presentes.  
- `idx_Mov_Veiculo_Periodo`: (`IdCondominio`, `IdVeiculo`, `DataHoraEntrada`).  
- `idx_Mov_Unidade_Periodo`: (`IdCondominio`, `IdUnidade`, `DataHoraEntrada`).  
- `idx_Mov_Finalidade_Entrada`: (`IdCondominio`, `Finalidade`, `DataHoraEntrada`).  
- **`uq_Mov_Veiculo_Presente`:** UNIQUE (`IdCondominio`,`IdVeiculo`) **WHERE** `SituacaoRegistro`=1 AND `DataHoraSaida` IS NULL (MySQL 8.0.13+ índice funcional) **+** TX com `FOR UPDATE` em `Veiculo` e config.

---

### VII.14 `AutorizacaoAcessoTemporario` (tabela **alterada** — estado completo pós-V3)

**Semântica de datas (compatibilidade — sem remover colunas legadas):**

| `ModoRecorrencia` | Campos **autoritativos** | `DataHoraInicio` / `DataHoraFim` |
|-------------------|---------------------------|----------------------------------|
| **0 Pontual** | `DataHoraInicio`, `DataHoraFim` | Mesmos valores (instantes reais da visita) |
| **1 Recorrente** | `DataInicioVigencia`, `DataFimVigencia`, `DiasSemana`, `HoraInicioDia`, `HoraFimDia` | **Derivados** na gravação: início = primeira ocorrência possível; fim = última — para `idx_AutorizacaoAcessoTemporario_DataHoraInicio` e telas legadas **sem** segunda fonte de verdade |

**Regras serviço:** recorrente exige `DataInicioVigencia`/`DataFimVigencia` e horários; pontual exige `DataHora*` e deixa vigência/calendário NULL.  
**`AtendeSomenteCondominio`:** quando `1`, prestador atende dependências comuns (portaria/áreas do condomínio) **sem** destino a unidade específica; **não** substitui `TipoAcesso` (visita vs prestador vs entrega). `IdUnidade` pode ser NULL com esta flag; validação de entrada ainda exige coerência com finalidade da movimentação.

**Colunas existentes (mantidas):**

| Campo | Tipo SQL | NULO | Notas |
|-------|----------|------|-------|
| `IdAutorizacao` | INT UNSIGNED | NÃO | PK |
| `IdCondominio` | INT UNSIGNED | NÃO | FK |
| `IdUnidade` | INT UNSIGNED | SIM | FK |
| `IdPessoaVisitante` | INT UNSIGNED | SIM | FK |
| `NomeVisitante` | VARCHAR(255) | SIM | |
| `DocumentoVisitante` | VARCHAR(14) | SIM | |
| `IdPessoaAutorizador` | INT UNSIGNED | NÃO | FK |
| `DataHoraInicio` | DATETIME | NÃO | Pontual ou envelope derivado (recorrente) |
| `DataHoraFim` | DATETIME | NÃO | Pontual ou envelope derivado |
| `TipoAcesso` | TINYINT UNSIGNED | NÃO | 0 Visita … |
| `Motivo` | VARCHAR(500) | SIM | |

**Colunas novas:**

| Campo | Tipo SQL | NULO | Default | FK / Índice | Justificativa |
|-------|----------|------|---------|-------------|---------------|
| `IdVeiculo` | INT UNSIGNED | SIM | NULL | FK (`IdVeiculo`,`IdCondominio`) | NULL a pé; NOT NULL veicular D4 |
| `ModoRecorrencia` | TINYINT UNSIGNED | NÃO | 0 | — | 0 pontual / 1 recorrente |
| `DiasSemana` | TINYINT UNSIGNED | SIM | NULL | — | Bitmask Dom–Sáb |
| `HoraInicioDia` | TIME | SIM | NULL | — | Recorrente |
| `HoraFimDia` | TIME | SIM | NULL | — | |
| `DataInicioVigencia` | DATE | SIM | NULL | — | Recorrente |
| `DataFimVigencia` | DATE | SIM | NULL | — | |
| `DataHoraRevogacao` | DATETIME(3) | SIM | NULL | INDEX | Fato irreversível |
| `IdPessoaRevogacao` | INT UNSIGNED | SIM | NULL | FK | |
| `MotivoRevogacao` | VARCHAR(500) | SIM | NULL | — | |
| `IdPessoaEmpresa` | INT UNSIGNED | SIM | NULL | FK | Prestador PJ |
| `FinalidadeAcesso` | VARCHAR(200) | SIM | NULL | — | Prestador |
| `AtendeSomenteCondominio` | TINYINT(1) | NÃO | 0 | — | |

**Eliminados:** qualquer coluna de placa/situação persistida derivável.

---

### VII.15 `TipoIrregularidadeVeiculo`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdTipoIrregularidade` | INT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | SIM | NULL | — | NULL = tipo global sistema |
| `IdCondominioChave` | INT UNSIGNED | NÃO | — | **GENERATED ALWAYS AS** (`IFNULL`(`IdCondominio`,0)) **STORED** | UNIQUE seguro com globais |
| `Codigo` | VARCHAR(40) | NÃO | — | UNIQUE(`IdCondominioChave`,`Codigo`) | |
| `Nome` | VARCHAR(100) | NÃO | — | — | |
| `Ativo` | TINYINT(1) | NÃO | 1 | — | |

---

### VII.16 `IrregularidadeVeiculo`

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdIrregularidade` | BIGINT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | FK | |
| `IdTipoIrregularidade` | INT UNSIGNED | NÃO | — | FK | |
| `IdVeiculo` | INT UNSIGNED | SIM | NULL | FK composta | |
| `IdUnidade` | INT UNSIGNED | SIM | NULL | FK composta | |
| `IdVaga` | INT UNSIGNED | SIM | NULL | FK composta | |
| `IdMovimentacaoOrigem` | BIGINT UNSIGNED | SIM | NULL | FK | Auto |
| `ChaveFatoGerador` | VARCHAR(128) | NÃO | — | UNIQUE `uq_IRR_Chave_Pendente` (`IdCondominio`,`ChaveFatoGerador`) WHERE `Situacao`=1 (Pendente) | Uma pendente por fato; resolvida/cancelada libera nova pendente no ciclo seguinte |
| `Descricao` | VARCHAR(2000) | NÃO | — | — | |
| `DataHoraFato` | DATETIME(3) | NÃO | — | — | |
| `DataHoraUltimaDeteccao` | DATETIME(3) | NÃO | — | — | |
| `DataHoraRegistro` | DATETIME(3) | NÃO | — | — | |
| `IdPessoaRegistro` | INT UNSIGNED | SIM | NULL | FK | NULL em IRR automática |
| `IdArquivoArmazenado` | BIGINT UNSIGNED | SIM | NULL | FK (`IdArquivoArmazenado`,`IdCondominio`) | 1 foto |
| `Situacao` | TINYINT UNSIGNED | NÃO | 1 | INDEX | |
| `JustificativaTratamento` | VARCHAR(1000) | SIM | NULL | — | |
| `DataHoraTratamento` | DATETIME(3) | SIM | NULL | — | |
| `IdPessoaTratamento` | INT UNSIGNED | SIM | NULL | FK | |
| `Origem` | TINYINT UNSIGNED | NÃO | — | — | 1 Auto / 2 Manual |

Índices funcionais: MySQL 8.0.13+; fallback pré-8.0.13: garantia transacional equivalente documentada em P1 (fechada para presente).

---

### VII.17 `VeiculoEvento`

Auditoria **pesquisável** do módulo (substitui tabelas `*Auditoria` por entidade). Pelo menos uma FK de contexto preenchida por evento.

| Campo | Tipo SQL | NULO | Default | Constraint / Índice | Justificativa |
|-------|----------|------|---------|----------------------|---------------|
| `IdVeiculoEvento` | BIGINT UNSIGNED | NÃO | AUTO_INCREMENT | PRIMARY KEY | |
| `IdCondominio` | INT UNSIGNED | NÃO | — | INDEX `idx_VeiculoEvento_Condo_Data` (`IdCondominio`,`DataHoraEvento`) | |
| `IdVeiculo` | INT UNSIGNED | SIM | NULL | FK composta, INDEX | |
| `IdMovimentacao` | BIGINT UNSIGNED | SIM | NULL | FK | |
| `IdHistoricoPlaca` | BIGINT UNSIGNED | SIM | NULL | FK | |
| `IdIrregularidade` | BIGINT UNSIGNED | SIM | NULL | FK | |
| `IdGaragem` | INT UNSIGNED | SIM | NULL | FK composta | |
| `IdSetor` | INT UNSIGNED | SIM | NULL | FK composta | |
| `IdVaga` | INT UNSIGNED | SIM | NULL | FK composta, INDEX `idx_VeiculoEvento_Condo_Vaga` | |
| `IdUnidade` | INT UNSIGNED | SIM | NULL | FK composta, INDEX | |
| `IdAutorizacao` | INT UNSIGNED | SIM | NULL | FK composta | |
| `IdUnidadeConfigRef` | INT UNSIGNED | SIM | NULL | FK (`IdUnidade`,`IdCondominio`) | Override config unidade (sem surrogate em `ConfiguracaoUnidadeVeiculo`) |
| `TipoEvento` | VARCHAR(40) | NÃO | — | INDEX `idx_VeiculoEvento_Tipo_Data` | Catálogo fechado §VII.17.1 |
| `DataHoraEvento` | DATETIME(3) | NÃO | — | — | |
| `IdPessoaAtor` | INT UNSIGNED | SIM | NULL | FK | Sistema quando automático |
| `IdVinculoAtor` | INT UNSIGNED | SIM | NULL | FK | |
| `Detalhe` | VARCHAR(2000) | SIM | NULL | — | JSON enxuto (antes/depois) |

#### VII.17.1 Catálogo `TipoEvento` (extensível só por migração versionada)

`VEICULO_CRIADO`, `VEICULO_ALTERADO`, `VEICULO_INATIVADO`, `PLACA_ALTERADA`, `VINCULO_UNIDADE_INCLUIDO`, `VINCULO_UNIDADE_REMOVIDO`, `GARAGEM_*`, `SETOR_*`, `VAGA_*`, `CONFIG_CONDOMINIO_ALTERADA`, `CONFIG_UNIDADE_ALTERADA`, `MOV_ENTRADA`, `MOV_SAIDA`, `MOV_REGULARIZADA`, `MOV_CANCELADA`, `MOV_ENTRADA_EXCECAO`, `AUTORIZACAO_*`, `IRR_*`, `CAPACIDADE_LIMITE_ALTERADO`.

---

### VII.18 Integridade referencial compostas (checklist)

| Origem | Referência | Regra |
|--------|------------|-------|
| `Vaga` | `GaragemEstacionamento` | (`IdGaragem`,`IdCondominio`) |
| `Vaga` | `GaragemSetor` | (`IdSetor`,`IdGaragem`,`IdCondominio`) quando `IdSetor` NOT NULL |
| `GaragemSetor` | `GaragemEstacionamento` | (`IdGaragem`,`IdCondominio`) |
| `VeiculoMovimentacao` | `AutorizacaoAcessoTemporario` | (`IdAutorizacao`,`IdCondominio`) |
| `VeiculoMovimentacao` | `Veiculo` / `Unidade` | alinhado a PKs tenant existentes em `Unidade`/`Veiculo` |

### VII.19 Índices `UNIQUE` de suporte a FKs compostas (migration)

MySQL exige índice na tabela **referenciada** cobrindo as colunas da FK. Além das PKs, garantir (criar na migration se ausente):

| Tabela referenciada | Índice |
|---------------------|--------|
| `Veiculo` | UNIQUE (`IdVeiculo`,`IdCondominio`) |
| `Unidade` | UNIQUE (`IdUnidade`,`IdCondominio`) |
| `GaragemEstacionamento` | UNIQUE (`IdGaragem`,`IdCondominio`) |
| `GaragemSetor` | UNIQUE (`IdSetor`,`IdGaragem`,`IdCondominio`) |
| `Vaga` | UNIQUE (`IdVaga`,`IdCondominio`) |
| `AutorizacaoAcessoTemporario` | UNIQUE (`IdAutorizacao`,`IdCondominio`) |
| `Local` | UNIQUE (`IdLocal`,`IdCondominio`) se `Local` for tenant-scoped (validar contra schema gerado existente) |
| `ArquivoArmazenado` | alinhar ao padrão já usado em encomendas/chamados |

**Ambiente alvo:** RDS MySQL **8.0+** (índices funcionais §VII/VIII); P1 cobre fallback TX-only se versão inferior.

### VII.20 Anexo — contrato `ChaveFatoGerador` (IRR automática)

| Prefixo | Condição | Chave exemplo |
|---------|----------|----------------|
| `PERMANENCIA_ROTATIVA` | Permanência &gt; `TempoMaxRotativaMin` | `PERMANENCIA_ROTATIVA:MOV:{IdMovimentacao}` |
| `LIMITE_UNIDADE` | Presentes unidade &gt; limite configurado | `LIMITE_UNIDADE:UND:{IdUnidade}:VEI:{IdVeiculo}` |
| `CAPACIDADE_CONDOMINIO` | Entrada exceção ou alerta capacidade | `CAPACIDADE_CONDOMINIO:MOV:{IdMovimentacao}` |
| `PLACA_VENCIDA` | `DataLimiteRegularizacaoPlaca` ultrapassada | `PLACA_VENCIDA:VEI:{IdVeiculo}` |
| `AUTORIZACAO` | Uso fora de janela (se política habilitada) | `AUTORIZACAO:AUT:{IdAutorizacao}:MOV:{IdMovimentacao}` |

Enquanto **Pendente:** UPSERT na mesma chave. **Resolver/Cancelar:** libera nova pendente com **mesma chave** apenas após cessação do fato e nova detecção (índice parcial §VII.16).

---

## Parte VIII — Capacidade agregada (1A)

### VIII.1 Definições

- **Vaga elegível:** `SituacaoAdmin` = Ativa (exclui inativa e **interditada**).
- **Setor/garagem elegível:** `Situacao` = Ativa.
- **Contribuição de um setor `s`:** `CapacidadeSetor(s)` = COUNT vagas elegíveis em `s`; se 0 vagas e `s.CapacidadeManual` NOT NULL → manual do setor; senão 0.
- **Vagas diretas na garagem:** vagas com `IdGaragem=g` e `IdSetor` IS NULL.
- **Estrutura de capacidade aplicável:** existe **≥1** `GaragemEstacionamento` ativa no condomínio (independentemente do total calculado).

### VIII.2 Algoritmo `CapacidadeElegivel(IdCondominio)`

```text
se NOT Config.HabilitarControleCapacidade → retornar null (sem bloqueio por capacidade)

garagensAtivas := GaragemEstacionamento onde IdCondominio=c e Situacao=Ativa
se garagensAtivas vazio:
  se Config.CapacidadeManualCondominio NOT NULL → retornar CapacidadeManualCondominio
  senão → retornar 0

total := 0
para cada garagem g em garagensAtivas:
  total += CapacidadeGaragem(g)

retornar total   // mesmo que 0 — NÃO aplicar fallback global se houve garagem ativa

CapacidadeGaragem(g):
  cap := 0
  // 1) Setores ativos (cada um com vagas OU manual)
  para cada setor s de g com Situacao=Ativa:
    cap += CapacidadeSetor(s)
  // 2) Vagas diretas na garagem (sem setor)
  cap += COUNT vagas elegíveis onde IdGaragem=g e IdSetor IS NULL
  // 3) Manual da garagem só se NÃO há vagas em lugar nenhum do ramo (setores + diretas)
  se cap = 0
     e NOT EXISTS qualquer vaga (elegível ou não) ligada a g ou seus setores
     e g.CapacidadeManual NOT NULL:
       cap := g.CapacidadeManual
  retornar cap
```

**Fallback global (`CapacidadeManualCondominio`):** **apenas** quando **não existe** garagem ativa (nenhuma estrutura aplicável). **Proibido** usar fallback porque `total=0` com garagens ativas (ex.: todas vagas interditadas, ou estrutura vazia sem manual).

### VIII.3 Exemplos homologados (Tier A)

| ID | Cenário | Capacidade | Erro proibido |
|----|---------|------------|---------------|
| E1 | Garagem A: 10 vagas ativas, manual=50 | **10** | 60 / ignorar setor |
| E2 | Garagem B: 0 vagas, manual=30 | **30** | 0 |
| E3 | Garagem C: 5 vagas, 2 interditadas | **3** | contar interditadas |
| E4 | Garagem inativa com 20 vagas ativas | **0** | contar inativa |
| E5 | Setor S: 4 vagas; mesma garagem manual=100 | **4** | double-count 104 |
| E6 | Zero garagens ativas; manual condomínio=100 | **100** | 0 |
| E7 | Setor ativo sem vagas, manual=15; garagem manual=100 | **15** | 115 |
| E8 | Dois setores: 5 vagas + outro manual 10; sem vagas diretas | **15** | somar manual garagem |
| E9 | Garagem ativa: só vagas interditadas; sem manuals | **0** | fallback condomínio |
| E10 | Garagem ativa: setor inativo com 8 vagas | **0** no setor | contar setor inativo |

### VIII.4 Ocupação (somente movimentações **efetivas**)

**Presente:**  
`COUNT(*)` onde `IdCondominio=@c` AND `SituacaoRegistro`=1 (Vigente) AND `DataHoraSaida` IS NULL.

**Histórica em T (timeline efetiva):**  
Incluir movimento se `DataHoraEntrada <= T` AND (`DataHoraSaida` IS NULL OR `DataHoraSaida` > T) AND (`DataHoraEncerramentoEficacia` IS NULL OR `DataHoraEncerramentoEficacia` > T).  
Ao **substituir/cancelar**, gravar `DataHoraEncerramentoEficacia` (instante da regularização) no registro antigo **sem** DELETE; o substituto passa a contar a partir do `DataHoraEntrada` corrigido. **Cancelada** sempre encerra eficácia no cancelamento. Assim, relatórios retroativos (H14/H19) e limites **atuais** permanecem distintos.

**Alteração de capacidade concorrente:** ver Parte IX — `FOR UPDATE` em `ConfiguracaoVeiculoGaragem` e revalidação de `CapacidadeElegivel` dentro da mesma TX da entrada.

---

## Parte IX — Concorrência e atomicidade

### IX.1 Entrada / saída

```text
BEGIN;
  SELECT * FROM ConfiguracaoVeiculoGaragem WHERE IdCondominio = @c FOR UPDATE;
  SELECT * FROM Veiculo WHERE IdVeiculo = @v AND IdCondominio = @c FOR UPDATE;
  -- duplicata: violação uq_Mov_Veiculo_Presente OU EXISTS vigente aberto
  IF EXISTS (SELECT 1 FROM VeiculoMovimentacao
             WHERE IdCondominio=@c AND IdVeiculo=@v AND SituacaoRegistro=1 AND DataHoraSaida IS NULL)
    ROLLBACK;
  cap := CapacidadeElegivel(@c);  -- recalculado sob lock de config/garagens se alteração concorrente
  IF cap IS NOT NULL AND COUNT presentes efetivos >= cap AND NOT entradaPorExcecaoAutorizada → ROLLBACK;
  -- limites unidade: lock lógico ConfiguracaoUnidadeVeiculo / contagem presentes por unidade
  INSERT VeiculoMovimentacao (SituacaoRegistro=1, FormaIdentificacaoEntrada, ...);
  INSERT VeiculoEvento (MOV_ENTRADA | MOV_ENTRADA_EXCECAO);
  -- IRR: UPSERT pendente por ChaveFatoGerador
COMMIT;
```

### IX.2 Regularização / cancelamento

```text
BEGIN;
  SELECT * FROM VeiculoMovimentacao WHERE IdMovimentacao=@m FOR UPDATE;
  UPDATE antigo SET SituacaoRegistro = 2|3;  -- sem DELETE
  INSERT novo (... IdMovimentacaoSubstituida=@m ...);
  INSERT VeiculoEvento (MOV_REGULARIZADA | MOV_CANCELADA);
COMMIT;
```

### IX.3 Alteração administrativa de capacidade/limites

```text
BEGIN;
  SELECT * FROM ConfiguracaoVeiculoGaragem WHERE IdCondominio = @c FOR UPDATE;
  -- opcional: lock em garagens alteradas FOR UPDATE
  UPDATE capacidade/limites;
  INSERT VeiculoEvento (CAPACIDADE_LIMITE_ALTERADO);
  -- não altera presentes já dentro; valida apenas novas entradas
COMMIT;
```

**P1 (fechada no plano V3.1):** preferir **`uq_Mov_Veiculo_Presente`** (índice funcional) **e** `FOR UPDATE` em `Veiculo` + config; em MySQL &lt; 8.0.13, lock obrigatório sem índice funcional.

---

## Parte X — Informações derivadas

| Derivado | Regra |
|----------|--------|
| UI não emplacado | `PlacaNormalizada IS NULL AND Chassi IS NOT NULL` |
| Tipo/marca | JOIN `ModeloVeiculo` → `TipoVeiculo`, `FabricanteVeiculo` |
| Autorização vigente | Sem `DataHoraRevogacao` e dentro janela pontual/recorrente |
| Formatação placa UI | Função display a partir de `PlacaNormalizada` |
| **Placa vigente em `t`** | `PlacaVigenteEm(IdVeiculo, t)`: placa em `Veiculo` se `t` ≥ último histórico; senão último `VeiculoHistoricoPlaca` com `DataHora` ≤ `t` → `PlacaNormalizadaNova`; usado em relatórios históricos **sem** duplicar coluna em `VeiculoMovimentacao` |
| Modalidade/destinação vaga efetiva | COALESCE vaga, setor, garagem |
| Movimento efetivo para contagem | `SituacaoRegistro`=Vigente |

---

## Parte XI — API (planejamento)

| Grupo | Rotas (exemplo) | RBAC |
|-------|-----------------|------|
| Catálogo plataforma | `api/tipoveiculo`, `fabricanteveiculo`, `modeloveiculo`, `veiculocor` | `TIPOVEICULO`, etc. |
| Config | `api/veiculos-garagem/configuracao` | `CONFIGVEICULOGARAGEM` |
| Veículos | CRUD `api/veiculo`, `POST {id}/placa`, vínculos unidade | `VEICULO` |
| Garagens | CRUD garagem/setor/vaga, lote | `GARAGEM`, `VAGA` |
| Portaria | `POST movimentacoes/entrada`, `saida`, `GET presentes` (filtros unidade/placa/finalidade), `GET autorizacoes/vigentes-antecipadas`, `POST regularizar`, `POST entrada-excecao` | `VEICULOMOVIMENTACAO`, `VEICULOREGULARIZACAO`, `VEICULOENTRADAEXCECAO` |
| Autorização | CRUD `api/autorizacaoacessotemporario` (estendido) | `AUTORIZACAOACESSOTEMPORARIO` |
| IRR | CRUD + tratar | `VEICULOIRREGULARIDADE` |
| Painel/relatórios | KPIs (presentes, capacidade, IRR abertas, rotativa), `GET relatorios/{tipo}` com filtros período/unidade/tipo/finalidade/situação + `export` Excel/PDF | `VEICULODASHBOARD`, `VEICULORELATORIO` + **Exportar** |
| Morador | `api/minha-unidade/veiculos`, `vagas`, `movimentacoes`, `irregularidades` | vínculo + flags config |

---

## Parte XII — UI (planejamento)

**Angular (admin):** config módulo; CRUD veículo/garagem; listas SGE; autorização form estendido; portaria entrada/saída/presentes; IRR; dashboard; relatórios export. **Referências:** `categoriachamado`, `guardaencomenda`. **Port SCO:** fabricante/modelo.

**Flutter:** morador “Veículos e vagas” (consulta condicional); portaria entrada/saída (resolver `IdVeiculo` obrigatório), lista presentes + filtros, consulta autorizações antecipadas, fluxo exceção (se RBAC), IRR câmera, forma identificação manual; **sem** admin garagem.

**Dashboard admin:** ocupação vs capacidade 1A, ranking permanência/rotativa, IRR pendentes, export com **Exportar**.

**Filtros relatórios (mínimo):** período entrada/saída, `IdUnidade`, `IdVeiculo`/placa normalizada, `Finalidade`, `SituacaoRegistro`, tipo veículo, garagem (somente contexto admin, não ocupação física).

---

## Parte XIII — RBAC

**Plataforma:** `TIPOVEICULO`, `FABRICANTEVEICULO`, `MODELOVEICULO`, `VEICULOCOR`.  
**Condomínio:** `VEICULO`, `GARAGEM`, `VAGA`, `CONFIGVEICULOGARAGEM`, `VEICULOMOVIMENTACAO`, `VEICULOREGULARIZACAO`, `VEICULOENTRADAEXCECAO`, `VEICULOIRREGULARIDADE`, `VEICULODASHBOARD`, `VEICULORELATORIO`.  
**Exportar:** `Sim` em relatórios (D6). Catálogo: `docs/rbac/funcionalidades-catalogo.json` + matriz.

---

## Parte XIV — Etapas de implementação (após aprovação)

1. Migration 16 tabelas + ALTER autorização; seed `TipoVeiculo` + import SCO fabricante/modelo; RBAC plataforma.  
2. Services/validações port SCO; API catálogo; Angular fabricante/modelo/tipo/cor.  
3. `ConfiguracaoVeiculoGaragem` + `Veiculo` + `VeiculoUnidade` + histórico placa.  
4. Garagens/setores/vagas + lote.  
5. Evolução autorização + UI.  
6. Movimentação + TX concorrência + Tier A testes E1–E10, presente único, regularização, placa histórica.  
7. IRR + eventos + S3 foto.  
8. Dashboard + export Excel/PDF.  
9. Flutter morador + portaria.  
10. Homologação V/R/F; `ng build --configuration=production`; `mdatec-verify` onde aplicável.

**Pré-implementação:** `APP-AUTORIZAR` em paths protegidos (menu, shared) quando necessário.

---

## Parte XV — Critérios de homologação

| ID | Critério |
|----|----------|
| H1 | Eixos independentes funcionam isolados (só cadastro / só E-S / só garagens) |
| H2 | Entrada **rejeita** sem `IdVeiculo`; **rejeita** segunda entrada aberta mesmo veículo |
| H3 | Não emplacado: entrada por `IdVeiculo` + chassi; placa só normalizada |
| H4 | Placa antiga em histórico **não** autoriza |
| H5 | Capacidade E1–E6 em testes automatizados |
| H6 | Concorrência última vaga: apenas uma entrada bem-sucedida |
| H7 | IRR contínua: uma pendente por `ChaveFatoGerador` |
| H8 | Morador: sem mutação cadastro; visibilidade conforme flags |
| H9 | RBAC API (não só UI); export respeita permissão |
| H10 | Autorização a pé (`IdVeiculo` NULL) vs veicular preservada |
| H11 | Regularização auditada; sem DELETE movimento |
| H12 | Build produção Angular ok; política Tier A backend |
| H13 | Capacidade E7–E10; setor manual; **sem** fallback global com garagem ativa e total 0 |
| H14 | Movimentação substituída/cancelada fora de presentes, limites e ocupação histórica efetiva |
| H15 | `uq_Mov_Veiculo_Presente` + concorrência: uma entrada bem-sucedida por veículo |
| H16 | IRR auto sem `IdPessoaRegistro`; uma pendente por `ChaveFatoGerador`; novo ciclo após resolver |
| H17 | `VeiculoEvento` pesquisável por garagem/vaga/unidade/autorização |
| H18 | Autorização recorrente vs pontual; envelope `DataHora*` derivado; fluxo legado listagem |
| H19 | `PlacaVigenteEm` em relatório histórico alinhado a `VeiculoHistoricoPlaca` |
| H20 | Catálogo: unicidade concorrente; `TipoIrregularidade` global com `IdCondominioChave` |
| H21 | Portaria mobile: presentes, antecipadas, exceção com justificativa e RBAC |
| H22 | Dashboard + relatórios + filtros + export |
| H23 | Rotativa: IRR por permanência acima de `TempoMaxRotativaMin` |
| H24 | Vaga: coluna gerada `IdSetorChaveUnicidade`; sem ciclo em `IdVagaBloqueadora` |

---

## Parte XVI — Estimativa de crescimento

| Tabela | Premissa | 5 anos (ordem) |
|--------|----------|----------------|
| `VeiculoMovimentacao` | 200 cond. × 300 un. × 4 ent./dia/un. × 365 × 5 | Ordem 10⁸–10⁹ em cenário extremo — **sem particionamento nem arquivamento na V1** (P3 futuro) |
| `VeiculoEvento` | ~1,2 / movimentação | Proporcional |
| `VeiculoHistoricoPlaca` | &lt;5% veículos/ano | Baixo |
| `IrregularidadeVeiculo` | 2% movimentações | Médio |
| Catálogos | Estável | &lt;10⁴ |

**Nota planejamento:** particionar `VeiculoMovimentacao` por data **não** está no escopo desta versão. Em MySQL, particionamento cruza mal com **FKs compostas** e **UNIQUE** funcionais (`uq_Mov_Veiculo_Presente`); qualquer arquivamento futuro exige desenho separado (P3) sem assumir DDL desta entrega.

---

## Parte XVII — Matriz de rastreabilidade (requisitos briefing §1–§18)

| Req | Atendimento V3 |
|-----|----------------|
| §1 Análise/reaproveitamento | Parte I; Parte VI |
| §2 Config independentes | `ConfiguracaoVeiculoGaragem` flags |
| §3 Cadastro veículo | VII.7, VII.9, validação SCO |
| §4 Só condomínio cadastra | RBAC `VEICULO` |
| §5 Garagens/vagas | VII.10–12 |
| §6 Vaga-unidade sem veículo-vaga | `Vaga.IdUnidade`; sem FK veículo-vaga |
| §7 Limite unidade | Config + presentes |
| §8 Entrada/saída | VII.13 |
| §9 Visitantes | Autorização + finalidade |
| §10 Prestadores | Campos autorização |
| §11 Capacidade 1A | Parte VIII |
| §12 IRR | VII.16 |
| §13 Notificações adiadas | Ausente |
| §14 App morador | Flags + APIs leitura |
| §15 Portaria web/mobile | Parte XII |
| §16 Dashboard/relatórios/export | Parte XI, D6 |
| §17 RBAC/auditoria | XIII, VII.17 |
| §18 Integrações futuras | `Origem*`, `IdempotencyKey` |
| Decisões N1–N8, D1–D8 | Parte II |

---

## Parte XVIII — Parecer revisor independente (`mdatec-qualidade`)

**Referência técnica:** agente `6224e07a-4c4b-4329-a22b-8fe93b2780d3`.

### XVIII.1 Síntese

- **Direção V3:** aprovada **conceitualmente**; superior a V1/V2 nas decisões operacionais (`IdVeiculo` obrigatório, anti-duplicata por veículo, placa única normalizada, IRR por fato, capacidade sem double-count).
- **Veredito DDL:** **reprovado para execução** até **homologação expressa** do consumidor deste `.plan.md` e Tier A mínimo (capacidade, concorrência, placa histórica).
- **Com este arquivo autossuficiente:** bloqueador “artefato V3 ausente” **sanado**; permanece validação humana + testes pré-migration.

### XVIII.2 Itens críticos endereçados neste plano

- 16+1 tabelas com dicionário completo.  
- FK multi-tenant compostas declaradas.  
- Autorização sem redundâncias placa/situação.  
- Capacidade E1–E6 e TX entrada documentadas.  
- `TipoVeiculo` tabela fechada (D7) — contagem **16**.

### XVIII.3 Ressalvas do revisor (ainda válidas)

- Implementar **P1** (índice presente único vs lock) em Tier A antes produção.  
- Não hard-delete catálogos referenciados por `Veiculo`.  
- Export: endpoints à parte; não inflar DDL.

### XVIII.4 Recomendação final do revisor (V3.0)

**Homologar modelo de dados** após revisão externa deste `.plan.md`; em seguida autorizar migration fase 1 (catálogos + config) com testes E1–E6 e cenários V1–V10 obrigatórios antes de portaria em produção.

### XVIII.5 Revalidação V3.1 — correções pós-avaliação externa

**Pedido:** validação **somente leitura** das correções §II.4 (itens 1–13) no artefato `schemaVersion: 3.1`.

**Agente:** [mdatec-qualidade](fe3f2440-13b1-418b-b668-ae2fd91ec415) · **Data:** 16/12/2026

**Veredito:** **parcial** — as 13 correções §II.4 endereçam substantivamente a avaliação externa; **aprovar DDL conceitual** com refinamentos já incorporados nesta revisão (VIII.4 timeline, VII.19, VII.20, `DataHoraEncerramentoEficacia`, caminho canónico).

```yaml
escopo_ok: sim
rules_ok: sim
homologados_preservados: nao_aplicavel
dimensionamento_estrutural: ok
riscos_shared: nenhum
testes_tier_a: nao_rodado
testes_tier_b: nao_aplicavel
build: nao_rodado
validacao_visual: nao_realizada
limitacoes: Revisão somente leitura do .plan.md; Tier A pendente pré-migration.
```

**Por item §II.4:** (1) OK E1–E10; (2) OK após `DataHoraEncerramentoEficacia`; (3) OK + VII.20; (4) OK (`IdUnidadeConfigRef`); (5) OK VII.14; (6–9, 11–13) OK; (10) OK com VII.19.

**Riscos residuais:** versão MySQL alvo (P1); validar `Local` tenant UNIQUE contra gerador; convenção `ChaveFatoGerador` obedecida nos serviços.

**Recomendação:** homologação humana do modelo **3.1**; executar DDL só após Tier A (H5, H13–H16, H19) e `APP-AUTORIZAR`.

---

## Parte XIX — Decisões pendentes (não reabrem D1–D8 / N1–N8)

| ID | Assunto |
|----|---------|
| P1 | Fallback MySQL &lt; 8.0.13 se índice funcional indisponível (somente lock TX) |
| P2 | Múltiplos veículos por autorização (fora escopo; 0..1) |
| P3 | Retenção/arquivamento movimentações (anos) — pós-V1 |

---

## Parte XX — Restrição final

**Não implementar** até aprovação expressa do modelo definitivo e `APP-AUTORIZAR` nos caminhos aplicáveis. Este ficheiro é a **fonte única** consolidada V3 para avaliação externa (`gestao_veiculos_vagas_v3.plan.md`).