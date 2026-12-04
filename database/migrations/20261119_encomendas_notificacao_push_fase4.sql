-- Fase 4 — push FCM (dispositivos, outbox e envio por dispositivo)

CREATE TABLE IF NOT EXISTS PessoaDispositivoPush (
    IdPessoaDispositivoPush BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    IdPessoa INT UNSIGNED NOT NULL,
    InstalacaoId CHAR(36) NOT NULL,
    FcmToken VARCHAR(512) NOT NULL,
    Plataforma VARCHAR(20) NOT NULL,
    Situacao VARCHAR(20) NOT NULL,
    DataRegistro DATETIME(6) NOT NULL,
    DataAtualizacao DATETIME(6) NOT NULL,
    PRIMARY KEY (IdPessoaDispositivoPush),
    UNIQUE KEY uq_PessoaDispositivoPush_Instalacao (InstalacaoId),
    KEY IX_PessoaDispositivoPush_Pessoa_Situacao (IdPessoa, Situacao),
    CONSTRAINT fk_PessoaDispositivoPush_Pessoa
        FOREIGN KEY (IdPessoa) REFERENCES Pessoa (IdPessoa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS EncomendaNotificacaoPush (
    IdEncomendaNotificacaoPush BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    IdCondominio INT UNSIGNED NOT NULL,
    IdGuardaEncomenda BIGINT UNSIGNED NOT NULL,
    CodigoTipo VARCHAR(60) NOT NULL,
    Situacao VARCHAR(30) NOT NULL,
    DataCriacao DATETIME(6) NOT NULL,
    PRIMARY KEY (IdEncomendaNotificacaoPush),
    UNIQUE KEY uq_EncomendaNotificacaoPush_Encomenda_Tipo (IdGuardaEncomenda, CodigoTipo),
    KEY IX_EncomendaNotificacaoPush_Situacao (Situacao, DataCriacao),
    CONSTRAINT fk_EncomendaNotificacaoPush_Condominio
        FOREIGN KEY (IdCondominio) REFERENCES Condominio (IdCondominio),
    CONSTRAINT fk_EncomendaNotificacaoPush_GuardaEncomenda
        FOREIGN KEY (IdGuardaEncomenda) REFERENCES GuardaEncomenda (IdGuardaEncomenda)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS EncomendaNotificacaoPushDispositivo (
    IdEncomendaNotificacaoPushDispositivo BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    IdEncomendaNotificacaoPush BIGINT UNSIGNED NOT NULL,
    IdPessoaDispositivoPush BIGINT UNSIGNED NOT NULL,
    Situacao VARCHAR(30) NOT NULL,
    FcmMessageId VARCHAR(200) NULL,
    CodigoErro VARCHAR(120) NULL,
    DataUltimaTentativa DATETIME(6) NULL,
    PRIMARY KEY (IdEncomendaNotificacaoPushDispositivo),
    UNIQUE KEY uq_EncomendaNotificacaoPushDisp_Outbox_Device
        (IdEncomendaNotificacaoPush, IdPessoaDispositivoPush),
    CONSTRAINT fk_EncomendaNotificacaoPushDisp_Outbox
        FOREIGN KEY (IdEncomendaNotificacaoPush) REFERENCES EncomendaNotificacaoPush (IdEncomendaNotificacaoPush),
    CONSTRAINT fk_EncomendaNotificacaoPushDisp_Dispositivo
        FOREIGN KEY (IdPessoaDispositivoPush) REFERENCES PessoaDispositivoPush (IdPessoaDispositivoPush)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;