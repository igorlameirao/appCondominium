using AppCondominium.Application.Interfaces;

namespace AppCondominium.Infrastructure.Auditing;

public sealed class AuditoriaCaptura : IAuditoriaCaptura
{
    private readonly List<AuditoriaAcaoPendente> _acoes = [];

    public bool Habilitada { get; set; } = true;
    public bool GravandoLogs { get; set; }
    public bool SuprimirCaptura { get; set; }
    public bool TemAcoesPendentes => _acoes.Count > 0;
    public IReadOnlyList<AuditoriaAcaoPendente> AcoesPendentes => _acoes;

    public void Enfileirar(AuditoriaAcaoPendente acao) => _acoes.Add(acao);

    public void LimparAcoes() => _acoes.Clear();
}
