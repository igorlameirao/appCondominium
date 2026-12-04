namespace AppCondominium.Application.Interfaces;

public record NotificacaoEncomendaDelegadoItemDto(
    uint IdPessoa,
    string Nome,
    string UnidadeExibicao,
    bool AtivoNaUnidade);

public record NotificacaoEncomendaDelegadoCandidatoDto(
    uint IdPessoa,
    string Nome,
    string UnidadeExibicao);

public interface INotificacaoEncomendaDelegadoService
{
    Task<IReadOnlyList<NotificacaoEncomendaDelegadoItemDto>> ListarAsync(
        uint idPessoaAtual, uint idCondominio, uint idVinculoTitular, CancellationToken ct = default);

    Task SalvarAsync(
        uint idPessoaAtual,
        uint idCondominio,
        uint idVinculoTitular,
        IReadOnlyList<uint> idPessoasDelegadas,
        CancellationToken ct = default);

    Task<IReadOnlyList<NotificacaoEncomendaDelegadoCandidatoDto>> BuscarCandidatosAsync(
        uint idPessoaAtual,
        uint idCondominio,
        uint idVinculoTitular,
        string filter,
        CancellationToken ct = default);
}