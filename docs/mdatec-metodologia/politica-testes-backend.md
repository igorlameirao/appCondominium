# Política de testes backend — AppCondominium (MDATEC)

Diferenciar: **compilação**, **testes automatizados**, **execução contra ambiente real** e **homologação funcional** do utilizador.

## Tier A — CI / sempre

- Testes unitários e integração **InMemory** / SQLite em memória.
- Obrigatório em pré-entrega técnica (**T**) quando o escopo incluir `WebApi/`.
- `dotnet test` sem filtro deve passar Tier A; falha bloqueia declaração “testes OK”.

## Tier B — MySQL real

- Trait `Category=MySqlIntegration` (ex.: `ChamadoEmailIntegracaoMySqlTests`).
- Variável: `APP_TEST_MYSQL_CONNECTION`.
- **Omitido:** sem variável ou conexão indisponível → teste deve aparecer como **Skipped** no resultado xUnit, **nunca** Passed silencioso.
- **Executado:** com variável e conexão OK — obrigatório para defeitos de SQL, collation, persistência Pomelo.
- Na entrega: declarar `testes_tier_b: executado|omitido|falhou` (qualidade agent / orquestrador).

## Tier C — Homologação funcional (F)

- Aceite de negócio pelo utilizador.
- Exige API/processo **em execução** coerente com o build testado; após alteração backend relevante, documentar `dotnet build` e reinício da API antes de pedir F.
- Build OK ou Tier A **não** substituem F.

## InMemory — limites conhecidos

- Não reproduz collations/joins MySQL específicos (documentado em testes de fila Chamados).
- Não usar aprovação Tier A como prova de comportamento Tier B.