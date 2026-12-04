-- Agregação push por destinatário (fan-out multi-morador)

CREATE TABLE IF NOT EXISTS EncomendaNotificacaoPushDestinatario (
    IdEncomendaNotificacaoPushDestinatario BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    IdEncomendaNotificacaoPush BIGINT UNSIGNED NOT NULL,
    IdPessoa INT UNSIGNED NOT NULL,
    Situacao VARCHAR(30) NOT NULL,
    DataUltimaTentativa DATETIME(6) NULL,
    DataCriacao DATETIME(6) NOT NULL,
    PRIMARY KEY (IdEncomendaNotificacaoPushDestinatario),
    UNIQUE KEY uq_EncomendaNotifPushDest_Outbox_Pessoa (IdEncomendaNotificacaoPush, IdPessoa),
    CONSTRAINT fk_EncomendaNotifPushDest_Outbox
        FOREIGN KEY (IdEncomendaNotificacaoPush) REFERENCES EncomendaNotificacaoPush (IdEncomendaNotificacaoPush),
    CONSTRAINT fk_EncomendaNotifPushDest_Pessoa
        FOREIGN KEY (IdPessoa) REFERENCES Pessoa (IdPessoa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;