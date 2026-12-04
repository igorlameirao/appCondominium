-- Fase 3 — idempotência e rastreio de e-mails de encomenda (ENCOMENDA_RECEBIDA / ENCOMENDA_RETIRADA)

CREATE TABLE IF NOT EXISTS EncomendaNotificacaoEmail (
    IdEncomendaNotificacaoEmail BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    IdCondominio INT UNSIGNED NOT NULL,
    IdGuardaEncomenda BIGINT UNSIGNED NOT NULL,
    CodigoTipo VARCHAR(60) NOT NULL,
    Situacao VARCHAR(30) NOT NULL,
    IdEmailQueue BIGINT NULL,
    DataCriacao DATETIME(6) NOT NULL,
    PRIMARY KEY (IdEncomendaNotificacaoEmail),
    UNIQUE KEY uq_EncomendaNotificacao_Encomenda_Tipo (IdGuardaEncomenda, CodigoTipo),
    KEY IX_EncomendaNotificacao_Situacao (Situacao, DataCriacao),
    CONSTRAINT fk_EncomendaNotificacao_Condominio
        FOREIGN KEY (IdCondominio) REFERENCES Condominio (IdCondominio),
    CONSTRAINT fk_EncomendaNotificacao_GuardaEncomenda
        FOREIGN KEY (IdGuardaEncomenda) REFERENCES GuardaEncomenda (IdGuardaEncomenda)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;