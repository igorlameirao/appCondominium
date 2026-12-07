namespace AppCondominium.Application.Interfaces;

public interface IChamadoNotificacaoEntregaService
{
    Task RegistrarEntregasPublicacaoAsync(
        ulong idChamado,
        ulong idChamadoHistorico,
        uint idCondominio,
        string codigoTipo,
        DateTime dataCriacao,
        CancellationToken ct = default);

    Task<int> ReprocessarPendentesAsync(int maxItens = 20, CancellationToken ct = default);
}

public interface IChamadoAcessoService
{
    Task<bool> PodeVisualizarAsync(
        ulong idChamado,
        uint idPessoa,
        bool adminComPermissaoVisualizar,
        uint? idVinculoMorador,
        CancellationToken ct = default);

    Task<bool> PodeReceberNotificacaoAsync(
        ulong idChamado,
        uint idPessoaDestinatario,
        string codigoTipo,
        CancellationToken ct = default);
}