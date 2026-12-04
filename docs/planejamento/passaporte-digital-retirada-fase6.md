# Fase 6 — Passaporte Digital de Retirada

**Projeto:** AppCondominium  
**Status:** **Implementado** no código (backend, Angular portaria, Flutter morador) — consolidado 2026-11-20. **Homologação** operacional (E2E integrado, concorrência MySQL) em aberto (§10).  
**Última revisão:** 2026-11-20 (pós-implementação e testes automatizados)

**Referência:** [`docs/planejamento-encomendas-inteligentes.md`](../planejamento-encomendas-inteligentes.md) (Fases 1–5 entregues; §§3–6 e rate limit). O passaporte **complementa** autorizações; **não** substitui retirada tradicional nem torna QR obrigatório.

---

## 1. Objetivo

Oferecer **QR Code e código numérico** (mesma credencial opaca `AC-XXXXXXXX`) para agilizar retiradas, com compartilhamento no app morador e **validação + confirmação** na portaria, preservando retirada tradicional, autorizações pontuais/permanentes e isolamento multi-tenant.

---

## 2. Diagnóstico — reaproveitamento

| Camada | Existe | Uso Fase 6 |
|--------|--------|------------|
| `EncomendaService` — núcleo de retirada manual e autorizações | Sim | `EncomendaPassaporteService` confirma retirada pelo mesmo núcleo com `MetodoValidacao=QrCode` |
| `EncomendaAutorizacaoRetirada` (pontual por encomenda; permanente com `IdPessoaTerceiro`) | Sim | Escopo do passaporte — sem mudança de modelo de autorização |
| `EncomendaMoradorController` / `EncomendaNegocioController` | Sim | Emitir/reemitir/cancelar (morador) + validar/confirmar (portaria) — rotas conforme §6 |
| `GuardaEncomenda.IdPassaporteRetirada`, `MetodoValidacaoCodigos.QrCode` | Sim | Preenchido na confirmação |
| Angular `guardaencomenda-passaporte-validar`, Flutter `encomenda_passaporte_page.dart` | Sim | Leitor câmera + digitação; QR, share, reemissão, cancelamento |
| `EncomendaEvento`, notificações, RBAC `GUARDAENCOMENDA` | Sim | Auditoria e permissões |
| `EncomendaPassaporteRetirada`, `EncomendaPassaporteItem`, `EncomendaPassaporteValidacaoSessao` | Sim | Migration aplicada no RDS — §9 |

**Lacunas restantes (homologação, não código):** fluxos E2E integrados; comportamento transacional sob carga em **MySQL** (testes de concorrência usam EF InMemory).

---

## 3. Decisões aprovadas

| # | Decisão | Implementação |
|---|---------|-----------------|
| A1 | Autorização **permanente** independente do passaporte; QR **opcional**; revogação/expiração da **autorização** invalida passaportes vinculados | ✅ `EncomendaPassaporteService` |
| A2 | Credencial **`AC-XXXXXXXX`**; hash; unicidade ativa; rate limit **5 inválidas / 15 min** por porteiro | ✅ `EncomendaPassaporteCredencialUtil`, validação portaria |
| A3 | Pontual — retirada **parcial** sem invalidar passaporte enquanto houver itens elegíveis | ✅ itens `Elegivel`/`Retirado`/`Inelegivel` |
| A5 | Emissão em **Minhas encomendas** sem autorização prévia — `TipoVinculoPassaporteCodigos.EncomendasMorador` (2); não cria `EncomendaAutorizacaoRetirada` | ✅ Angular morador + `EmitirPassaporteRetiradaRequest.IdsGuardaEncomenda` |
| A4 | Sessão de validação **TTL 10 min**, porteiro + condomínio, **uso único**; confirmar exige `sessaoValidacao` | ✅ `EncomendaPassaporteValidacaoSessao` |
| A5 | **Reemissão** invalida credencial anterior | ✅ `Substituído` / nova emissão |
| A6 | Um passaporte ativo por lote lógico pontual (uma auth por encomenda) | ✅ |
| A7 | Somente **morador** emite/reemite/cancela/compartilha; portaria valida e confirma | ✅ controllers |
| A8 | Validade **2, 6, 24 (padrão), 48** horas | ✅ |
| A9 | Retirada tradicional e demais fluxos preservados | ✅ `retirar-manual` inalterado |

---

## 4. Autorização vs passaporte

```mermaid
flowchart LR
  subgraph morador [Morador]
    Auth[Autorizacao pontual ou permanente]
    Emit[Emitir passaporte opcional]
  end
  subgraph portaria [Portaria]
    Manual[Retirada sem QR]
    Val[Validar credencial]
    Conf[Confirmar com sessao]
  end
  Auth --> Emit
  Emit --> Val
  Val -->|SessaoValidacao| Conf
  Manual --> Baixa[Nucleo retirada]
  Conf --> Baixa
```

- **Pontual:** passaporte referencia N autorizações ativas (mesmo concedente + terceiro); itens = encomendas pendentes elegíveis na emissão; confirmação revalida cada auth/encomenda.
- **Permanente:** passaporte opcional ligado a uma `IdAutorizacaoRetirada`; na validação, encomendas **pendentes** do concedente; auth **não** é marcada `Usada` na retirada.

---

## 5. Modelo de dados (incremento)

Implementado conforme planejamento original:

- **`EncomendaPassaporteRetirada`** — `CredencialHash`, validade, situação, vínculo pontual/permanente, `IdPassaporteSubstituido`.
- **`EncomendaPassaporteItem`** — passaporte ↔ encomenda ↔ autorização; `SituacaoItem`.
- **`EncomendaPassaporteValidacaoSessao`** — `TokenHash`, TTL 10 min, porteiro, condomínio, consumo único.

Tentativas inválidas e bloqueios de rate limit tratados no serviço (eventos/auditoria — sem tabela `EncomendaPassaporteValidacaoTentativa` separada).

Índice **único** em `CredencialHash` ativo.

---

## 6. API (resumo — implementação real)

**Morador** — `api/morador/encomendas`:

| Método | Rota | Status |
|--------|------|--------|
| POST | `passaportes` | ✅ |
| POST | `passaportes/{id}/reemitir` | ✅ |
| POST | `passaportes/{id}/cancelar` | ✅ |
| GET | `passaportes/ativos` | ✅ |

**Portaria** — `api/encomenda`:

| Método | Rota | Status |
|--------|------|--------|
| POST | `passaportes/validar` | ✅ |
| POST | `passaportes/confirmar-retirada` | ✅ |

Inalterados: `retirar-manual`, CRUD autorizações, listagens pendentes.

---

## 7. UX

| Superfície | Entregue |
|------------|----------|
| **Flutter** | Tela passaporte: QR + `AC-XXXXXXXX`, validade, `share_plus`, reemitir/cancelar; temas claro/escuro | ✅ |
| **Angular** | Fluxo validar (câmera quando suportada + digitação manual) → preview → conferência/seleção parcial → confirmar com sessão (10 min) | ✅ |
| Payload QR/digitação | Exatamente `AC-XXXXXXXX` | ✅ |

---

## 8. Implementação (ordem planejada — status)

| # | Item | Status |
|---|------|--------|
| 1 | Migration + entidades + `EncomendaPassaporteService` | ✅ |
| 2 | Sessão + `validar` / `confirmar-retirada` + núcleo retirada | ✅ |
| 3 | Matriz documento §3 no ramo QR | ✅ |
| 4 | Angular validar/confirmar | ✅ |
| 5 | Flutter emitir/compartilhar | ✅ |
| 6 | Testes automatizados | ✅ 11 aprovados, 0 reprovados — §10 |

**Fora de escopo (inalterado):** API WhatsApp; app para terceiro; obrigatoriedade de QR.

---

## 9. Banco de dados e dicionário

**Script:** `database/migrations/20261120_encomendas_passaporte_retirada_fase6.sql`

**Status:** **executado** no RDS MySQL, schema **`condominium`**, com confirmação das tabelas:

- `EncomendaPassaporteRetirada`
- `EncomendaPassaporteItem`
- `EncomendaPassaporteValidacaoSessao`

Inclui FK `GuardaEncomenda.IdPassaporteRetirada` e atualização de [`MDs/md_appCondominium.json`](../../MDs/md_appCondominium.json) (entidades e RN do passaporte).

---

## 10. Testes e homologação

### Testes automatizados (`EncomendaPassaporteServiceTests`)

- **11** testes — **todos aprovados**, **zero** reprovados.
- Cobertura: emissão, reemissão, sessão (TTL/consumo), tenant, retirada parcial pontual, independência de autorização permanente, rate limit, concorrência.
- **Concorrência:** exercitada com **EF InMemory**; comportamento transacional equivalente no **MySQL** ainda requer homologação em ambiente integrado.

### Homologação pendente (real)

- Cenários **funcionais ponta a ponta** (morador emite → portaria valida → confirma parcial/total).
- Rate limit e sessão com múltiplos porteiros em produção/homologação.
- Leitura QR em dispositivos/navegadores alvo da portaria.
- Concorrência de emissão/confirmação contra RDS.

---

## 11. Referências

- [`docs/planejamento-encomendas-inteligentes.md`](../planejamento-encomendas-inteligentes.md) — §14.5 e status das fases  
- [`docs/planejamento/modulo-banners-app.md`](modulo-banners-app.md) — formato de planejamento  
- `WebApi/AppCondominium.Infrastructure/Services/EncomendaPassaporteService.cs`  
- `WebApi/AppCondominium.API.Tests/EncomendaPassaporteServiceTests.cs`  
- `frontend/src/app/features/guardaencomenda/guardaencomenda-passaporte-validar.component.ts`  
- `mobile/lib/features/encomendas/presentation/encomenda_passaporte_page.dart`