# Planejamento — Gestão de Veículos e Vagas (v2 — superseded)

**Substituído por:** [planejamento-gestao-veiculos-vagas-v3.md](planejamento-gestao-veiculos-vagas-v3.md) — modelo definitivo para homologação.

**Status:** **arquivado** — não usar para implementação.

**Escopo:** somente análise/planejamento — sem código, DDL, importação ou commits.

**Decisões homologadas:** 1A capacidade agregada; 2A `AutorizacaoAcessoTemporario`; SCO catálogos sem viaturas.

**Revisor independente:** mdatec-qualidade — ver §A10.

---

## PARTE A — Entregáveis da revisão (11 itens)

### A1. Reaproveitamento SCO (estruturas, código e telas)

| Camada SCO | Artefato | Ação no AppCondominium |
|------------|----------|------------------------|
| Domínio | `FabricanteVeiculo`, `ModeloVeiculo` (tipo byte 1–6) | Mesmo shape; sem `TipoCombustivel` |
| Domínio | Tabela `TipoVeiculo` | **Não criar** |
| Validação | `VeiculoCatalogoValidacao` | Portar para `AppCondominium.Application` |
| Validação | `ViaturaValidacao` (placa) | Portar normalização/regex apenas |
| Services | `FabricanteVeiculoService`, `ModeloVeiculoService` | Portar exclusão lógica, restauração, `GetSituacao`, unicidade |
| Infra | `ModeloVeiculoUnicidadeQuery`, EF configurations | Portar |
| API | `FabricanteVeiculoController`, `ModeloVeiculoController` | Mesma superfície; RBAC `FABRICANTEVEICULO` / `MODELOVEICULO` |
| Testes | `*ExclusaoLogicaTests` | Tier A |
| Seed | `NovaTabelaVeiculosMd001.sql` | Import one-shot 68+309 para `condominium` |
| Angular SCO | `fabricante-veiculo-*`, `modelo-veiculo-*` | **Reescrever** em `cad-*`/`lst-*` (ref. `categoriachamado`); sem combustível |
| Não portar | `Viatura*`, dependência runtime SCO | Proibido |

---

### A2. Comparativo v1 × v2

Ver tabela completa no documento de entrega ao utilizador (resumo): 18→15 tabelas novas; eliminados `TipoVeiculo`, `VagaUnidade`, junction foto, `VeiculoAuditoria`; adicionado `VeiculoEvento`; simplificados `Veiculo`, `VeiculoUnidade`, autorização.

---

### A3. Contagens exatas

| | Qtd |
|---|-----|
| Tabelas **novas** | **15** |
| Tabelas **alteradas** | **1** (`AutorizacaoAcessoTemporario`) |
| Tabelas **reutilizadas** | **12** (`Condominio`, `Unidade`, `Bloco`, `Pessoa*`, `PessoaVinculo`, `PapelVinculo`, `Local`, `AutorizacaoAcessoTemporario`, `ArquivoArmazenado`, `PermissionKey`…) |

**Novas:** `FabricanteVeiculo`, `ModeloVeiculo`, `VeiculoCor`, `ConfiguracaoVeiculoGaragem`, `ConfiguracaoUnidadeVeiculo`, `Veiculo`, `VeiculoUnidade`, `VeiculoHistoricoPlaca`, `GaragemEstacionamento`, `GaragemSetor`, `Vaga`, `VeiculoMovimentacao`, `TipoIrregularidadeVeiculo`, `IrregularidadeVeiculo`, `VeiculoEvento`.

---

### A4. Eliminações v1→v2

- `TipoVeiculo` → tipo em `ModeloVeiculo`
- `VagaUnidade` → `Vaga.IdUnidade`
- `IrregularidadeVeiculoArquivo` → `IdArquivoArmazenado` na irregularidade
- `VeiculoAuditoria` → `VeiculoEvento` + `VeiculoHistoricoPlaca` (placa)

---

### A5–A7. Esquema v2 (campos, constraints, índices)

#### Análise dos pontos de inconsistência solicitados

| Tema | Veredito v2 |
|------|-------------|
| Fabricante/tipo em `Veiculo` e `Modelo` | **Só** `IdModeloVeiculo` no veículo |
| Placa + PlacaNormalizada | **Só** `PlacaNormalizada` indexada + `PlacaExibicao` opcional |
| `NaoEmplacado` vs placa ausente | **Manter flag** (regra checkbox §3); não derivar só de NULL |
| `Principal`/`Ativo` em `VeiculoUnidade` | **Removidos** → `DataHoraDesvinculo` |
| `VeiculoHistoricoPlaca` vs auditoria | **Manter ambos**: histórico consultável + `VeiculoEvento` |
| `VagaUnidade` vs `IdUnidade` em `Vaga` | **`Vaga.IdUnidade`** (0..1 — decisão pendente §A11) |
| `ConfiguracaoUnidadeVeiculo` vs `Unidade` | **Override sparse** — não poluir `Unidade` |
| `ConfiguracaoVeiculoGaragem` vs `ConfiguracaoCondominio` | **Tabela 1:1 módulo** — não misturar tema/retenção |
| Foto irregularidade junction | **FK única** (1 foto) |
| Capacidade manual em níveis | **Derivada** — nunca somar manual + vagas no mesmo nó |
| Autorização: situação/revogação/placa | Situação **derivada**; placa informada **só sem** `IdVeiculo` (pendente §A11) |
| `IdVeiculo` opcional movimentação | **Sim**, com política de fusão ao cadastrar |
| Auditoria vs operacional | Eventos tipados; sem duplicar movimentação em JSON |
| Índices redundantes | Um índice composto por padrão de query (presentes, placa, unidade) |
| FK cross-tenant | `IdCondominio` em constraints compostas |
| Concorrência última vaga | `FOR UPDATE` em config + mesmo TX |
| Auto-irregularidade duplicada | Idempotência por tipo+veículo/placa+dia |
| IRR ↔ movimentação | `IdMovimentacaoOrigem` |
| Morador histórico | `MoradorVeHistoricoMovimentacoes` |
| Portaria entrada/saída | `IdLocalEntrada`, `IdLocalSaida` |
| Regularização | Evento + referência; sem DELETE |
| Ocupação histórica | Derivada de movimentações (sem snapshot V1) |

#### `ConfiguracaoVeiculoGaragem` — campos principais

`HabilitarCadastroVeiculos`, `HabilitarEntradaSaida`, `HabilitarGaragens`, `HabilitarControleCapacidade`, `IdentificacaoCondutor`, `ModoLimiteUnidade`, `LimitePadraoUnidade`, `AcaoExcederLimiteUnidade`, `AcaoExcederCapacidade`, `TiposContabilizadosLimite` (JSON bytes 1–6), `PrazoRegularizacaoPlacaDias`, limites visitante/prestador, `CapacidadeManualCondominio`, `MoradorVeHistoricoMovimentacoes`, `MoradorVeIrregularidades`.

#### `Veiculo`

`NaoEmplacado`, `PlacaNormalizada`, `PlacaExibicao`, `Chassi`, `IdModeloVeiculo`, `IdVeiculoCor`, `AnoFabricacao`, `Observacoes`, `Situacao`, `DataLimiteRegularizacaoPlaca`, trilha inclusão/alteração.

#### `AutorizacaoAcessoTemporario` (ALTER)

`IdVeiculo`, `PlacaNormalizadaInformada` (condicional), recorrência (`ModoRecorrencia`, `DiasSemana`, horários, vigência), revogação (`DataHoraRevogacao`, ator, motivo), prestador (`IdPessoaEmpresa`, `FinalidadeAcesso`, `AtendeSomenteCondominio`). **Sem** `SituacaoAutorizacao`.

#### Capacidade (função única)

Por garagem ativa: se há vagas cadastradas → contar vagas ativas não interditadas; senão usar `CapacidadeManual` da garagem/setor **sem** vagas filhas. Somar garagens. Se zero estrutura → `CapacidadeManualCondominio`. Ocupação = presentes. **Destinação não filtra** (1A).

#### Concorrência entrada

Transação: lock config condomínio → validar capacidade, limite unidade, presente único por placa → insert movimento.

---

### A6. Redundâncias eliminadas

Tipo tabela; FKs fabricante/tipo no veículo; coluna Placa duplicada; Principal/Ativo; Situação autorização; junction foto; VagaUnidade; ocupação/capacidade persistidas agregadas.

---

### A8. Desempenho / crescimento

`VeiculoMovimentacao` BIGINT; particionamento futuro; agregações dashboard on-the-fly V1.

---

### A9. Rastreabilidade requisitos

Mapeamento §2–§18 → tabelas e regras conforme tabela na revisão completa (cadastro, eixos, portaria, visitante, capacidade 1A, irregularidades, morador, RBAC, integrações).

---

### A10. Parecer revisor independente

**Não ratificou v1.** **v2 direção correta** com política placa↔movimento, lock capacidade, `VeiculoHistoricoPlaca`, `VeiculoEvento`, anti-duplicata IRR. Pendências: export, junction multi-veículo/autorização futura.

---

### A11. Decisões pendentes (não assumir aprovadas)

1. CRUD catálogo vs só seed/import  
2. Cardinalidade vaga↔unidade (0..1 em `Vaga.IdUnidade`)  
3. Snapshot placa na autorização sempre vs só sem veículo  
4. `VeiculoCor` tabela vs enum  
5. RBAC Exportar relatórios  
6. Tipos além do enum SCO 1–6  

---

## PARTE B — Diagnóstico (evidências)

RDS `condominium`: sem tabelas veículo/vaga; SCO `controleocorrencias`: fabricante/modelo importáveis; App greenfield com pessoas/autorização/portaria encomendas.

---

## PARTE C — API / UI / fases

Portar endpoints e telas catálogo SCO adaptadas Hug; RBAC sem `VAGAUNIDADE`; fases: catálogo → config/veículo → garagens → autorização → movimentação → IRR/eventos → dashboard/relatórios → mobile.

---

## Restrição

Aguardar aprovação expressa do **modelo v2** e decisões §A11 antes de implementação.