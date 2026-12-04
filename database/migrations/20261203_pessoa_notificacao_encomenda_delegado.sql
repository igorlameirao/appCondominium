-- Delegados de notificação de encomenda por vínculo morador

CREATE TABLE IF NOT EXISTS PessoaNotificacaoEncomendaDelegado (
    IdPessoaNotificacaoEncomendaDelegado BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    IdCondominio INT UNSIGNED NOT NULL,
    IdVinculoTitular INT UNSIGNED NOT NULL,
    IdPessoaDelegada INT UNSIGNED NOT NULL,
    DataCriacao DATETIME(6) NOT NULL,
    DataAtualizacao DATETIME(6) NOT NULL,
    PRIMARY KEY (IdPessoaNotificacaoEncomendaDelegado),
    UNIQUE KEY uq_PessoaNotifEncDelegado_Vinculo_Pessoa (IdVinculoTitular, IdPessoaDelegada),
    KEY IX_PessoaNotifEncDelegado_Condominio_Vinculo (IdCondominio, IdVinculoTitular),
    CONSTRAINT fk_PessoaNotifEncDelegado_Condominio
        FOREIGN KEY (IdCondominio) REFERENCES Condominio (IdCondominio),
    CONSTRAINT fk_PessoaNotifEncDelegado_VinculoTitular
        FOREIGN KEY (IdVinculoTitular) REFERENCES PessoaVinculo (IdVinculo),
    CONSTRAINT fk_PessoaNotifEncDelegado_PessoaDelegada
        FOREIGN KEY (IdPessoaDelegada) REFERENCES Pessoa (IdPessoa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;