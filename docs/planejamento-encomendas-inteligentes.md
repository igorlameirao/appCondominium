# Encomendas Inteligentes — Planejamento

**Projeto:** AppCondominium  
**Status:** Fases **1 a 6 implementadas** no código (consolidado 2026-11-20); Fase **7 pendente**. Homologação operacional e alguns ajustes visuais ainda em aberto (§14).  
**Última revisão:** 2026-11-20 (consolidação pós-implementação Fases 1–6; planejamento Fase 4 e decisões estratégicas preservados)

---

## 1. Diagnóstico (código atual — pós Fases 1–6)

| Camada | Situação | Observação |
|--------|----------|------------|
| MySQL | **Implementado** | `GuardaEncomenda` estendida; `EncomendaEvento`, `EncomendaAutorizacaoRetirada`, outboxes e-mail/push; passaporte Fase 6 (`EncomendaPassaporte*` + FK `IdPassaporteRetirada`) — migration `database/migrations/20261120_encomendas_passaporte_retirada_fase6.sql` **executada no RDS** (`condominium`); [`MDs/md_appCondominium.json`](../MDs/md_appCondominium.json) atualizado |
| API | **Implementado** | `EncomendaNegocioController`, `EncomendaMoradorController`, `EncomendaService`, `EncomendaPassaporteService`; isolamento multi-tenant e RBAC `GUARDAENCOMENDA` |
| Angular portaria | **Implementado** | Receber, retirar manual, autorizações, validar/confirmar passaporte (`guardaencomenda-*`) |
| Angular morador | **Implementado** | Detalhe e autorizações (`morador-encomenda-detalhe`) — §14.2 |
| Flutter morador | **Implementado** | Listagem, autorizações, passaporte/QR, push/deep link — §14.4 |
| Notificações e-mail | **Implementado** (Fase 3) | Destinatário; `AtivoEmail`; falha não reverte operação |
| Push FCM | **Implementado** (Fase 4) | `PessoaDispositivoPush`, outbox, worker, endpoints conta — homologação dispositivo/E2E §14.7 |
| Fase 7 | **Pendente** | Job de limpeza/retenção (§12) sem implementação de processamento |

**Decisões mantidas:** destinatário **obrigatório** (morador ativo na unidade); notificação **somente** ao destinatário, com **canais push e e-mail independentes** (`PessoaPreferenciaNotificacao` / `ENCOMENDA_RECEBIDA` e `ENCOMENDA_RETIRADA`).

---

## 2. Recebimento

- Obrigatório: condomínio (tenant), unidade + destinatário (`IdVinculoDestinatario`, papel Morador ativo na unidade).
- Servidor: **código operacional** `ENC-AAAA-NNNNNN` (§11), data/hora entrada, colaborador responsável, situação **Pendente** / **Retirada**.
- **Decisão operacional:** local de armazenamento (tipo Armazenamento) **obrigatório** no recebimento — validação completa na UI portaria/API ainda **aguarda homologação** (combo Angular sem `required` hoje; DTO `IdLocal` opcional).
- Opcional: foto (S3), transportadora, rastreio.
- **Histórico/auditoria:** `EncomendaEvento` (append-only).
- **Notificações:** recebimento e retirada disparam e-mail e push conforme preferências por pessoa (`AtivoEmail` / `AtivoPush` independentes).
- Campos legados do CRUD gerado **removidos** conforme fases anteriores.
- UI: ao trocar unidade, limpar destinatário.
- Backend: validar tenant, vínculo e condomínio.

---

## 3. Identificação na retirada

O QR Code é **credencial compartilhável**, gerada por morador autenticado. A **validação do código não conclui** a retirada.

| Modalidade | Nome do retirante | Documento |
|---|---|---|
| Próprio destinatário **com** QR | Automático (destinatário) | Não obrigatório |
| Terceiro **com** QR | Obrigatório (nome completo) | Opcional |
| Próprio destinatário **sem** QR | Automático | Obrigatório (conferência presencial) |
| Terceiro **sem** QR + autorização válida | Obrigatório | Obrigatório (conferência presencial) |

- **Sem QR:** nas modalidades da matriz com documento obrigatório, `DocumentoRetirante` é **obrigatório** e **deve ser armazenado** na confirmação da retirada (backend rejeita sem valor).
- **Com QR:** conforme a matriz — **dispensável** para o próprio destinatário; **opcional** para terceiro (persistir somente se informado).
- Conferência adicional em caso de suspeita (coletar documento quando pertinente).
- **Proteção do dado:** `DocumentoRetirante` é sensível (LGPD) — **acesso restrito** (consulta/exibição só onde o RBAC do módulo permitir, ex.: portaria na retirada e administração conforme política); **não** registrar o valor em logs de aplicação, filas de notificação nem em `EncomendaEvento`/auditoria que exponham conteúdo identificável; **retenção** conforme o histórico de encomendas (§12), respeitando obrigações legais e itens em preservação já previstos no job de limpeza.
- **Não há campo booleano de conferência:** valor preenchido em `DocumentoRetirante` indica documento apresentado e conferido; onde a matriz não exige documento e nenhum foi informado, considera-se ausência de conferência documental.
- Registrar em cada retirada: `MetodoValidacao`, `TipoRetirante`, `DocumentoRetirante` (obrigatório ou opcional conforme matriz e método), funcionário, data/hora.

---

## 4. Autorizações de terceiros

- **Pontual:** nome livre do autorizado (**sem** cadastro obrigatório de `Pessoa`); **seleção múltipla** de encomendas pendentes (uma linha `EncomendaAutorizacaoRetirada` por encomenda, lote atômico — `POST …/autorizacoes/pontuais`); **retirada parcial** permitida na portaria; autorização pontual **consumida** ao retirar a encomenda vinculada.
- **Permanente:** exige **Pessoa cadastrada**, identificada por `IdPessoaTerceiro`; a pessoa autorizada **não** precisa ser moradora da unidade; válida até **revogação** ou **data de término** quando informada.
- **Nenhuma** autorização concede acesso ao aplicativo nem cria `PessoaVinculo` automaticamente.
- **Retirada tradicional** (conferência na portaria, **sem** passaporte/QR) permanece disponível.
- **Sem QR:** autorização válida + identificação presencial (matriz §3).
- **Com passaporte/QR válido (Fase 6):** fluxo dedicado de validação + confirmação; autorização **permanente** independente da validade do passaporte; passaporte **opcional** para permanentes (detalhes em [`passaporte-digital-retirada-fase6.md`](planejamento/passaporte-digital-retirada-fase6.md)).
- Administração: morador (Angular `morador-encomenda-detalhe`, Flutter) e portaria (`guardaencomenda-autorizacoes-*`).
- **Revogação:** somente quem **criou** o registro; `DataRevogacao` persistida; revogação da autorização **impede** validação e uso de passaportes vinculados.
- **Backend:** `EncomendaAutorizacaoRetirada` + APIs implementadas; consultas de listagem filtram permanentes sem `IdPessoaTerceiro` com **expressão LINQ traduzível** (substituição de predicado não traduzível pelo EF em `EncomendaService`).

---

## 5. Passaporte de retirada (credencial única)

1. Morador seleciona uma, várias ou todas as pendentes.
2. Define validade: 2h, 6h, **24h (padrão)**, 48h.
3. Servidor gera credencial **`AC-XXXXXXXX`** (prefixo `AC-` + 8 dígitos CSPRNG), sem PII. Persistir apenas **hash**; índice único em `CredencialHash`; colisão rara → regenerar em transação.
4. **QR Code e digitação** representam a **mesma** string canônica `AC-XXXXXXXX` (implementado Fase 6).
5. **Portaria (Angular):** escanear o QR **preenche automaticamente** o campo do código e dispara **validação**; digitação manual permitida; em seguida identificar retirante → selecionar volumes → **confirmar** (confirmação explícita do porteiro; validação **não** conclui a retirada).

**Segurança:** persistir no banco apenas **hash** da credencial (não o valor em claro); cancelamento pelo morador; expiração automática; retirada parcial conforme §6.

**Limite de validação (aprovado):** contador por **porteiro autenticado** (`IdPessoa` do funcionário logado). Máximo **5 tentativas inválidas** em janela deslizante de **15 minutos** (QR e digitação manual passam pelo **mesmo** endpoint/regra no backend). Ao atingir o limite, **bloquear somente** a validação de passaportes **daquele porteiro** por **15 minutos** — sem afetar login, outros porteiros, o posto em si nem retiradas **presenciais sem QR**.

| Camada | Comportamento |
|--------|----------------|
| Backend | Rejeitar validação com código HTTP/mensagem de bloqueio; registrar tentativa inválida e evento de bloqueio (auditoria) |
| Angular | Após cada erro, informar tentativas restantes; **destaque** quando restarem **2** ou **1**; ao bloquear, mensagem explicativa + **tempo de espera** restante até liberar nova validação |

**Auditoria:** persistir tentativas inválidas e início/fim de bloqueio (porteiro, data/hora, origem QR ou manual, sem gravar credencial em claro).

**Rastreabilidade:** morador gerador, itens vinculados, datas, nome terceiro se aplicável, funcionário confirmador, método de validação; eventos de geração, cancelamento, expiração e utilização (total/parcial).

---

## 6. Retirada em lote

- Um passaporte pode agrupar várias `GuardaEncomenda`.
- Porteiro confirma volumes **efetivamente** entregues.
- **Parcial:** itens entregues → `Retirado`; demais permanecem pendentes no passaporte até entrega, cancelamento ou expiração.
- Impedir retirada duplicada (idempotência por item + situação encomenda).
- Leitura do QR **nunca** fecha a operação sozinha.

---

## 7. Modelo de dados (resumo)

**Ambiente de desenvolvimento:** não há registros de encomendas em produção. Permitida **reestruturação direta** da tabela/entidade `GuardaEncomenda` (novas colunas, remoção de campos legados do CRUD gerado) **sem** migração de dados nem compatibilidade retroativa com o formulário monolítico atual. Manter o **padrão do projeto:** scripts em `database/migrations/` e ferramentas em `AppCondominium.Tools`, alinhando [`MDs/md_appCondominium.json`](../MDs/md_appCondominium.json) quando o gerador for atualizado.

**`GuardaEncomenda` (estender ou redefinir):** `IdVinculoDestinatario`, `Situacao`, opcionais logísticos, retirada (`TipoRetirante`, `NomeRetirante`, `DocumentoRetirante` — obrigatório armazenado sem QR quando a matriz §3 exigir; dispensável/opcional com QR; presença indica conferência documental; dado sensível com acesso restrito e fora de logs, ver §3 e §12, `MetodoValidacao`, `IdAutorizacaoRetirada`, `IdPassaporteRetirada`, `IdPessoaFuncionarioRetirada`, data/hora retirada).

**Novas tabelas:**

- `EncomendaEvento` — append-only.
- `EncomendaAutorizacaoRetirada` — pontual/permanente; metadados de **criação** (ex.: `IdPessoa`/`IdVinculo` do concedente ou funcionário portaria, data/hora); situação ativa/revogada/usada; `DataRevogacao` quando aplicável; **sem** `IdPessoaResponsavelRevogacao` (revogação apenas pelo criador, validada na API).
- `EncomendaPassaporteRetirada` — `CredencialHash` (8 dígitos), validade, gerador, situação; **índice único** em `CredencialHash` para passaportes ativos (unicidade global).
- `EncomendaPassaporteValidacaoTentativa` (ou eventos em `EncomendaEvento`) — tentativas inválidas e bloqueios por porteiro, para auditoria e cálculo da janela 15 min.
- `EncomendaSequenciaCodigo` (ou equivalente) — controle `ENC-AAAA-NNNNNN` por `IdCondominio` + ano, com lock transacional.
- Configuração de **retenção** estendida em `ConfiguracaoCondominio` (ou tabela filha) — ver §12.
- `EncomendaPassaporteItem` — vínculo passaporte ↔ encomenda (Pendente/Retirado).

Não duplicar `PessoaPreferenciaNotificacao`. Log de envio reutiliza fila/e-mail existente.

---

## 8. API, permissões e UX (resumo)

**Isolamento e RBAC**

- **Multi-tenant:** todas as consultas e mutações filtradas por `ICondominioContext` / condomínio ativo (padrão existente em repositórios gerados).
- **Portaria:** `PermissionResource("GUARDAENCOMENDA")` — receber, retirar, validar passaporte, registrar autorizações na portaria, listar pendentes do **condomínio ativo**; validar vínculo ativo do colaborador (`IdPessoaEntrada`) conforme RN01.
- **Morador:** `EncomendaMoradorController` — **sem** `GUARDAENCOMENDA`; escopo restrito a encomendas cujo destinatário é vínculo do usuário nas unidades autorizadas pelo JWT; operações de passaporte e autorizações **somente** como concedente; proibir acesso por `IdGuardaEncomenda` de outro morador/condomínio.
- **Validação de vínculos:** destinatário morador ativo na unidade; retirada manual valida autorização do concedente e unidade; passaporte gerado apenas pelo morador dono das encomendas selecionadas.
- **Autorizações:** criar/listar conforme escopo morador ou portaria; **revogar** somente se o chamador for o mesmo agente registrado na criação; retorno de erro se outro usuário tentar revogar.
- **Retirada manual:** backend exige `DocumentoRetirante` nas linhas da matriz §3 que marcam documento obrigatório; rejeitar confirmação sem documento nesses casos.

**Superfícies**

- **Padrão:** `EncomendaNegocioController` + `EncomendaMoradorController` (como `PessoaVinculoNegocioController`).
- **Angular:** pendentes, receber, retirar (QR e manual), autorizações, histórico/comprovante — `hug-estilo-AppCondominium.mdc`.
- **Flutter (Fase 5):** encomendas, QR, share nativo, **gerenciamento de autorizações pelo morador** — `hug-estilo-mobile.mdc`.

---

## 9. Fases de implementação

**Legenda de status (§14):** ✅ implementado e verificado no código · 🟡 implementado, aguardando homologação · 🔶 ajuste solicitado, implementação não confirmada · ⏳ pendente.

1. **Modelo, regras e API de negócio** — ✅ `EncomendaService`, migrations, `ENC-AAAA-NNNNNN`, receber/retirar manual, eventos, autorizações pontuais (lote) e permanentes (`IdPessoaTerceiro`), testes de tenant/vínculos/concorrência de código.  
   **Aceite (preservado):** conforme itens originais; homologação MySQL transacional além dos testes InMemory compartilhada com Fase 6 (§14.7).

2. **Angular operacional (portaria)** — ✅ lista, receber, retirar manual, autorizações, validar/confirmar passaporte (`guardaencomenda-passaporte-validar`).  
   **Aceite (preservado):** RBAC, tenant, matriz §3, revogação pelo criador.

3. **E-mail ao destinatário (preferências)** — ✅ outbox + worker; 🟡 homologação operacional em ambiente real.

4. **Push FCM** — ✅ conforme **§9.4**; 🟡 homologação Android/iOS ponta a ponta e pendências de produto na tabela §9.4.

5. **Flutter morador** — ✅ listagem (pendentes/retiradas, contadores, filtros), cards expansíveis, autorizações, push/deep link, passaporte Fase 6, temas claro/escuro. Expansão única por card e rolagem ao abrir notificação — **verificado no código** (`encomendas_list_page.dart`).

6. **Passaporte digital** — ✅ credencial `AC-XXXXXXXX`, hash, validade 2/6/24/48h, sessão 10 min, rate limit, parcial, Flutter share, Angular câmera+digitação. Detalhamento: [`passaporte-digital-retirada-fase6.md`](planejamento/passaporte-digital-retirada-fase6.md). 🟡 **11** testes automatizados aprovados; homologação E2E e concorrência **MySQL** pendentes.

7. **Lembretes, reenvio, limpeza automática** (§12) — ⏳ **pendente** (configuração de retenção existe; job de limpeza não implementado).

### 9.4 Fase 4 — Notificações Push (FCM)

**Objetivo:** avisar o **destinatário** morador no app Flutter quando uma encomenda for **recebida** ou **retirada**, respeitando `PessoaPreferenciaNotificacao` (`AtivoPush` / tipos `ENCOMENDA_RECEBIDA` e `ENCOMENDA_RETIRADA`), **sem atrasar** recebimento ou retirada na portaria e **sem regressão** do canal e-mail (Fase 3).

**Pré-requisitos:** Fases 1 e 3 implementadas; projeto Firebase e credenciais conforme §10; levantamento SCO (§13) recomendado antes da codificação do sender.

**Fora do escopo desta fase:** QR/passaporte (Fase 6); lista completa e autorizações no Flutter (Fase 5); lembretes e reenvio (Fase 7); push no Angular.

#### Reaproveitamento

| Já existe | Uso |
|-----------|-----|
| `NotificacaoTipoCatalogo` + `IPreferenciaNotificacaoService.CanalAtivoAsync(..., Push)` | Gate por pessoa e tipo |
| `EncomendaService` — registro na transação de receber/retirar | Acoplar outbox push no mesmo `SaveChanges` que `EncomendaNotificacaoEmail` |
| `EncomendaNotificacaoService` + `EmailQueueWorker` | Extrair resolução comum (destinatário, tenant, `IdPessoa`, unidade, `CodigoEncomenda`); worker processa push **após** commit |
| `EncomendaMoradorController` `GET {id}` | Tela mínima de detalhe |
| Flutter: auth JWT, `TokenStorage`, troca de condomínio, UI de preferências | Registro FCM, handlers e deep link |

**Não existe hoje:** `FirebaseAdmin` na API; tabelas de dispositivo/outbox push; inicialização Firebase no Flutter (`main.dart`).

#### Modelo de dados (incremento Fase 4)

- **`PessoaDispositivoPush`** — vínculo **instalação ↔ usuário atual** (`IdPessoa` + `InstalacaoId` UUID estável no app); `FcmToken`, `Plataforma` (Android/iOS), `Situacao` (Ativo/Inativo), datas de registro/atualização. **Uma instalação ativa pertence a um único `IdPessoa`**; troca de conta na mesma instalação **reassocia** o registro (e desvincula tokens antigos do usuário anterior quando aplicável).
- **`EncomendaNotificacaoPush`** — outbox por evento, idempotência `UNIQUE (IdGuardaEncomenda, CodigoTipo)`; `IdCondominio`, `Situacao` agregada (`PendenteEnvio`, `Parcial`, `Concluido`, `Ignorado`); **sem** corpo sensível nem referência à fila de e-mail.
- **`EncomendaNotificacaoPushDispositivo`** — **um registro por** `(IdEncomendaNotificacaoPush, IdPessoaDispositivoPush)`; `Situacao` (`Pendente`, `AceitoFcm`, `Falha`, `Ignorado`); `FcmMessageId` / resposta da API quando aceito; `CodigoErro`, `DataUltimaTentativa`. Permite **reprocessar só dispositivos pendentes ou com falha** sem reenviar aos que já têm `AceitoFcm`.

Não alterar `PessoaPreferenciaNotificacao` nem `EncomendaNotificacaoEmail`.

#### Backend

- Pacote **FirebaseAdmin**; JSON de conta de serviço via AWS Secrets Manager / variável de deploy (§10) — **fora do repositório**.
- Na transação de receber/retirar: registrar **`EncomendaNotificacaoPush`** em `PendenteEnvio` (mesmo padrão de não bloquear que o e-mail).
- Worker (mesmo host do `EmailQueueWorker`, passo adicional): para cada outbox pendente/parcial — validar tenant e que o destinatário é o `IdPessoa` do vínculo; se push inativo ou sem dispositivos ativos → `Ignorado`; senão criar linhas `EncomendaNotificacaoPushDispositivo` para cada `PessoaDispositivoPush` ativo do destinatário e enviar.
- **Mensagem FCM:** bloco **`notification`** (título/corpo genéricos, sem documento/foto/rastreio/nome de terceiro) **+** bloco **`data`** (`codigoTipo`, `idCondominio`, `idGuardaEncomenda`, opcional `codigoEncomenda` para exibição). `collapse_key` ou `thread-id` por encomenda+tipo para reduzir duplicata no sistema.
- **Aceitação FCM vs entrega no aparelho:** marcar `AceitoFcm` quando a API do Firebase **aceitar** a mensagem (retorno de sucesso / `messageId`); **não** tratar isso como prova de exibição no dispositivo (sem confirmação de entrega OS nesta fase).
- Tokens inválidos/unregistered: desativar `PessoaDispositivoPush`; não repetir envio a esse token na mesma outbox.
- APIs **`PUT` / `DELETE` `/api/conta/dispositivo-push`** (JWT): registrar/atualizar token após login; **logout** do app remove vínculo (best-effort).

#### Flutter (Android + iOS)

- Configurar Firebase (`google-services.json`, `GoogleService-Info.plist`, APNs no console, permissões `POST_NOTIFICATIONS` Android 13+).
- **`InstalacaoId`:** persistir em secure storage; sobrevive a troca de condomínio; nova instalação → novo id (reinstalação limpa gera novo registro).
- **Ciclo de vida do vínculo:** após autenticação → `PUT` dispositivo; `onTokenRefresh` → `PUT`; **logout** → `DELETE` + `deleteToken` FCM; **login com outro usuário** na mesma instalação → `PUT` substituindo `IdPessoa` no servidor.
- **Exibição:** em **background/terminated**, confiar no **`notification`** do FCM (com `data` para roteamento ao tocar). Em **foreground**, interceptar `onMessage` e exibir **somente** feedback in-app (banner/SnackBar ou notificação local controlada) — **não** duplicar a notificação de sistema que o SO poderia mostrar (configuração por plataforma: ex. priorizar `data` + handler no Android quando necessário; no iOS respeitar `willPresent` / não reexibir notification já tratada).
- **Navegação ao tocar:** payload `data` → fila de deep link; se JWT ausente/expirado → login e retomar; se `idCondominio` ≠ sessão ativa → **trocar condomínio** via API existente e só então abrir **tela mínima de detalhe** (`GET /api/morador/encomendas/{id}`). Lista, QR e autorizações permanecem Fase 5.

```mermaid
sequenceDiagram
  participant Portaria as Angular_Portaria
  participant API as EncomendaService
  participant DB as MySQL
  participant Worker as NotificacaoWorker
  participant FCM as Firebase
  participant App as Flutter

  Portaria->>API: Receber_ou_Retirar
  API->>DB: Encomenda_outbox_email_e_push
  API-->>Portaria: OK_imediato
  Worker->>DB: Push_pendentes_por_dispositivo
  Worker->>FCM: notification_plus_data
  FCM-->>Worker: messageId_ou_erro
  Worker->>DB: AceitoFcm_ou_Falha_por_dispositivo
  FCM->>App: Exibir_ou_onMessage_foreground
  App->>API: Detalhe_morador_apos_auth
```

#### Separação de canais

E-mail e push são **outboxes independentes** com a mesma chave lógica `(IdGuardaEncomenda, CodigoTipo)`. Falha em um canal **não** altera o outro nem reverte a encomenda.

#### Critérios de aceite (Fase 4)

- Push de teste em **Android e iOS** para recebida e retirada; **somente destinatário**; `AtivoPush` respeitado.
- Recebimento/retirada na portaria **não esperam** FCM.
- Reprocessamento **não reenvia** a dispositivos em `AceitoFcm`.
- Troca de conta, logout e token inválido não deixam push para usuário errado.
- Toque na notificação abre detalhe com **autenticação e condomínio corretos**.
- E-mail (Fase 3) permanece íntegro.
- Credenciais Firebase fora do repo e da UI web.

#### Síntese

1. **Reutilizar:** preferências, orquestração Fase 3, worker assíncrono, API morador, auth mobile.  
2. **Criar:** `PessoaDispositivoPush`, outbox push + envio por dispositivo, `FirebaseAdmin`, endpoints conta, Firebase nos apps, handlers e detalhe mínimo.  
3. **Fluxo:** transação registra outbox → worker envia por dispositivo → FCM notification+data → app roteia com auth/tenant.  
4. **Dependências:** projeto Firebase AppCondominium, APNs, secrets AWS, artefatos Gradle/Xcode.  
5. **Pendências de produto/infra:** ver tabela abaixo.

| Decisão | Proposta | Status |
|---------|----------|--------|
| Worker dedicado só push | Estender ciclo do worker de notificações existente | Aprovado no planejamento |
| Confirmar entrega no aparelho | Não no MVP; só aceitação FCM | Aprovado |
| Padrões SCO | Portar após levantamento §13 | Pendente levantamento |
| Textos fixos notification (pt-BR) | Definir cópia curta por `codigoTipo` | Pendente copy |
| Canal Android de notificação (importância/som) | Alinhar à política do condomínio / padrão app | Pendente UX |

---

## 10. Notificações Push (decisão aprovada)

Decisões **estratégicas** (detalhamento operacional: **§9.4**).

- **Projeto Firebase exclusivo** AppCondominium (não compartilhar projeto/credenciais com SCO de forma indiscriminada).
- **Android e iOS desde o lançamento** do módulo push (FCM + **APNs** no console Firebase).
- **Backend:** `FirebaseAdmin` + registro de dispositivo (ver §9.4); credenciais em **AWS** (Secrets Manager/Parameter Store ou padrão de deploy) — **sem** tela Angular para Firebase.
- **SCO:** analisar `ControleOcorrencias` e portar padrões compatíveis (§13).
- **Preferências:** `PessoaPreferenciaNotificacao` (`AtivoPush` / `AtivoEmail`) — sem nova tabela de preferências.

---

## 11. Código operacional da encomenda (decisão aprovada)

| Regra | Especificação |
|--------|----------------|
| Formato | `ENC-AAAA-NNNNNN` (ex.: `ENC-2026-000001`) |
| Geração | Automática no recebimento; **sequencial por condomínio e ano** |
| Ano civil | Reinício da sequência a cada ano (`AAAA`) |
| Unicidade | Não reutilizar códigos; garantir em **operações simultâneas** (transação/lock por `IdCondominio` + ano) |
| Expansão | Após `NNNNNN`, ampliar largura numérica (7+ dígitos) sem mudar o prefixo `ENC-` |
| PK interna | `IdGuardaEncomenda` permanece identificador técnico; `CodigoEncomenda` é o código exibido na portaria e apps |

**Aceite Fase 1 (código encomenda):** dois recebimentos concorrentes no mesmo condomínio não geram `CodigoEncomenda` duplicado.

---

## 12. Retenção de dados (decisão aprovada)

**UI:** aba em **Configurações do Condomínio → Retenção de Dados** (`cad-*` / [`hug-estilo-AppCondominium.mdc`](../.cursor/rules/hug-estilo-AppCondominium.mdc)).

| Campo | Opções | Padrão sugerido |
|--------|--------|-----------------|
| Retenção do histórico de encomendas | N meses ou **indeterminado** | **24 meses** |
| Retenção das fotografias (S3) | N meses ou **indeterminado** | **3 meses** |

- Configuração **por condomínio**; permissão administrativa; **auditoria** de alterações (evento/quem/quando).
- **Job de limpeza (Fase 7):** processo automático periódico que aplica os prazos configurados — purga ou anonimiza histórico elegível (incluindo `DocumentoRetirante` junto ao registro da encomenda) e remove objetos de foto no S3 quando vencidos; **não** purgar encomendas **pendentes** nem itens em investigação/preservação legal; registrar execução em auditoria.
- **Indeterminado:** reter até política futura ou obrigação legal; documentar base LGPD na tela (texto orientativo, não jurídico).

Relaciona-se à Fase 7 e a políticas já citadas em [`AppCondominium/docs/avaliacao-funcionalidades-condominio.md`](../AppCondominium/docs/avaliacao-funcionalidades-condominio.md) (CAT-024).

---

## 13. Pendências residuais

| Tema | Nota |
|------|------|
| Levantamento SCO | Ainda útil para alinhar padrões operacionais de FCM (Fase 4 já codificada) |
| Homologação Fases 4–6 | Push/dispositivo, passaporte ponta a ponta, concorrência transacional MySQL — §14.7 |
| Local obrigatório | Decisão registrada; alinhar validação UI + API — §2 |
| Padronização títulos Angular morador | §14.2 |
| Fase 7 | Job de limpeza — §12 |

**Fora do MVP:** API WhatsApp; etiqueta impressa na recepção.

---

## 14. Registro consolidado (Fases 1–6, 2026-11-20)

Documentação de **estado atual** (não replanejamento). Arquitetura **Pessoas/Vínculos** e multi-tenant preservadas.

### 14.1 Backend / API (referência real)

| Área | Endpoints principais |
|------|---------------------|
| Portaria `api/encomenda` | `GET pendentes`, `POST receber`, `POST {id}/retirar-manual`, `GET/POST autorizacoes`, `POST passaportes/validar`, `POST passaportes/confirmar-retirada` |
| Morador `api/morador/encomendas` | `GET`, `GET {id}`, `GET contagens`, `GET/POST autorizacoes`, `GET autorizacoes/{id}`, `PUT autorizacoes/pontuais`, `PUT autorizacoes/{id}/permanente`, `POST autorizacoes/pontuais`, `POST autorizacoes/{id}/revogar`, `GET passaportes/ativos`, `POST passaportes`, `POST passaportes/{id}/reemitir`, `POST passaportes/{id}/cancelar` |
| Conta | `PUT/DELETE /api/conta/dispositivo-push` (Fase 4) |

Correção registrada: filtros de autorização em `EncomendaService` (`ListarAutorizacoesMoradorAsync` / portaria) com LINQ **traduzível** para SQL (permanentes exigem `IdPessoaTerceiro > 0`).

### 14.2 Angular — UX morador (`morador-encomenda-detalhe`)

| Tópico | Status |
|--------|--------|
| Dados da encomenda compactos (código, recebimento, situação, transportadora, rastreio, local), somente leitura, layout hug | ✅ |
| Autorizar retirada **recolhível** | ✅ |
| Cards Pontual/Permanente; seleção múltipla; lista com rolagem interna (~5 itens); seleção preservada na rolagem | ✅ |
| Contador `N de M`, barra proporcional, mensagem de restantes | ✅ |
| Pontual: nome do autorizado obrigatório | ✅ |
| Permanente: combo com pesquisa (mín. 3 caracteres), paginação, “Pesquisando pessoas…”, debounce e proteção contra respostas obsoletas; `IdPessoaTerceiro` | ✅ |
| Validade “Sem data de término” / “Por período”; data de término sempre visível; validação só em “Por período”; correção borda duplicada em datas | ✅ |
| Títulos internos “Dados da encomenda” e “Autorizar retirada” alinhados a Concorrência/Oferta (ícone + `cad-secao__titulo` **e** subtítulo `cad-secao__texto` como nos cadastros de referência) | 🔶 **ajuste solicitado** — hoje sem `cad-secao__texto` auxiliar em “Dados da encomenda” |

Estilo: `hug-estilo-AppCondominium.mdc`.

### 14.3 Angular — portaria

Recebimento e baixa; consulta/validação de autorizações; retirada tradicional; validação **QR** (câmera quando suportada) e **digitação** `AC-XXXXXXXX`; seleção para retirada parcial; sessão de validação ligada ao porteiro e condomínio; conferência de identidade — ✅ implementado.

### 14.4 Flutter — morador (`mobile/lib/features/encomendas/`)

Listagem, contadores, filtros, cards expansíveis, autorizações, passaporte (QR, código, validade, share, reemissão, cancelamento), notificações com abertura direta da encomenda, **um card expandido por vez** (substitui ao abrir outra notificação), rolagem automática, temas claro/escuro — ✅ verificado no código.

### 14.5 Fase 6 — passaporte (síntese)

Credencial **`AC-XXXXXXXX`** (8 dígitos); QR e dígitos = mesma credencial; **hash** no banco; validade 2/6/24/48h; reemissão invalida anterior; sessão **10 min**, uso único; rate limit **5/15 min** por porteiro; parcial e anti-reutilização; permanentes independentes do TTL do passaporte; revogação bloqueia passaporte. Ver documento dedicado e testes `EncomendaPassaporteServiceTests` (**11** casos, **0** reprovados — emissão, reemissão, sessão, tenant, parcial, permanente, rate limit, concorrência em **EF InMemory**).

**Banco:** migration Fase 6 executada no RDS MySQL (`condominium`) — tabelas `EncomendaPassaporteRetirada`, `EncomendaPassaporteItem`, `EncomendaPassaporteValidacaoSessao`, FK `GuardaEncomenda.IdPassaporteRetirada`, dicionário atualizado.

### 14.6 Testes automatizados (Fase 6)

Cobertura conforme §14.5; comportamento transacional sob **MySQL** ainda requer homologação; **testes funcionais E2E** (portaria + apps) **pendentes de confirmação**.

### 14.7 Homologação em aberto (reais)

- Push FCM e deep link em dispositivos reais (Android/iOS); cópias notification e canal Android (tabela §9.4).
- Passaporte: fluxo completo portaria ↔ morador em ambiente integrado.
- Concorrência/locks: validar em MySQL (não só InMemory).
- Recebimento: **local de armazenamento obrigatório** ponta a ponta.
- E2E retirada manual + autorizações + parcial.
- Padronização visual dos títulos das seções no detalhe morador Angular (§14.2).

---

## 15. Referências

- [`docs/planejamento/modulo-banners-app.md`](planejamento/modulo-banners-app.md) — formato de planejamento  
- [`docs/planejamento/passaporte-digital-retirada-fase6.md`](planejamento/passaporte-digital-retirada-fase6.md) — Fase 6 consolidada  
- [`MDs/md_appCondominium.json`](../MDs/md_appCondominium.json) — RN `GuardaEncomenda` e entidades passaporte  
- Plano Cursor: `revisão_encomendas_inteligentes_4dd4ec31.plan.md`