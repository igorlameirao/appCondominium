# FCM silencioso — fila em memória (AppSync)

O despacho `BANNERS_ATUALIZADOS` usa `AppSyncFcmDispatchQueue` (channel in-process) + `AppSyncFcmDispatchHostedService`.

## Limitação

Se o processo da API encerrar ou reiniciar **antes** de consumir itens enfileirados, esses envios FCM **não são recuperados** (não há outbox persistente para sync silencioso na V1).

## Recuperação

- Revisão incremental em `CondominioAppSyncRevision` (consulta `GET /api/app-banner/ativos`).
- `AppBannerManutencaoWorker` (vigência) incrementa revisão e reenfileira sync.
- App Flutter: contingência de 15 minutos com Home ativa; abertura; troca de contexto; evento pendente ao voltar à Home.