-- Credencial criptografada (AES-256-GCM no app) para recuperação pelo morador; hash permanece para validação.
-- Homologação: passaportes emitidos antes desta coluna não têm recuperação — reemitir se necessário.
-- Opcional (somente teste antigo): invalidar passaporte/sessões de teste antes da migração em produção homolog.

ALTER TABLE `EncomendaPassaporteRetirada`
  ADD COLUMN `CredencialCriptografada` VARCHAR(512) NULL
  COMMENT 'Credencial AC-XXXXXXXX cifrada (enc-pass-v1.*)' AFTER `CredencialHash`;