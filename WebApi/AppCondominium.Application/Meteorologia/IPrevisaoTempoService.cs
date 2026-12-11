namespace AppCondominium.Application.Meteorologia;

public interface IPrevisaoTempoService
{
    Task<PrevisaoTempoRespostaDto> ObterParaCondominioAsync(uint idCondominio, CancellationToken ct = default);
}