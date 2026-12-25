---
name: Auditoria centralizada AppCondominium
overview: Plano MDATEC da auditoria centralizada do AppCondominium, com tabela única de 13 campos, captura seletiva, consulta Angular somente leitura e alinhamento ao consolidado vigente de Gestão de Veículos e Vagas, sem reintroduzir tabelas eliminadas.
todos:
  - id: ddl-auditoria-log
    content: Após aprovação, criar DDL idempotente de AuditoriaLog (13 campos, sem FK) + Tools migrate/inspect
    status: pending
  - id: contexto-ator
    content: Capturar IdPessoa, IdCondominio, IdPerfil e IdVinculo do contexto autenticado; incluir idPerfil no JWT sem quebrar Auth/RBAC
    status: pending
  - id: captura-interceptor
    content: Interceptor EF com allowlist, anti-duplicidade, sanitização, transação única, retry e rollback
    status: pending
  - id: allowlist-inicial
    content: Auditar condomínios, unidades, pessoas, vínculos, perfis, permissões, configurações e catálogos de veículos
    status: pending
  - id: acoes-veiculo
    content: Auditar só cadastro e ações excepcionais/cancelamento; entrada e saída normais ficam no histórico operacional
    status: pending
  - id: consulta-rbac-ui
    content: API GET + tela Angular com RBAC Visualizar, isolamento tenant/plataforma inclusive em nomes e filtros
    status: pending
  - id: testes-homologacao
    content: Tier A + MySQL real (rollback, retry, concorrência, sem duplicata), origem/IP, build Angular, verify MDATEC e roteiro V/R/F
    status: pending
isProject: false
---

# Auditoria centralizada no AppCondominium

Somente planejamento. Nenhuma migration, código, commit, push, PR, merge ou deploy nesta etapa.

Fonte funcional de veículos: plano consolidado vigente [Plano Veículos e Vagas](c:\Users\danil\.cursor\plans\plano_veículos_e_vagas_2cc47830.plan.md). Os documentos V2/V3 em `docs/` estão superseded e **não** orientam esta auditoria.

Estrutura aprovada permanece: **13 campos**, **três índices compostos**, sem `Escopo`/`Modulo`/`NomeAtor`, sem FK física, consulta Angular somente leitura.

## Contexto atual

O AppCondominium não possui trilha transversal. Permanecem intactos os históricos operacionais já existentes:

- [`ChamadoHistorico`](database/schema.sql) e `ChamadoHistoricoArquivo`
- [`EncomendaEvento`](database/schema.sql) e eventos correlatos de encomenda

Catálogos de veículo já em produção: `VeiculoTipo`, `VeiculoFabricante`, `VeiculoModelo`. O consolidado de veículos prevê depois `Veiculo`, `Vaga`, `VeiculoMovimentacao` e `VeiculoMovimentacaoHistorico`, mais `QuantidadeVagas` em `Condominio`/`Unidade` e modo/mensagens em `ConfiguracaoCondominio`. Não existem, e não devem ser recriadas: `VeiculoEvento`, `VeiculoAuditoria`, `VeiculoHistoricoPlaca`, `VeiculoCor`, `VeiculoUnidade`, garagem/setor, irregularidades.

O SCO (`auditoria_log`, captura no `SaveChanges`, `IAuditService`, consulta) é referência de arquitetura. O código será reescrito no AppCondominium, sem pacote, banco ou API compartilhada.

Triagem MDATEC: `backend` + consulta/lista; risco **alto** (DbContext, JWT, RBAC, shell, listagem SGE). Na implementação: `APP-AUTORIZAR` nos paths protegidos, impacto nos consumidores de `AppDbContext`, `mdatec-qualidade` antes de editar shared/shell.

## Arquitetura

```mermaid
flowchart LR
  req[Request autenticada] --> ctx[IAuditoriaContexto]
  ctx --> interceptor[SaveChangesInterceptor]
  svc[Servicos] --> db[AppDbContext]
  db --> interceptor
  interceptor --> log[AuditoriaLog]
  svc --> acao[AcaoNegocio]
  acao --> log
  log --> api[GET api/auditoria]
  api --> ui[Angular lista e detalhe]
```

Infraestrutura **global** (interceptor + serviço + tabela única). Captura **seletiva** por allowlist. Duas origens de registro, mutuamente exclusivas no mesmo fato:

- automática: inclusão, alteração, exclusão física ou lógica, restauração de entidade da allowlist
- explícita: ação de negócio que o CRUD não descreve

Regra anti-duplicidade: se o serviço enfileirar `AcaoNegocio` para uma `Entidade`+`EntidadeId` no mesmo `SaveChanges`, o interceptor **não** gera linha automática para essa mesma chave. Um fato = uma linha.

Reaproveitar do SCO, reescrito: processador de `ChangeTracker`, agregação de filhos no pai, sanitização, enricher de FK/enum, `EnfileirarAcao` / `RegistrarAcaoAsync`, consulta paginada, testes de inclusão/alteração/exclusão/sensível/ação/atomicidade.

Não portar: `Md001AuditCatalog`, fold rules SCO, `Matricula`, `UsuarioId`, `NomeUsuario`, `UserAgent`, origens de apps SCO, relatório “resumo por dia”, índices de coluna única, segundo `SaveChanges` sem transação.

## Estrutura final: 13 campos

Tabela `AuditoriaLog`, append-only, InnoDB, `utf8mb4`. Sem `Escopo`, `Modulo` e `NomeAtor`. Sem tabelas auxiliares.

- `IdAuditoria` BIGINT UNSIGNED AUTO_INCREMENT PK
- `IdCondominio` INT UNSIGNED NULL — tenant da operação; **NULL** somente para cadastro global de plataforma (catálogos de veículo, `PerfilAcesso`, `PermissionKey`, `PerfilPermissao` quando a matriz for global)
- `Entidade` VARCHAR(64) NOT NULL — nome CLR; o módulo sai do mapeamento em código (`Condominio`/`Unidade` → condomínio; `Veiculo*` → veículos; etc.)
- `EntidadeId` VARCHAR(64) NOT NULL — PK simples ou composta (`IdCondominio|IdUnidade`)
- `TipoOperacao` TINYINT UNSIGNED NOT NULL — enum .NET: `1` Inclusao, `2` Alteracao, `3` Exclusao, `4` AcaoNegocio
- `Acao` VARCHAR(40) NOT NULL — código padronizado em maiúsculas com underscore
- `IdPessoaAtor` INT UNSIGNED NULL — `Pessoa`; NULL só em `ProcessoInterno`
- `IdVinculoAtor` INT UNSIGNED NULL — `PessoaVinculo` da operação, quando determinado
- `IdPerfilAtor` INT UNSIGNED NULL — perfil RBAC da sessão
- `DataHora` DATETIME(3) NOT NULL — UTC
- `Origem` TINYINT UNSIGNED NOT NULL — enum .NET: `1` Web, `2` App, `3` Api, `4` ProcessoInterno
- `Ip` VARCHAR(45) NULL — IPv4/IPv6
- `Dados` JSON NULL — somente o payload da operação

Não persistir enum MySQL nativo. Convenção local: `TINYINT UNSIGNED` + enum C#. `Dados` não replica `IdPessoaAtor`, `IdVinculoAtor`, `IdPerfilAtor`, `IdCondominio`, `Entidade`, `EntidadeId`, `TipoOperacao`, `Acao`, `DataHora`, `Origem` nem `Ip`.

### Códigos de `Acao`

CRUD: `INCLUIR`, `ALTERAR`, `INATIVAR`, `REATIVAR`, `EXCLUIR`, `RESTAURAR`.

Veículos, quando o consolidado for implementado: `TROCAR_PLACA`, `TRANSFERIR_UNIDADE`, `SAIDA_AVULSA`, `LIBERACAO_EXCEPCIONAL`, `CANCELAR_ENTRADA`, `CANCELAR_SAIDA`.

Não há códigos `ENTRADA` nem `SAIDA` na auditoria: esses fatos ficam só em `VeiculoMovimentacao` / `VeiculoMovimentacaoHistorico`.

Novos códigos entram só por constante versionada, nunca texto livre de tela.

## Sem FKs físicas

`AuditoriaLog` **não** declara FK para `Condominio`, `Pessoa`, `PessoaVinculo` ou `PerfilAcesso`.

Motivo: a linha precisa sobreviver à exclusão posterior do condomínio, da pessoa, do vínculo ou do perfil. FK com `RESTRICT` impediria a exclusão; `CASCADE` apagaria a trilha; `SET NULL` apagaria a identificação histórica.

Integridade lógica na gravação:

- `IdPessoaAtor`, `IdVinculoAtor` e `IdPerfilAtor` saem do contexto autenticado, nunca do body
- `IdVinculoAtor`, quando preenchido, é validado contra a pessoa e o tenant da request
- `IdCondominio` sai de `ICondominioContext`; catálogo global grava NULL
- o tenant da **entidade auditada** é conferido antes de gravar (ver isolamento)
- consulta aplica isolamento por predicado, não por FK

Identificação histórica de pessoa excluída: o identificador durável é `IdPessoaAtor`. Se a pessoa não existir mais, a UI exibe o `IdPessoaAtor` preservado. O mesmo vale para vínculo e perfil excluídos. O nome corrente vem de `Pessoa.Nome` **somente** se a pessoa for visível no tenant da consulta; esta versão **não** grava snapshot de nome. Troca posterior de nome altera o rótulo exibido; o ID permanece.

## Índices

Somente os três compostos aprovados. Sem índice isolado em `Entidade`, `EntidadeId`, `TipoOperacao`, `Acao`, `Origem`, `Ip` ou atores.

- PK `IdAuditoria`
- `idx_AuditoriaLog_Condo_Data` (`IdCondominio`, `DataHora`, `IdAuditoria`) — lista do tenant e, com `IdCondominio IS NULL`, lista de plataforma
- `idx_AuditoriaLog_Condo_Entidade` (`IdCondominio`, `Entidade`, `EntidadeId`, `DataHora`) — histórico de um registro
- `idx_AuditoriaLog_Condo_Pessoa` (`IdCondominio`, `IdPessoaAtor`, `DataHora`) — atos de uma pessoa no tenant

Filtro por módulo: `Entidade IN (...)` a partir do mapa em código, sempre depois do recorte tenant+período. Sem índice extra de módulo.

## Captura do contexto autenticado

JWT atual: `NameIdentifier` = `IdPessoa`, `idCondominio`, `ClaimTypes.Role` = **nome** do perfil, `ClaimTypes.Name` = nome. **Não** há `idPerfil` nem `idVinculo`.

Gravar:

- `IdPessoaAtor` ← claim; processo sem HTTP → NULL e `Origem=ProcessoInterno`
- `IdCondominio` ← tenant resolvido; operação de plataforma → NULL
- `IdPerfilAtor` ← claim `idPerfil` da sessão, depois de validar que o perfil pertence à pessoa no tenant
- `IdVinculoAtor` ← vínculo da operação quando houver um só vínculo ativo no tenant, ou quando a API já receber `idVinculo` validado; com vários vínculos e sem identificação, gravar NULL — não escolher vínculo arbitrário
- `Origem` e `Ip` ← regras da seção seguinte, nunca o valor cru de cabeçalho não confiável

Nome do ator **não** entra na linha.

### Compatibilidade de autenticação e RBAC ao incluir `idPerfil`

O claim `idPerfil` é **aditivo**. Não altera `LoginRequest`, `LoginResponse`, `TrocarCondominioRequest` nem `TrocarPerfilRequest` ([`AuthContratoCompatibilidadeTests`](WebApi/AppCondominium.API.Tests/AuthContratoCompatibilidadeTests.cs)).

- `BuildToken` em login, trocar condomínio e trocar perfil passa a emitir `idPerfil` junto dos claims atuais (`NameIdentifier`, `Name`, `Role`, `idCondominio`, `acessoTotal`, `perm`)
- autorização continua pelos claims já usados (`perm` / `acessoTotal` / `Role`); nenhum guard passa a exigir `idPerfil`
- token antigo sem `idPerfil` permanece válido até expirar; a auditoria resolve o perfil no servidor pelo mesmo `PermissionResolver` da sessão, sem recusar a request
- Flutter e Angular seguem enviando só `Authorization: Bearer`; não precisam ler o claim novo
- `idPerfil` do token deve coincidir com o perfil autorizado em `UsuarioTemPerfilAsync`; divergência não autoriza troca de perfil pela auditoria

## Origem e IP confiáveis

Hoje [`Program.cs`](WebApi/AppCondominium.API/Program.cs) **não** configura `ForwardedHeaders`. Rate limit usa `RemoteIpAddress` direto. `X-Forwarded-For` enviado pelo cliente **não** pode ser aceito.

IP:

- habilitar `UseForwardedHeaders` somente com `KnownProxies` / `KnownNetworks` de proxies autorizados (configuração de ambiente)
- se a conexão **não** vier de proxy autorizado, ignorar `X-Forwarded-For`, `X-Real-IP` e `Forwarded`; gravar `RemoteIpAddress` da conexão
- se vier de proxy autorizado, usar o IP do cliente já processado pelo middleware, nunca a lista bruta enviada pelo cliente
- valor inválido ou ausente → `Ip` NULL; a operação de negócio não falha por isso

Origem:

- sem `HttpContext` → `ProcessoInterno`
- cliente de integração autenticado, se existir no futuro → `Api`
- request autenticada de aplicativo oficial: classificar `Web` ou `App` por canal allowlisted no servidor (header de cliente com valor exatamente `Web` ou `App`, enviado pelos interceptors Angular/Flutter)
- header ausente, desconhecido ou contraditório **não** é gravado como origem; fallback: `Web` em request autenticada de browser/API HTTP, sem confiar em texto livre
- o header de origem **não** autentica nem autoriza; só classifica depois do JWT válido
- User-Agent não define origem nesta versão

Flutter e Angular passam a enviar o header de canal; Home/Login homologados não mudam além do interceptor HTTP.

## Interceptor, atomicidade, retry e concorrência

Gancho: `SaveChangesInterceptor` no mesmo registro de [`PessoafisicaSenhaInterceptor`](WebApi/AppCondominium.Infrastructure/Persistence/PessoafisicaSenhaInterceptor.cs) e `ArquivoCleanupInterceptor`. Ordem: hash de senha **antes** da captura, para `Senha` já estar hasheada e mesmo assim ser omitida.

Atomicidade:

- alteração/exclusão: um `SaveChanges`; o EF envolve o lote numa transação implícita; o log entra no mesmo lote
- inclusão com chave temporária: persistir o negócio, completar `EntidadeId`/`Dados`, persistir o log **antes do commit**
- se já existir transação ambiente (`EfTransacaoCompativel`, serviços com `BeginTransaction`), o interceptor **não** abre outra
- se não houver transação, o interceptor abre uma e só confirma depois do log
- falha ao gravar `AuditoriaLog` desfaz a operação de negócio

Retry (`EnableRetryOnFailure` em [`DependencyInjection.cs`](WebApi/AppCondominium.Infrastructure/DependencyInjection.cs)):

- transação iniciada pelo interceptor precisa correr dentro de `CreateExecutionStrategy`, senão o Pomelo recusa transação de usuário com retry ativo
- em retry, desanexar `AuditoriaLog` Added da tentativa falha antes de reprocessar, para não duplicar linha
- [`EfTransacaoCompativel`](WebApi/AppCondominium.Infrastructure/Persistence/EfTransacaoCompativel.cs) já faz `ChangeTracker.Clear()` no retry; o interceptor deve tolerar esse clear
- testes que fazem `new AppDbContext(options, tenant)` **não** recebem o interceptor; a fábrica de teste de auditoria anexa o interceptor explicitamente

Concorrência:

- `AuditoriaLog` só recebe INSERT; duas operações simultâneas geram duas linhas
- unicidade e `FOR UPDATE` continuam nas tabelas de negócio
- enricher usa `ChangeTracker` + `AsNoTracking`; nunca `Find`
- duas inclusões concorrentes do mesmo cadastro: no máximo um sucesso de negócio; a auditoria acompanha só o commit vencedor

Imutabilidade:

- API só GET
- repositório sem Update/Delete
- interceptor ignora a própria `AuditoriaLog` (anti-recursão)
- tentativa de Modified/Deleted em `AuditoriaLog` no `SaveChanges` falha

Desempenho e armazenamento:

- allowlist, não o modelo inteiro
- alteração grava só campos efetivamente mudados
- inclusão/exclusão: snapshot sanitizado, sem coleções, blobs, senha, token
- `TINYINT` em tipo/origem; JSON compacto; `EntidadeId` curto
- nome do ator resolvido na consulta, em lote, não no `SaveChanges`

## Allowlist inicial

Captura seletiva, infraestrutura já global:

- `Condominio` (inclui futuro `QuantidadeVagas` quando o ALTER existir)
- `Unidade` (idem)
- `Pessoa`, com `Pessoafisica` e `PessoaJuridica` agregadas no log da pessoa
- `PessoaVinculo`
- `PerfilAcesso`, com `PerfilPermissao` agregado
- `PessoaPermissaoExcecao`
- `ConfiguracaoCondominio` (inclui futuro modo/mensagens de veículos no mesmo registro)
- `VeiculoTipo`, `VeiculoFabricante`, `VeiculoModelo`

`PermissionKey` entra se houver mutação administrativa; seed de catálogo RBAC na subida da API é `ProcessoInterno` e **não** audita o sync automático de chaves.

Quando o consolidado de veículos for implementado:

- incluir `Veiculo` e `Vaga` na allowlist (cadastro, inativação, troca de placa, transferência de unidade, status de vaga)
- `VeiculoMovimentacao` e `VeiculoMovimentacaoHistorico` ficam na skip-list: são o histórico operacional de presença
- **não** auditar entrada normal nem saída normal, nem por captura automática nem por `AcaoNegocio`
- `SAIDA_AVULSA` e `LIBERACAO_EXCEPCIONAL` geram **somente** `AcaoNegocio`; **sem** justificativa obrigatória; snapshot sanitizado do fato (veículo, unidade, finalidade, flags de confirmação), sem copiar a linha operacional inteira
- `CANCELAR_ENTRADA` e `CANCELAR_SAIDA` geram **somente** `AcaoNegocio`; justificativa **obrigatória**; `Dados` guarda motivo + snapshot necessário do registro cancelado (identificadores, placa, unidade, horários, atores da movimentação), sanitizado
- se a liberação excepcional também inserir `VeiculoMovimentacao`, a skip-list impede segunda linha automática; fica só `LIBERACAO_EXCEPCIONAL`

Não auditar nesta etapa: Chamados, Encomendas, financeiro, banners, e-mail, arquivos, tokens, filas.

Skip-list permanente: `AuditoriaLog`, `ChamadoHistorico`, `ChamadoHistoricoArquivo`, `EncomendaEvento`, demais eventos append-only já existentes, e as tabelas de movimentação de veículo.

## Dados sensíveis

- omitir `Senha`, hashes, tokens, secrets, `FotoEmbedding`, connection string
- omitir `DocumentoRetirante` e binários
- mascarar `CPFCNPJ` no snapshot (`***` + últimos dígitos)
- placa pode entrar no snapshot de `Veiculo` e no snapshot de cancelamento
- `Dados` de ação de negócio passa pelo mesmo sanitizador
- detalhe da consulta não devolve campo omitido

## Isolamento tenant e consulta unificada (regra aprovada 2026-12-21)

Sem coluna `Escopo`; única permissionKey **AUDITORIALOG/Visualizar** e rota `/auditoria`:

- `IdCondominio = tenant` → visível na consulta daquele condomínio
- `IdCondominio IS NULL` → visível somente se `Entidade` ∈ `GlobaisCompartilhadosConsulta` (inicialmente `VeiculoTipo`, `VeiculoFabricante`, `VeiculoModelo`)
- globais administrativos internos (`PermissionKey`, `PerfilAcesso`, `PerfilPermissao`, etc.) continuam **capturados** mas **não** aparecem na UI
- `GET` por id aplica o mesmo predicado; outro tenant ou global interno → 404
- query filter EF em `AuditoriaLog` exige `IgnoreQueryFilters` na consulta unificada

Validação do tenant da entidade auditada, na gravação:

- entidade com `IdCondominio`: o valor da entidade deve ser igual ao tenant da request; divergência aborta a gravação da auditoria e da operação
- entidade global (catálogo, perfil, permission key): `AuditoriaLog.IdCondominio` = NULL, mesmo que a sessão tenha condomínio
- `Pessoa` não tem `IdCondominio`; o log recebe o tenant da request; a pessoa precisa ter vínculo vigente nesse tenant, senão a operação de negócio já seria recusada
- `EntidadeId` composto inclui o tenant quando a PK de negócio o inclui

Isolamento na **consulta**, inclusive nomes, rótulos, filtros e entidades relacionadas:

- join de `Pessoa`, `PessoaVinculo`, `Unidade`, `Veiculo` e demais rótulos usa os query filters de tenant; **proibido** `IgnoreQueryFilters` para montar nome de ator ou rótulo de entidade na consulta de condomínio
- se a pessoa não for visível no tenant (excluída ou sem vínculo), a UI mostra só `IdPessoaAtor`
- combo/filtro de pessoa lista apenas pessoas do tenant atual
- filtro por `EntidadeId` só devolve linhas cujo `IdCondominio` é o tenant; não resolve entidade de outro condomínio para “completar” o rótulo
- enricher na gravação também respeita tenant: rótulo de FK de outro condomínio não entra em `Dados`
- em logs globais compartilhados, nome do responsável só quando `IdPessoaAtor` tem vínculo ativo no tenant da consulta

Catálogo global alterado no contexto de um condomínio continua com `IdCondominio` NULL na captura; a consulta unificada expõe só os catálogos de veículo allowlisted.

## Consulta somente Angular

- `GET /api/auditoria` e `GET /api/auditoria/{id}`
- filtros: período, entidade, registro, tipo, ação, pessoa, origem
- `pageSize` máximo 100
- RBAC: apenas `AUDITORIALOG` com ação **Visualizar** (sem `AUDITORIALOGPLATAFORMA`)
- UI Angular lista SGE + detalhe; menu Administração; rota em [`app.component.ts`](frontend/src/app/app.component.ts) exige `APP-AUTORIZAR` na implementação
- padrão visual: listagem homologada (`lista-categoriachamado` / lista operacional), sem CSS local do SCO
- nesta versão: sem POST/PUT/DELETE, sem exportação, sem impressão, sem Flutter

Nome do ator e rótulo do perfil/vínculo saem de join tenant-scoped na leitura. Módulo sai do mapa `Entidade` → grupo de filtro.

### Otimização P0 da listagem (homologação 2026-12-21)

Implementado em `AuditoriaConsultaService.ListarTenantAsync` — **sem** alterar predicado unificado, índices, COUNT, OFFSET, UNION ou keyset:

- **Projeção:** a página lê só colunas da lista; coluna JSON `Dados` **não** entra no `SELECT` (permanece no detalhe com sanitização vigente).
- **Enriquecimento em lote por requisição:** vínculos ativos (`PessoaVinculo`) para atores em logs globais compartilhados; nomes (`Pessoa`); perfis (`PerfilAcesso`); rótulos de entidade por tabela (`IN` agrupado por `Entidade`). Mapas em memória na mesma requisição — **sem** N+1 por linha.
- **Isolamento preservado:** mesmas regras de visibilidade do ator e de `GlobaisCompartilhadosConsulta`; joins de rótulo **sem** `IgnoreQueryFilters` nas entidades tenant-scoped; sanitização de `Dados` no detalhe inalterada.
- **Meta de comandos SQL:** típico **5–7** por página (`COUNT` + `SELECT` + lotes); pior caso teórico **~11** se a página misturar todas as famílias de lookup — documentar na medição se exceder **8**.

Frontend (somente feature `auditoria`, shared SGE intocado):

- `pageSize` inicial via `tamanhoPaginaInicialAuditoria(false)` alinhado a filtros expandidos na abertura.
- `precisaRecarregarPaginaAuditoriaAposCapacidadeViewport` evita 2.º `GET` quando a 1.ª resposta já trouxe `min(totalCount, novaCapacidade)` linhas; se faltam linhas, recarrega (sem duplicar nem omitir registros na grade).
- Testes unitários: `auditoria-list-pagina.util.spec.ts`.

Medição local de referência (script efêmero `.cursor-local/auditoria-perf`, não produto): antes **~70** comandos / **~45 s**; depois **7** comandos / **~5,6 s** (`page=1`, `pageSize=20`, MySQL local). Latência residual dominada por round-trip até evolução P1.

Fora desta etapa: cache de `COUNT`, UNION ALL, keyset, novos índices, desnormalização.

### Dados no detalhe (homologação Veículos 2026-12-21)

- **Causa:** `SanitizarJsonCatalogoGlobalCompartilhado` removia erroneamente a propriedade `Nome` do JSON na consulta (junto com dados de pessoa/tenant), deixando snapshots vazios em alterações só de nome e ocultando o nome em inclusão/exclusão de catálogos globais.
- **Correção:** sanitização de consulta remove apenas vestígios de tenant/pessoa (`IdCondominio`, `CPFCNPJ`, `NomeAtor`, etc.), preservando campos de negócio (`Nome`, `Ativo`, …). `AuditoriaDadosApresentacao.MontarLinhasAsync` + `AuditoriaValorFormatador` + `AuditoriaDadosFkCache` montam `LinhasDados` no detalhe (pt-BR, Sim/Não, FKs no tenant); API expõe `VinculoAtorRotulo`; UI Angular sem JSON bruto e sem ID redundante `52 (52)`. `CompletarChavesTemporarias` mantém tipos JSON ao atualizar PK. Registros históricos no banco **não** são reescritos.

### Ajustes finais pós-homologação (2026-12-21)

- Listagem permanece com ordenação `DataHora` desc, `IdAuditoria` desc (`AuditoriaConsultaService.ListarAsync`).
- **Pendências:** triggers RDS (RN-AUDITORIA 03); isolamento futuro dos testes Tier B MySQL para não poluir a base `condominium` de desenvolvimento.

## Históricos operacionais

Não alterar nem eliminar `ChamadoHistorico`, `EncomendaEvento` e correlatos. A skip-list impede auditoria redundante desses fatos.

No consolidado de veículos, entrada e saída normais ficam em `VeiculoMovimentacao` / `VeiculoMovimentacaoHistorico`. A auditoria centralizada cobre cadastro, troca de placa/unidade, inativação, saída avulsa, liberação excepcional e cancelamentos, sem tabela `VeiculoAuditoria` e sem `VeiculoEvento`.

## Diferenças em relação ao SCO

- 13 campos; ator por `Pessoa` / `PessoaVinculo` / `PerfilAcesso`
- `TipoOperacao` e `Origem` em `TINYINT UNSIGNED`
- `IdCondominio` NULL = plataforma; sem coluna de módulo
- sem FK física na trilha
- interceptor + transação única compatível com retry; SCO faz segundo save sem essa garantia
- allowlist; SCO audita quase todo o modelo
- três índices compostos; SCO tem vários índices simples
- JSON + `DATETIME(3)`
- nome do ator na leitura via `Pessoa`, com filtro de tenant
- IP só via proxy autorizado
- Tools SQL idempotente, padrão `migrate-veiculo-catalogo`
- históricos de Chamados, Encomendas e movimentação de veículo intactos

## Impedimentos técnicos (não bloqueiam o plano; bloqueiam implementação ingênua)

1. **JWT sem `idPerfil`.** Incluir o claim de forma aditiva; tokens antigos continuam válidos; RBAC não passa a depender do claim novo.
2. **Nome histórico após exclusão de `Pessoa`.** Sem `NomeAtor` e sem FK, o ID permanece; o nome só aparece se a pessoa ainda for visível no tenant. Snapshot de nome **não** será reintroduzido sem nova decisão.
3. **Retry + transação no interceptor.** `EnableRetryOnFailure` exige execution strategy em qualquer transação aberta pelo interceptor.
4. **Origem `App` e IP.** Flutter/Angular precisam enviar o canal allowlisted. Sem `ForwardedHeaders` + proxies conhecidos, aceitar `X-Forwarded-For` seria falsificável. Hoje o host não configura proxies.
5. **Allowlist inclui `Pessoa`/`Unidade`/`Condominio`.** Testes que instanciam `AppDbContext` sem interceptor continuam iguais; testes de API com DI passam a gerar log.
6. **Consulta unificada.** Administrador autenticado tem `idCondominio` no JWT. A API combina tenant + globais compartilhados num único GET; sem segunda rota nem permissionKey.
7. **D1 do plano de veículos** propunha `VeiculoAuditoria`. Esta trilha central **substitui** essa tabela. Não criar as duas.
8. **Tier B omitido.** Sem `APP_TEST_MYSQL_CONNECTION`, atomicidade, retry, rollback e concorrência **não** podem ser dados como validados.

Nenhum desses itens reabre requisito funcional de veículos nem autoriza tabela eliminada.

## Etapas de implementação (após aprovação)

1. DDL `AuditoriaLog` + Tools `migrate-auditoria` / `inspect-auditoria` — não executar neste ciclo
2. Enums, entidade, mapa entidade→módulo, `IAuditoriaContexto`; claim aditivo `idPerfil`; origem/IP confiáveis; `ForwardedHeaders` com proxies autorizados
3. Interceptor, allowlist/skip-list, anti-duplicidade, sanitização, enricher tenant-scoped, transação/retry, imutabilidade, validação do tenant da entidade
4. Ligar allowlist inicial (condomínio, unidade, pessoa, vínculo, perfil, permissão, configuração, catálogos)
5. `IAuditService` para ações que o CRUD não descreve
6. GET + RBAC Visualizar + isolamento tenant/plataforma em linhas, nomes, filtros e rótulos
7. UI Angular lista/detalhe; skills `listagens-sge-viewport` e `validacao-visual-ux`
8. Contrato de extensão para `Veiculo`/`Vaga` e ações `SAIDA_AVULSA` / `LIBERACAO_EXCEPCIONAL` / cancelamentos quando o consolidado for implementado
9. Entidade `AuditoriaLog` em `MDs/md_appCondominium.json`

## Homologação e testes

Pré-entrega T, após implementação futura:

- Tier A: ID real na inclusão (sem chave EF temporária tipo 2147484649); diff só de campos mudados; omissão de senha/CPF mascarado; skip de históricos operacionais; tenant A não lê B; consulta unificada inclui catálogos globais allowlisted e exclui globais internos; `AuditoriaLog` imutável; pessoa excluída continua identificada pelo ID; `Dados` sem repetir colunas de ator; token sem `idPerfil` ainda autentica; claim `idPerfil` não altera `LoginResponse`; entrada/saída normais não geram auditoria; cancelamento sem justificativa é recusado; liberação excepcional e saída avulsa não exigem justificativa; ação explícita não duplica captura automática; `X-Forwarded-For` de cliente não proxy é ignorado; join de nome não vaza pessoa de outro tenant
- Tier B **obrigatório** (`Category=MySqlIntegration`, `APP_TEST_MYSQL_CONNECTION`): JSON, três índices, transação Pomelo, rollback se o log falhar (negócio desfeito), retry sem linha duplicada, duas gravações concorrentes sem duplicar o mesmo fato, unique de negócio preservado. Sem a variável, esses itens ficam **omitidos** e a entrega **não** declara atomicidade/retry/concorrência validados
- Triggers de imutabilidade no RDS: **adiados** em 2026-12-21. Os testes `Mysql_schema_indices_triggers_e_json` e `Mysql_update_delete_direto_sao_bloqueados` ficam **pendentes por decisão de adiamento** e **não** podem ser considerados aprovados. Scripts preservados em `AuditoriaMigration` (`trg_AuditoriaLog_bu` / `trg_AuditoriaLog_bd`) e comentários de `database/schema.sql`.
- `ng build --configuration=production`
- `node scripts/mdatec-verify.mjs`

Homologação V/R/F do utilizador, com API reiniciada:

- alterar unidade/pessoa/vínculo/catálogo e ver o registro com ator resolvido por `Pessoa` do mesmo tenant
- usuário sem Visualizar não acessa
- condomínio A não vê log, nome, filtro ou rótulo de B nem globais administrativos internos
- catálogos de veículo globais aparecem na mesma tela sem vazar responsável de outro tenant
- detalhe sem dado sensível
- login, troca de condomínio e troca de perfil seguem funcionando
- Chamados e Encomendas seguem só com o histórico operacional atual
- tela sem exportar/imprimir/editar

## Pendência: triggers de imutabilidade no RDS

Decisão de 2026-12-21: adiar a criação dos triggers `trg_AuditoriaLog_bu` e `trg_AuditoriaLog_bd` na instância RDS compartilhada `sco-mysql`.

Motivo operacional: `CREATE TRIGGER` no MySQL 8.4 com binary log exige `log_bin_trust_function_creators=1` no parameter group; a alteração é global na instância compartilhada e as credenciais AWS disponíveis não permitem `rds:DescribeDBInstances` / `rds:ModifyDBParameterGroup`.

Estado atual no schema `condominium`: tabela `AuditoriaLog` com 13 campos, três índices, 0 FK, 0 triggers, `log_bin_trust_function_creators=0`.

Preservado para implantação futura:
- `dotnet run --project WebApi/AppCondominium.Tools -- migrate-auditoria` (cria os dois triggers se ausentes)
- `dotnet run --project WebApi/AppCondominium.Tools -- inspect-auditoria`
- DDL comentado em `database/schema.sql`
- testes MySQL de imutabilidade em `AuditoriaIntegracaoMySqlTests`

Proteção vigente na aplicação: `SaveChanges` recusa Modified/Deleted em `AuditoriaLog`. Isso **não** substitui os triggers no banco.

Implantação futura, com autorização específica: alterar temporariamente só `log_bin_trust_function_creators` no parameter group já associado, criar os triggers apenas em `condominium`, devolver o parâmetro a `0`, validar `UPDATE`/`DELETE` com o parâmetro em `0`, reexecutar os dois testes pendentes e `inspect-auditoria`. Sem criar/associar parameter group e sem reiniciar o RDS, salvo nova autorização.

## Fora de escopo

- implementar, migrar, commit, PR, deploy
- alterar históricos de Chamados/Encomendas
- retenção, purge, arquivo morto, tabela auxiliar
- exportação, impressão, Flutter de consulta
- auditar entrada e saída normais de veículos
- reintroduzir `VeiculoEvento`, `VeiculoAuditoria`, `VeiculoHistoricoPlaca`, garagem/setor, irregularidades, `VeiculoCor`, `VeiculoUnidade`
- dependência runtime com o SCO
- auditar o sistema inteiro nesta versão
