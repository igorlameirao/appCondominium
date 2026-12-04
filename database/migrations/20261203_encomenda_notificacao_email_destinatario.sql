-- Outbox de e-mail por destinatário + idempotência na fila

ALTER TABLE emailqueue
    ADD COLUMN ChaveIdempotencia VARCHAR(80) NULL AFTER DataEnvio;

CREATE UNIQUE INDEX uq_emailqueue_ChaveIdempotencia ON emailqueue (ChaveIdempotencia);

CREATE TABLE IF NOT EXISTS EncomendaNotificacaoEmailDestinatario (
    IdEncomendaNotificacaoEmailDestinatario BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    IdEncomendaNotificacaoEmail BIGINT UNSIGNED NOT NULL,
    IdPessoa INT UNSIGNED NOT NULL,
    ChaveIdempotencia VARCHAR(80) NOT NULL,
    Situacao VARCHAR(30) NOT NULL,
    IdEmailQueue BIGINT NULL,
    DataUltimaTentativa DATETIME(6) NULL,
    DataCriacao DATETIME(6) NOT NULL,
    PRIMARY KEY (IdEncomendaNotificacaoEmailDestinatario),
    UNIQUE KEY uq_EncomendaNotifEmailDest_Outbox_Pessoa (IdEncomendaNotificacaoEmail, IdPessoa),
    UNIQUE KEY uq_EncomendaNotifEmailDest_ChaveIdempotencia (ChaveIdempotencia),
    KEY IX_EncomendaNotifEmailDest_Situacao (Situacao, DataUltimaTentativa),
    CONSTRAINT fk_EncomendaNotifEmailDest_Outbox
        FOREIGN KEY (IdEncomendaNotificacaoEmail) REFERENCES EncomendaNotificacaoEmail (IdEncomendaNotificacaoEmail),
    CONSTRAINT fk_EncomendaNotifEmailDest_Pessoa
        FOREIGN KEY (IdPessoa) REFERENCES Pessoa (IdPessoa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;