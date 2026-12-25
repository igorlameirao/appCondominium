using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Auditoria;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public sealed class VeiculoAcessoService(
    AppDbContext db,
    IVeiculoCadastroService cadastro,
    IAuditService audit,
    IPermissionResolver permissoes) : IVeiculoAcessoService
{
    private readonly VeiculoRegrasLimite _limite = new(db);

    public async Task<VeiculoAcessoPesquisaDto> PesquisarAsync(string placa, CancellationToken ct = default)
    {
        var detalhe = await cadastro.PesquisarPorPlacaAsync(placa, ct);
        if (detalhe == null)
        {
            return new VeiculoAcessoPesquisaDto
            {
                Codigo = VeiculoAcessoCodigos.Ok,
                ExigeCadastro = true,
                Mensagem = "Veículo não cadastrado."
            };
        }

        return new VeiculoAcessoPesquisaDto
        {
            Codigo = VeiculoAcessoCodigos.Ok,
            Veiculo = detalhe,
            Mensagem = detalhe.Presente ? "Veículo presente." : "Veículo localizado."
        };
    }

    public Task<VeiculoAcessoPesquisaDto> PreChecarEntradaAsync(VeiculoEntradaRequest req, CancellationToken ct = default) =>
        AvaliarEntradaAsync(req, ct);

    public Task<PresenteDto> ConfirmarEntradaAsync(VeiculoEntradaRequest req, uint idPessoa, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            VeiculoModuloSupport.GarantirFinalidade(req.FinalidadeEntrada);
            var veiculo = await db.Veiculo.FirstOrDefaultAsync(v => v.IdVeiculo == req.IdVeiculo, ct)
                ?? throw new ArgumentException("Veículo não encontrado.");

            var idUni = ResolverUnidadeMovimentacao(req, veiculo);

            if (req.ConfirmarLiberacaoExcepcional)
            {
                var bloqueioSemLiberacao = await _limite.AvaliarEntradaAsync(
                    veiculo, req.FinalidadeEntrada, idUni, veiculo.Placa,
                    confirmarAlertaUnidade: false,
                    confirmarAlertaCapacidade: false,
                    confirmarLiberacaoExcepcional: false,
                    ct);
                if (bloqueioSemLiberacao?.Codigo != VeiculoAcessoCodigos.BloqueioUnidade)
                    throw new InvalidOperationException("Liberação excepcional não se aplica a esta entrada.");
                await GarantirPermissaoAsync(idPessoa, "VEICULOLIBERACAOEXCEPCIONAL", "Incluir", ct);
            }

            var aval = await _limite.AvaliarEntradaAsync(
                veiculo, req.FinalidadeEntrada, idUni, veiculo.Placa,
                req.ConfirmarAlertaUnidade, req.ConfirmarAlertaCapacidade, req.ConfirmarLiberacaoExcepcional, ct);

            if (aval is { } pendencia)
            {
                var resolvido = pendencia.Codigo switch
                {
                    VeiculoAcessoCodigos.AlertaUnidade => req.ConfirmarAlertaUnidade,
                    VeiculoAcessoCodigos.AlertaCapacidade => req.ConfirmarAlertaCapacidade,
                    VeiculoAcessoCodigos.BloqueioUnidade => req.ConfirmarLiberacaoExcepcional,
                    _ => false
                };
                if (!resolvido)
                    throw new InvalidOperationException(pendencia.Mensagem);
            }

            if (await db.VeiculoMovimentacao.AnyAsync(m => m.IdVeiculo == veiculo.IdVeiculo, ct))
                throw new InvalidOperationException("Veículo já está presente.");

            int? limiteVagasUnidade = null;
            var veiculosPresentesUnidade = 0;
            if (req.ConfirmarLiberacaoExcepcional && idUni is uint idUnidadeMov)
            {
                var unidade = await db.Unidade.AsNoTracking()
                    .FirstOrDefaultAsync(u => u.IdUnidade == idUnidadeMov, ct);
                limiteVagasUnidade = unidade?.QuantidadeVagas;
                veiculosPresentesUnidade = await db.VeiculoMovimentacao.CountAsync(m => m.IdUnidade == idUnidadeMov, ct);
            }

            var tenant = db.CurrentTenantId;
            var mov = new VeiculoMovimentacao
            {
                IdCondominio = tenant,
                IdVeiculo = veiculo.IdVeiculo,
                IdUnidade = idUni,
                DataHoraEntrada = DateTime.Now,
                IdPessoaEntrada = idPessoa,
                FinalidadeEntrada = req.FinalidadeEntrada
            };
            db.VeiculoMovimentacao.Add(mov);
            await db.SaveChangesAsync(ct);

            if (req.ConfirmarLiberacaoExcepcional)
            {
                audit.EnfileirarAcao(
                    "Veiculo",
                    veiculo.IdVeiculo.ToString(),
                    AuditoriaAcoes.LiberacaoExcepcional,
                    new
                    {
                        placa = veiculo.Placa,
                        idUnidade = idUni,
                        idMovimentacao = mov.IdVeiculoMovimentacao,
                        limiteVagasUnidade,
                        veiculosPresentesUnidade,
                        finalidadeEntrada = req.FinalidadeEntrada,
                    });
                await db.SaveChangesAsync(ct);
            }

            return await MapPresenteAsync(mov, veiculo.Placa, ct);
        }, ct);

    public Task ConfirmarSaidaAsync(VeiculoSaidaRequest req, uint idPessoa, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            var mov = await db.VeiculoMovimentacao.FirstOrDefaultAsync(m => m.IdVeiculoMovimentacao == req.IdVeiculoMovimentacao, ct)
                ?? throw new ArgumentException("Movimentação não encontrada.");
            var veiculo = await db.Veiculo.AsNoTracking().FirstAsync(v => v.IdVeiculo == mov.IdVeiculo, ct);
            await MoverParaHistoricoAsync(mov, veiculo.Placa, idPessoa, saidaAvulsa: false, ct);
        }, ct);

    public Task<VeiculoHistoricoDto> SaidaAvulsaAsync(VeiculoSaidaAvulsaRequest req, uint idPessoa, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            if (!req.ConfirmarSaidaAvulsa)
                throw new InvalidOperationException("Confirme a saída avulsa para continuar.");

            await GarantirPermissaoAsync(idPessoa, "VEICULOSAIDAAVULSA", "Incluir", ct);
            VeiculoModuloSupport.GarantirFinalidade(req.FinalidadeEntrada);

            var veiculo = await db.Veiculo.FirstOrDefaultAsync(v => v.IdVeiculo == req.IdVeiculo, ct)
                ?? throw new ArgumentException("Veículo não encontrado.");

            if (await db.VeiculoMovimentacao.AnyAsync(m => m.IdVeiculo == veiculo.IdVeiculo, ct))
                throw new InvalidOperationException("Veículo possui entrada aberta; utilize saída normal.");

            var tenant = db.CurrentTenantId;
            var idUni = ResolverUnidadeMovimentacao(req, veiculo);
            var idMov = await VeiculoMovimentacaoIdAllocator.ReservarIdViaCorrenteTransienteAsync(
                db,
                new VeiculoMovimentacao
                {
                    IdCondominio = tenant,
                    IdVeiculo = veiculo.IdVeiculo,
                    IdUnidade = idUni,
                    DataHoraEntrada = DateTime.Now,
                    FinalidadeEntrada = req.FinalidadeEntrada
                },
                ct);
            var hist = new VeiculoMovimentacaoHistorico
            {
                IdVeiculoMovimentacao = idMov,
                IdCondominio = tenant,
                IdVeiculo = veiculo.IdVeiculo,
                IdUnidade = idUni,
                DataHoraEntrada = null,
                IdPessoaEntrada = null,
                FinalidadeEntrada = req.FinalidadeEntrada,
                DataHoraSaida = DateTime.Now,
                IdPessoaSaida = idPessoa
            };
            db.VeiculoMovimentacaoHistorico.Add(hist);
            audit.EnfileirarAcao("Veiculo", veiculo.IdVeiculo.ToString(), AuditoriaAcoes.SaidaAvulsa,
                new { placa = veiculo.Placa, idMovimentacao = idMov });
            await db.SaveChangesAsync(ct);
            return await MapHistoricoAsync(hist, veiculo.Placa, ct);
        }, ct);

    public Task CancelarEntradaAsync(ulong idMovimentacao, string justificativa, uint idPessoa, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            await GarantirPermissaoAsync(idPessoa, "VEICULOCANCELAMENTOENTRADA", "Excluir", ct);
            var motivo = GarantirJustificativa(justificativa);
            var mov = await db.VeiculoMovimentacao.FirstOrDefaultAsync(m => m.IdVeiculoMovimentacao == idMovimentacao, ct)
                ?? throw new ArgumentException("Movimentação não encontrada.");
            var veiculo = await db.Veiculo.AsNoTracking().FirstAsync(v => v.IdVeiculo == mov.IdVeiculo, ct);
            db.VeiculoMovimentacao.Remove(mov);
            audit.EnfileirarAcao("Veiculo", veiculo.IdVeiculo.ToString(), AuditoriaAcoes.CancelarEntrada,
                new { placa = veiculo.Placa, movimentacao = mov }, motivo);
            await db.SaveChangesAsync(ct);
        }, ct);

    public Task<PresenteDto> CancelarSaidaAsync(ulong idMovimentacao, string justificativa, uint idPessoa, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            await GarantirPermissaoAsync(idPessoa, "VEICULOCANCELAMENTOSAIDA", "Excluir", ct);
            var motivo = GarantirJustificativa(justificativa);
            var hist = await db.VeiculoMovimentacaoHistorico
                .FirstOrDefaultAsync(h => h.IdVeiculoMovimentacao == idMovimentacao, ct)
                ?? throw new ArgumentException("Registro histórico não encontrado.");

            if (hist.DataHoraEntrada is null)
                throw new InvalidOperationException("Cancelamento de saída avulsa não reabre entrada.");

            if (await db.VeiculoMovimentacao.AnyAsync(m => m.IdVeiculo == hist.IdVeiculo, ct))
                throw new InvalidOperationException("Veículo possui movimentação posterior.");

            var existeMovPosterior = await db.VeiculoMovimentacaoHistorico.AnyAsync(
                h => h.IdVeiculo == hist.IdVeiculo && h.DataHoraSaida > hist.DataHoraSaida, ct);
            if (existeMovPosterior)
                throw new InvalidOperationException("Existe movimentação posterior; cancelamento recusado.");

            var veiculo = await db.Veiculo.AsNoTracking().FirstAsync(v => v.IdVeiculo == hist.IdVeiculo, ct);
            var restaurada = new VeiculoMovimentacao
            {
                IdVeiculoMovimentacao = hist.IdVeiculoMovimentacao,
                IdCondominio = hist.IdCondominio,
                IdVeiculo = hist.IdVeiculo,
                IdUnidade = hist.IdUnidade,
                DataHoraEntrada = hist.DataHoraEntrada!.Value,
                IdPessoaEntrada = hist.IdPessoaEntrada,
                FinalidadeEntrada = hist.FinalidadeEntrada
            };
            db.VeiculoMovimentacaoHistorico.Remove(hist);
            db.VeiculoMovimentacao.Add(restaurada);
            audit.EnfileirarAcao("Veiculo", veiculo.IdVeiculo.ToString(), AuditoriaAcoes.CancelarSaida,
                new { placa = veiculo.Placa, movimentacao = hist }, motivo);
            await db.SaveChangesAsync(ct);
            return await MapPresenteAsync(restaurada, veiculo.Placa, ct);
        }, ct);

    public Task<VeiculoPainelOperacionalDto> ObterPainelOperacionalAsync(CancellationToken ct = default) =>
        CarregarPainelOperacionalAsync(ct);

    public async Task<IReadOnlyList<PresenteDto>> ListarPresentesAsync(CancellationToken ct = default)
    {
        var page = await ListarPresentesConsultaInternoAsync(
            page: 1,
            pageSize: int.MaxValue,
            VeiculoPresentesFiltro.Vazio,
            aplicarPaginacao: false,
            ct);
        return page.Items;
    }

    public Task<PagedResult<PresenteDto>> ListarPresentesConsultaAsync(
        int page, int pageSize, VeiculoPresentesFiltro filtro, CancellationToken ct = default) =>
        ListarPresentesConsultaInternoAsync(page, pageSize, filtro, aplicarPaginacao: true, ct);

    public async Task<VeiculoPainelDto> ObterPainelAsync(CancellationToken ct = default)
    {
        var condo = await db.Condominio.AsNoTracking().FirstAsync(c => c.IdCondominio == db.CurrentTenantId, ct);
        var total = await db.VeiculoMovimentacao.CountAsync(ct);
        return new VeiculoPainelDto
        {
            PresentesTotal = total,
            CapacidadeGeral = condo.QuantidadeVagas,
            ModoControleLimiteVagas = condo.ModoControleLimiteVagas
        };
    }

    public async Task<PagedResult<VeiculoHistoricoDto>> ListarHistoricoAsync(
        int page, int pageSize, uint? idUnidade, uint? idVeiculo, string? placa,
        DateTime? saidaDe, DateTime? saidaAte,
        DateTime? entradaDe = null, DateTime? entradaAte = null,
        byte? finalidadeEntrada = null, string? tipoMovimentacao = null,
        CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = db.VeiculoMovimentacaoHistorico.AsNoTracking().AsQueryable();
        if (idUnidade is uint uni) q = q.Where(h => h.IdUnidade == uni);
        if (idVeiculo is uint veic) q = q.Where(h => h.IdVeiculo == veic);
        if (finalidadeEntrada is byte fin) q = q.Where(h => h.FinalidadeEntrada == fin);
        if (!string.IsNullOrWhiteSpace(tipoMovimentacao))
        {
            if (string.Equals(tipoMovimentacao, VeiculoHistoricoTipoMovimentacao.SaidaAvulsa, StringComparison.OrdinalIgnoreCase))
                q = q.Where(h => h.DataHoraEntrada == null);
            else if (string.Equals(tipoMovimentacao, VeiculoHistoricoTipoMovimentacao.ComEntrada, StringComparison.OrdinalIgnoreCase))
                q = q.Where(h => h.DataHoraEntrada != null);
        }

        if (!string.IsNullOrWhiteSpace(placa))
        {
            var idsVeiculo = await ResolverIdsVeiculoPorPlacaFiltroAsync(placa, ct);
            if (idsVeiculo.Count == 0)
            {
                return new PagedResult<VeiculoHistoricoDto>
                {
                    Items = Array.Empty<VeiculoHistoricoDto>(),
                    TotalCount = 0,
                    Page = page,
                    PageSize = pageSize
                };
            }

            q = q.Where(h => idsVeiculo.Contains(h.IdVeiculo));
        }

        (saidaDe, saidaAte) = VeiculoFiltroHistoricoData.Normalizar(saidaDe, saidaAte);
        if (saidaDe is not null)
            q = q.Where(h => h.DataHoraSaida >= saidaDe.Value);
        if (saidaAte is not null)
            q = q.Where(h => h.DataHoraSaida < saidaAte.Value);

        (entradaDe, entradaAte) = VeiculoFiltroHistoricoData.Normalizar(entradaDe, entradaAte);
        if (entradaDe is not null)
            q = q.Where(h => h.DataHoraEntrada != null && h.DataHoraEntrada >= entradaDe.Value);
        if (entradaAte is not null)
            q = q.Where(h => h.DataHoraEntrada != null && h.DataHoraEntrada < entradaAte.Value);

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(h => h.DataHoraSaida)
            .ThenByDescending(h => h.IdVeiculoMovimentacao)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync(ct);
        if (items.Count == 0)
        {
            return new PagedResult<VeiculoHistoricoDto>
            {
                Items = Array.Empty<VeiculoHistoricoDto>(),
                TotalCount = total,
                Page = page,
                PageSize = pageSize
            };
        }

        var idsVeiculosPagina = items.Select(h => h.IdVeiculo).Distinct().ToList();
        var veiculosPagina = await db.Veiculo.AsNoTracking()
            .Where(v => idsVeiculosPagina.Contains(v.IdVeiculo))
            .ToListAsync(ct);
        var idsModelo = veiculosPagina.Select(v => v.IdVeiculoModelo).Distinct().ToList();
        var modelos = await db.VeiculoModelo.AsNoTracking()
            .Where(m => idsModelo.Contains(m.IdVeiculoModelo))
            .Include(m => m.Fabricante)
            .Include(m => m.Tipo)
            .ToDictionaryAsync(m => m.IdVeiculoModelo, ct);
        var rotulos = await VeiculoModuloSupport.RotulosUnidadeLoteAsync(
            db, items.Where(h => h.IdUnidade != null).Select(h => h.IdUnidade!.Value), ct);
        var presentesAbertos = (await db.VeiculoMovimentacao.AsNoTracking()
            .Where(m => idsVeiculosPagina.Contains(m.IdVeiculo))
            .Select(m => m.IdVeiculo)
            .ToListAsync(ct)).ToHashSet();
        var ultimaSaidaPorVeiculo = await db.VeiculoMovimentacaoHistorico.AsNoTracking()
            .Where(h => idsVeiculosPagina.Contains(h.IdVeiculo))
            .GroupBy(h => h.IdVeiculo)
            .Select(g => new { IdVeiculo = g.Key, MaxSaida = g.Max(x => x.DataHoraSaida) })
            .ToDictionaryAsync(x => x.IdVeiculo, x => x.MaxSaida, ct);
        var dtos = items.Select(h =>
        {
            var veiculo = veiculosPagina.FirstOrDefault(v => v.IdVeiculo == h.IdVeiculo);
            var placa = veiculo?.Placa ?? string.Empty;
            modelos.TryGetValue(veiculo?.IdVeiculoModelo ?? 0, out var modelo);
            var fabricanteNome = modelo?.Fabricante?.Nome ?? string.Empty;
            var modeloNome = modelo?.Nome ?? string.Empty;
            return MapHistorico(
                h,
                placa,
                rotulos,
                CalcularPodeCancelarSaida(h, presentesAbertos, ultimaSaidaPorVeiculo),
                modelo?.Tipo?.Nome ?? string.Empty,
                VeiculoExibicao.FormatarDescricaoModelo(fabricanteNome, modeloNome),
                veiculo?.Cor);
        }).ToList();

        return new PagedResult<VeiculoHistoricoDto> { Items = dtos, TotalCount = total, Page = page, PageSize = pageSize };
    }

    public async Task<VeiculoHistoricoDetalheDto?> ObterHistoricoDetalheAsync(ulong idVeiculoMovimentacao, CancellationToken ct = default)
    {
        var hist = await db.VeiculoMovimentacaoHistorico.AsNoTracking()
            .FirstOrDefaultAsync(h => h.IdVeiculoMovimentacao == idVeiculoMovimentacao, ct);
        if (hist is null) return null;

        var veiculo = await db.Veiculo.AsNoTracking()
            .FirstOrDefaultAsync(v => v.IdVeiculo == hist.IdVeiculo, ct);
        if (veiculo is null) return null;

        var modelo = await db.VeiculoModelo.AsNoTracking()
            .Include(m => m.Fabricante)
            .Include(m => m.Tipo)
            .FirstOrDefaultAsync(m => m.IdVeiculoModelo == veiculo.IdVeiculoModelo, ct);
        var fabricanteNome = modelo?.Fabricante?.Nome ?? string.Empty;
        var modeloNome = modelo?.Nome ?? string.Empty;

        var rotulos = await VeiculoModuloSupport.RotulosUnidadeLoteAsync(
            db, hist.IdUnidade is uint idUni ? new[] { idUni } : Array.Empty<uint>(), ct);
        var baseDto = MapHistorico(hist, veiculo.Placa, rotulos);

        var idsPessoa = new List<uint>();
        if (hist.IdPessoaEntrada is uint idEnt) idsPessoa.Add(idEnt);
        if (hist.IdPessoaSaida is uint idSai) idsPessoa.Add(idSai);
        var nomesPessoa = idsPessoa.Count == 0
            ? new Dictionary<uint, string>()
            : await db.Pessoa.AsNoTracking()
                .Where(p => idsPessoa.Contains(p.IdPessoa!.Value))
                .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome ?? "—", ct);

        return new VeiculoHistoricoDetalheDto
        {
            IdVeiculoMovimentacao = baseDto.IdVeiculoMovimentacao,
            IdVeiculo = baseDto.IdVeiculo,
            Placa = baseDto.Placa,
            IdUnidade = baseDto.IdUnidade,
            UnidadeRotulo = baseDto.UnidadeRotulo,
            DataHoraEntrada = baseDto.DataHoraEntrada,
            DataHoraSaida = baseDto.DataHoraSaida,
            FinalidadeEntrada = baseDto.FinalidadeEntrada,
            SaidaAvulsa = baseDto.SaidaAvulsa,
            ResponsavelEntradaRotulo = hist.IdPessoaEntrada is uint pe && nomesPessoa.TryGetValue(pe, out var ne) ? ne : null,
            ResponsavelSaidaRotulo = hist.IdPessoaSaida is uint ps && nomesPessoa.TryGetValue(ps, out var ns) ? ns : null,
            TipoNome = modelo?.Tipo?.Nome ?? string.Empty,
            DescricaoModelo = VeiculoExibicao.FormatarDescricaoModelo(fabricanteNome, modeloNome),
            Cor = veiculo.Cor
        };
    }

    private async Task<VeiculoPainelOperacionalDto> CarregarPainelOperacionalAsync(CancellationToken ct)
    {
        var condo = await db.Condominio.AsNoTracking().FirstAsync(c => c.IdCondominio == db.CurrentTenantId, ct);
        var presentes = await ListarPresentesAsync(ct);
        var painel = new VeiculoPainelDto
        {
            PresentesTotal = presentes.Count,
            CapacidadeGeral = condo.QuantidadeVagas,
            ModoControleLimiteVagas = condo.ModoControleLimiteVagas
        };
        return new VeiculoPainelOperacionalDto { Painel = painel, Presentes = presentes };
    }

    private async Task<PagedResult<PresenteDto>> ListarPresentesConsultaInternoAsync(
        int page, int pageSize, VeiculoPresentesFiltro filtro, bool aplicarPaginacao, CancellationToken ct)
    {
        if (aplicarPaginacao)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
        }

        var (queryMov, semResultados) = await MontarQueryPresentesAsync(filtro, ct);
        if (semResultados)
        {
            return new PagedResult<PresenteDto>
            {
                Items = Array.Empty<PresenteDto>(),
                TotalCount = 0,
                Page = aplicarPaginacao ? page : 1,
                PageSize = aplicarPaginacao ? pageSize : 0,
            };
        }

        var total = await queryMov.CountAsync(ct);
        var ordenado = queryMov
            .OrderByDescending(m => m.DataHoraEntrada)
            .ThenByDescending(m => m.IdVeiculoMovimentacao);
        IQueryable<VeiculoMovimentacao> paginado = ordenado;
        if (aplicarPaginacao)
            paginado = ordenado.Skip((page - 1) * pageSize).Take(pageSize);

        var movs = await paginado.ToListAsync(ct);
        var dtos = await MapPresentesFromMovimentacoesAsync(movs, ct);
        return new PagedResult<PresenteDto>
        {
            Items = dtos,
            TotalCount = total,
            Page = aplicarPaginacao ? page : 1,
            PageSize = aplicarPaginacao ? pageSize : Math.Max(total, movs.Count),
        };
    }

    private async Task<(IQueryable<VeiculoMovimentacao> Query, bool SemResultados)> MontarQueryPresentesAsync(
        VeiculoPresentesFiltro filtro, CancellationToken ct)
    {
        var q = db.VeiculoMovimentacao.AsNoTracking().AsQueryable();
        if (filtro.IdUnidade is uint uni) q = q.Where(m => m.IdUnidade == uni);
        if (filtro.FinalidadeEntrada is byte fin) q = q.Where(m => m.FinalidadeEntrada == fin);

        var (entradaDe, entradaAte) = VeiculoFiltroHistoricoData.Normalizar(filtro.EntradaDe, filtro.EntradaAte);
        if (entradaDe is not null)
            q = q.Where(m => m.DataHoraEntrada >= entradaDe.Value);
        if (entradaAte is not null)
            q = q.Where(m => m.DataHoraEntrada < entradaAte.Value);

        if (!string.IsNullOrWhiteSpace(filtro.Placa))
        {
            var idsVeiculo = await ResolverIdsVeiculoPorPlacaFiltroAsync(filtro.Placa, ct);
            if (idsVeiculo.Count == 0)
                return (q, true);
            q = q.Where(m => idsVeiculo.Contains(m.IdVeiculo));
        }

        return (q, false);
    }

    private async Task<IReadOnlyList<PresenteDto>> MapPresentesFromMovimentacoesAsync(
        IReadOnlyList<VeiculoMovimentacao> movs, CancellationToken ct)
    {
        if (movs.Count == 0)
            return Array.Empty<PresenteDto>();

        var idsVeiculos = movs.Select(m => m.IdVeiculo).Distinct().ToList();
        var veiculos = await db.Veiculo.AsNoTracking()
            .Where(v => idsVeiculos.Contains(v.IdVeiculo))
            .ToDictionaryAsync(v => v.IdVeiculo, ct);

        var idsModelo = veiculos.Values.Select(v => v.IdVeiculoModelo).Distinct().ToList();
        var modelos = await db.VeiculoModelo.AsNoTracking()
            .Where(m => idsModelo.Contains(m.IdVeiculoModelo))
            .Include(m => m.Fabricante)
            .Include(m => m.Tipo)
            .ToDictionaryAsync(m => m.IdVeiculoModelo, ct);

        var rotulos = await VeiculoModuloSupport.RotulosUnidadeLoteAsync(
            db, movs.Where(m => m.IdUnidade != null).Select(m => m.IdUnidade!.Value), ct);

        return movs
            .Where(m => veiculos.ContainsKey(m.IdVeiculo))
            .Select(m => MapPresente(m, veiculos[m.IdVeiculo], modelos, rotulos))
            .ToList();
    }

    private async Task<List<uint>> ResolverIdsVeiculoPorPlacaFiltroAsync(string placaInformada, CancellationToken ct)
    {
        var termo = placaInformada.Trim();
        string norm;
        try
        {
            norm = VeiculoPlacaUtil.Normalizar(termo);
        }
        catch
        {
            norm = termo;
        }

        if (VeiculoPlacaUtil.EhPlacaPadrao(norm))
        {
            var prefixo = norm.Length >= 3 ? norm[..3] : norm;
            var candidatos = await db.Veiculo.AsNoTracking()
                .Where(v => v.Placa != null && v.Placa.StartsWith(prefixo))
                .Select(v => new { v.IdVeiculo, v.Placa })
                .ToListAsync(ct);
            return candidatos
                .Where(v => VeiculoPlacaUtil.MesmaPlaca(v.Placa, norm)
                    || v.Placa.Contains(termo, StringComparison.OrdinalIgnoreCase))
                .Select(v => v.IdVeiculo)
                .Distinct()
                .ToList();
        }

        return await db.Veiculo.AsNoTracking()
            .Where(v => v.Placa != null && v.Placa.Contains(termo))
            .Select(v => v.IdVeiculo)
            .ToListAsync(ct);
    }

    private async Task<VeiculoAcessoPesquisaDto> AvaliarEntradaAsync(VeiculoEntradaRequest req, CancellationToken ct)
    {
        VeiculoModuloSupport.GarantirFinalidade(req.FinalidadeEntrada);
        var veiculo = await db.Veiculo.AsNoTracking().FirstOrDefaultAsync(v => v.IdVeiculo == req.IdVeiculo, ct)
            ?? throw new ArgumentException("Veículo não encontrado.");
        var idUni = ResolverUnidadeMovimentacao(req, veiculo);
        var aval = await _limite.AvaliarEntradaAsync(
            veiculo, req.FinalidadeEntrada, idUni, veiculo.Placa,
            req.ConfirmarAlertaUnidade, req.ConfirmarAlertaCapacidade, req.ConfirmarLiberacaoExcepcional, ct);
        if (aval is null)
        {
            return new VeiculoAcessoPesquisaDto
            {
                Codigo = VeiculoAcessoCodigos.Ok,
                Mensagem = "Entrada permitida."
            };
        }

        return new VeiculoAcessoPesquisaDto
        {
            Codigo = aval.Codigo,
            Mensagem = aval.Mensagem,
            ExigeConfirmacao = true,
            AlertaLimiteUnidade = aval.AlertaLimiteUnidade,
            AlertaCapacidadeGeral = aval.AlertaCapacidadeGeral
        };
    }

    private async Task MoverParaHistoricoAsync(
        VeiculoMovimentacao mov, string placa, uint idPessoa, bool saidaAvulsa, CancellationToken ct)
    {
        var hist = new VeiculoMovimentacaoHistorico
        {
            IdVeiculoMovimentacao = mov.IdVeiculoMovimentacao,
            IdCondominio = mov.IdCondominio,
            IdVeiculo = mov.IdVeiculo,
            IdUnidade = mov.IdUnidade,
            DataHoraEntrada = mov.DataHoraEntrada,
            IdPessoaEntrada = mov.IdPessoaEntrada,
            FinalidadeEntrada = mov.FinalidadeEntrada,
            DataHoraSaida = DateTime.Now,
            IdPessoaSaida = idPessoa
        };
        db.VeiculoMovimentacao.Remove(mov);
        db.VeiculoMovimentacaoHistorico.Add(hist);
        await db.SaveChangesAsync(ct);
    }

    private static uint? ResolverUnidadeMovimentacao(VeiculoEntradaRequest req, Veiculo veiculo) =>
        req.IdUnidade ?? veiculo.IdUnidade;

    private static uint? ResolverUnidadeMovimentacao(VeiculoSaidaAvulsaRequest req, Veiculo veiculo) =>
        req.IdUnidade ?? veiculo.IdUnidade;

    private async Task<PresenteDto> MapPresenteAsync(VeiculoMovimentacao m, string placa, CancellationToken ct)
    {
        var veiculo = await db.Veiculo.AsNoTracking().FirstAsync(v => v.IdVeiculo == m.IdVeiculo, ct);
        var modelos = await db.VeiculoModelo.AsNoTracking()
            .Where(x => x.IdVeiculoModelo == veiculo.IdVeiculoModelo)
            .Include(x => x.Fabricante)
            .Include(x => x.Tipo)
            .ToDictionaryAsync(x => x.IdVeiculoModelo, ct);
        var rotulos = await VeiculoModuloSupport.RotulosUnidadeLoteAsync(
            db, m.IdUnidade is uint idUni ? new[] { idUni } : Array.Empty<uint>(), ct);
        return MapPresente(m, veiculo, modelos, rotulos);
    }

    private static PresenteDto MapPresente(
        VeiculoMovimentacao m,
        Veiculo veiculo,
        IReadOnlyDictionary<uint, VeiculoModelo> modelos,
        IReadOnlyDictionary<uint, string> rotulosUnidade)
    {
        modelos.TryGetValue(veiculo.IdVeiculoModelo, out var modelo);
        var fabricanteNome = modelo?.Fabricante?.Nome ?? string.Empty;
        var modeloNome = modelo?.Nome ?? string.Empty;
        return new PresenteDto
        {
            IdVeiculoMovimentacao = m.IdVeiculoMovimentacao,
            IdVeiculo = m.IdVeiculo,
            Placa = veiculo.Placa,
            IdUnidade = m.IdUnidade,
            UnidadeRotulo = m.IdUnidade is uint id && rotulosUnidade.TryGetValue(id, out var rotulo) ? rotulo : null,
            DataHoraEntrada = m.DataHoraEntrada,
            FinalidadeEntrada = m.FinalidadeEntrada,
            TipoNome = modelo?.Tipo?.Nome ?? string.Empty,
            DescricaoModelo = VeiculoExibicao.FormatarDescricaoModelo(fabricanteNome, modeloNome),
            Cor = veiculo.Cor
        };
    }

    private async Task<VeiculoHistoricoDto> MapHistoricoAsync(VeiculoMovimentacaoHistorico h, string placa, CancellationToken ct)
    {
        var rotulos = await VeiculoModuloSupport.RotulosUnidadeLoteAsync(
            db, h.IdUnidade is uint idUni ? new[] { idUni } : Array.Empty<uint>(), ct);
        return MapHistorico(h, placa, rotulos);
    }

    private static bool CalcularPodeCancelarSaida(
        VeiculoMovimentacaoHistorico h,
        HashSet<uint> veiculosComMovimentacaoAberta,
        IReadOnlyDictionary<uint, DateTime> ultimaSaidaPorVeiculo)
    {
        if (h.DataHoraEntrada is null)
            return false;
        if (veiculosComMovimentacaoAberta.Contains(h.IdVeiculo))
            return false;
        return ultimaSaidaPorVeiculo.TryGetValue(h.IdVeiculo, out var maxSaida) && maxSaida == h.DataHoraSaida;
    }

    private static VeiculoHistoricoDto MapHistorico(
        VeiculoMovimentacaoHistorico h,
        string placa,
        IReadOnlyDictionary<uint, string> rotulosUnidade,
        bool podeCancelarSaida = false,
        string tipoNome = "",
        string descricaoModelo = "",
        byte? cor = null) =>
        new()
        {
            IdVeiculoMovimentacao = h.IdVeiculoMovimentacao,
            IdVeiculo = h.IdVeiculo,
            Placa = placa,
            IdUnidade = h.IdUnidade,
            UnidadeRotulo = h.IdUnidade is uint id && rotulosUnidade.TryGetValue(id, out var rotulo) ? rotulo : null,
            DataHoraEntrada = h.DataHoraEntrada,
            DataHoraSaida = h.DataHoraSaida,
            FinalidadeEntrada = h.FinalidadeEntrada,
            SaidaAvulsa = h.DataHoraEntrada is null,
            PodeCancelarSaida = podeCancelarSaida,
            TipoNome = tipoNome,
            DescricaoModelo = descricaoModelo,
            Cor = cor
        };

    private async Task GarantirPermissaoAsync(uint idPessoa, string chave, string acao, CancellationToken ct)
    {
        if (!await permissoes.HasAsync(idPessoa, db.CurrentTenantId, chave, acao, ct))
            throw new UnauthorizedAccessException("Permissão insuficiente para esta operação.");
    }

    private static string GarantirJustificativa(string justificativa)
    {
        var t = justificativa?.Trim() ?? string.Empty;
        if (t.Length < 3)
            throw new ArgumentException("Informe a justificativa do cancelamento.");
        return t;
    }
}