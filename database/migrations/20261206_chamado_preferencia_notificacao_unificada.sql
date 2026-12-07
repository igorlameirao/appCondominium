-- Consolida as 9 preferências de Chamados em CHAMADO_ATUALIZACOES.
-- Por canal: OR dos valores efetivos (registro ou padrão=ativo quando o código legado não existe).
-- Se houver menos de 9 códigos legados gravados, o canal unificado fica ativo (há padrão ativo implícito).
-- Não sobrescreve CHAMADO_ATUALIZACOES já existente.
-- A API também consolida sob demanda em Listar/Salvar/CanalAtivo (fonte de verdade em runtime).
USE condominium;

INSERT INTO `PessoaPreferenciaNotificacao` (
  `IdPessoa`,
  `CodigoTipo`,
  `AtivoPush`,
  `AtivoEmail`,
  `DataAtualizacao`
)
SELECT
  l.`IdPessoa`,
  'CHAMADO_ATUALIZACOES',
  CASE WHEN COUNT(*) < 9 THEN 1 ELSE MAX(l.`AtivoPush`) END,
  CASE WHEN COUNT(*) < 9 THEN 1 ELSE MAX(l.`AtivoEmail`) END,
  UTC_TIMESTAMP(6)
FROM `PessoaPreferenciaNotificacao` l
WHERE l.`CodigoTipo` IN (
  'CHAMADO_NOVO',
  'CHAMADO_RECEBIMENTO_CONFIRMADO',
  'CHAMADO_ATUALIZACAO_ADMIN',
  'CHAMADO_SITUACAO_ALTERADA',
  'CHAMADO_COMPLEMENTO_AUTOR',
  'CHAMADO_FINALIZADO',
  'CHAMADO_REABERTURA_SOLICITADA',
  'CHAMADO_REABERTURA_DECISAO',
  'CHAMADO_CANCELADO'
)
  AND NOT EXISTS (
    SELECT 1
    FROM `PessoaPreferenciaNotificacao` u
    WHERE u.`IdPessoa` = l.`IdPessoa`
      AND u.`CodigoTipo` = 'CHAMADO_ATUALIZACOES'
  )
GROUP BY l.`IdPessoa`;

DELETE FROM `PessoaPreferenciaNotificacao`
WHERE `CodigoTipo` IN (
  'CHAMADO_NOVO',
  'CHAMADO_RECEBIMENTO_CONFIRMADO',
  'CHAMADO_ATUALIZACAO_ADMIN',
  'CHAMADO_SITUACAO_ALTERADA',
  'CHAMADO_COMPLEMENTO_AUTOR',
  'CHAMADO_FINALIZADO',
  'CHAMADO_REABERTURA_SOLICITADA',
  'CHAMADO_REABERTURA_DECISAO',
  'CHAMADO_CANCELADO'
);
