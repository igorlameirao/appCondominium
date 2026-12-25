using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public sealed class VeiculoMoradorService(
    AppDbContext db,
    IVeiculoCadastroService cadastro,
    IVeiculoAcessoService acesso) : IVeiculoMoradorService
{
    private static readonly uint[] PapeisConsultaUnidadeVeicular =
    [
        PapelVinculoCodigos.Proprietario,
        PapelVinculoCodigos.Morador,
        PapelVinculoCodigos.Locatario,
        PapelVinculoCodigos.DependenteUnidade,
    ];

    public async Task<IReadOnlyList<VeiculoListaDto>> ListarVeiculosAsync(
        uint idPessoa, uint idUnidade, CancellationToken ct = default)
    {
        await GarantirAcessoUnidadeAsync(idPessoa, idUnidade, ct);
        var page = await cadastro.ListarAsync(1, 500, null, idUnidade, null, ct);
        return page.Items;
    }

    public async Task<IReadOnlyList<VagaDto>> ListarVagasAsync(
        uint idPessoa, uint idUnidade, CancellationToken ct = default)
    {
        await GarantirAcessoUnidadeAsync(idPessoa, idUnidade, ct);
        var vagas = await db.Vaga.AsNoTracking().Where(v => v.IdUnidade == idUnidade).OrderBy(v => v.CodigoVaga)
            .ToListAsync(ct);
        var dtos = new List<VagaDto>();
        foreach (var v in vagas)
        {
            dtos.Add(new VagaDto
            {
                IdVaga = v.IdVaga,
                CodigoVaga = v.CodigoVaga,
                IdUnidade = v.IdUnidade,
                UnidadeRotulo = await VeiculoModuloSupport.RotuloUnidadeAsync(db, v.IdUnidade, db.CurrentTenantId, ct),
                Status = v.Status
            });
        }

        return dtos;
    }

    public async Task<PagedResult<VeiculoHistoricoDto>> ListarMovimentacoesAsync(
        uint idPessoa, uint idUnidade, int page, int pageSize, string? placa = null,
        DateTime? entradaDe = null, DateTime? entradaAte = null,
        DateTime? saidaDe = null, DateTime? saidaAte = null,
        CancellationToken ct = default)
    {
        await GarantirAcessoUnidadeAsync(idPessoa, idUnidade, ct);
        return await acesso.ListarHistoricoAsync(
            page, pageSize, idUnidade, null, placa, saidaDe, saidaAte, entradaDe, entradaAte,
            finalidadeEntrada: null, tipoMovimentacao: null, ct);
    }

    private async Task GarantirAcessoUnidadeAsync(uint idPessoa, uint idUnidade, CancellationToken ct)
    {
        var idCondominio = db.CurrentTenantId;
        if (idCondominio == 0)
            throw new InvalidOperationException("Condomínio não definido na requisição.");

        var unidadeNoTenant = await db.Unidade.AsNoTracking()
            .AnyAsync(u => u.IdUnidade == idUnidade && u.IdCondominio == idCondominio, ct);
        if (!unidadeNoTenant)
            throw new UnauthorizedAccessException("Unidade inválida para o condomínio ativo.");

        var hoje = PessoaVinculoAtivo.HojeUtc();
        var elegivel = await db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .AnyAsync(v => v.IdPessoa == idPessoa
                && v.IdCondominio == idCondominio
                && v.IdUnidade == idUnidade
                && v.CodigoPapelVinculo != null
                && PapeisConsultaUnidadeVeicular.Contains(v.CodigoPapelVinculo.Value)
                && v.DataInicio != null
                && v.DataInicio <= hoje
                && (v.DataFim == null || v.DataFim >= hoje), ct);

        if (!elegivel)
            throw new UnauthorizedAccessException("Sem vínculo ativo na unidade para consulta veicular.");
    }
}