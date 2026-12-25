using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Veiculos;
using AppCondominium.Domain.Auditoria;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Veiculos;

public sealed class VeiculoCadastroService(AppDbContext db, IAuditService audit) : IVeiculoCadastroService
{
    public async Task<PagedResult<VeiculoListaDto>> ListarAsync(
        int page, int pageSize, bool? ativo, uint? idUnidade, string? placa, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = db.Veiculo.AsNoTracking().AsQueryable();
        if (ativo is true) q = q.Where(v => v.Ativo);
        else if (ativo is false) q = q.Where(v => !v.Ativo);
        if (idUnidade is uint uni) q = q.Where(v => v.IdUnidade == uni);
        if (!string.IsNullOrWhiteSpace(placa))
        {
            var norm = VeiculoPlacaUtil.Normalizar(placa);
            q = q.Where(v => v.Placa == norm);
        }

        var total = await q.CountAsync(ct);
        var presentes = (await db.VeiculoMovimentacao.AsNoTracking()
            .Select(m => m.IdVeiculo)
            .ToListAsync(ct)).ToHashSet();

        var veiculos = await q.OrderBy(v => v.Placa).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        var items = await MapListaLoteAsync(veiculos, presentes, ct);

        return new PagedResult<VeiculoListaDto>
        {
            Items = items, TotalCount = total, Page = page, PageSize = pageSize
        };
    }

    public async Task<VeiculoDetalheDto?> ObterAsync(uint idVeiculo, CancellationToken ct = default)
    {
        var v = await db.Veiculo.AsNoTracking().FirstOrDefaultAsync(x => x.IdVeiculo == idVeiculo, ct);
        return v == null ? null : await MapDetalheAsync(v, ct);
    }

    public async Task<VeiculoDetalheDto?> PesquisarPorPlacaAsync(string placa, CancellationToken ct = default)
    {
        var norm = VeiculoPlacaUtil.Normalizar(placa);
        var v = await EncontrarPorPlacaAsync(norm, ct);
        return v == null ? null : await MapDetalheAsync(v, ct);
    }

    public Task<VeiculoDetalheDto> CriarAsync(VeiculoCreateRequest req, uint idPessoa, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            var placa = VeiculoPlacaUtil.Normalizar(req.Placa);
            VeiculoModuloSupport.GarantirCor(req.Cor);
            await VeiculoModuloSupport.GarantirModeloAtivoAsync(db, req.IdVeiculoModelo, ct);
            await VeiculoModuloSupport.GarantirUnidadeTenantAsync(db, req.IdUnidade, ct);

            var existente = await EncontrarPorPlacaAsync(placa, ct);
            if (existente is { Ativo: true })
                throw new ArgumentException(VeiculoMensagensPadrao.PlacaJaCadastrada);
            if (existente is { Ativo: false })
            {
                if (!req.ConfirmarRestauracao)
                    throw new ArgumentException(VeiculoMensagensPadrao.PlacaInativaReativar);
                return await AtualizarEntidadeAsync(existente, req.IdUnidade, req.IdVeiculoModelo, req.Cor, true, placa, idPessoa, ct);
            }

            var tenant = db.CurrentTenantId;
            var entity = new Veiculo
            {
                IdCondominio = tenant,
                Placa = placa,
                IdUnidade = req.IdUnidade,
                IdVeiculoModelo = req.IdVeiculoModelo,
                Cor = req.Cor,
                Ativo = req.Ativo
            };
            db.Veiculo.Add(entity);
            await db.SaveChangesAsync(ct);
            return await MapDetalheAsync(entity, ct);
        }, ct);

    public Task<VeiculoDetalheDto?> AtualizarAsync(uint id, VeiculoUpdateRequest req, uint idPessoa, CancellationToken ct = default) =>
        EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            var entity = await db.Veiculo.FirstOrDefaultAsync(v => v.IdVeiculo == id, ct);
            if (entity == null) return null;

            var placa = VeiculoPlacaUtil.Normalizar(req.Placa);
            VeiculoModuloSupport.GarantirCor(req.Cor);
            await VeiculoModuloSupport.GarantirModeloAtivoAsync(db, req.IdVeiculoModelo, ct);
            await VeiculoModuloSupport.GarantirUnidadeTenantAsync(db, req.IdUnidade, ct);

            var outro = await EncontrarPorPlacaAsync(placa, ct);
            if (outro != null && outro.IdVeiculo != id)
                throw new ArgumentException(VeiculoMensagensPadrao.PlacaJaCadastrada);

            return await AtualizarEntidadeAsync(
                entity, req.IdUnidade, req.IdVeiculoModelo, req.Cor, req.Ativo, placa, idPessoa, ct);
        }, ct);

    private async Task<VeiculoDetalheDto> AtualizarEntidadeAsync(
        Veiculo entity, uint? idUnidade, uint idModelo, byte cor, bool ativo, string placa,
        uint idPessoa, CancellationToken ct)
    {
        var placaAntiga = entity.Placa;
        var unidadeAntiga = entity.IdUnidade;

        entity.Placa = placa;
        entity.IdUnidade = idUnidade;
        entity.IdVeiculoModelo = idModelo;
        entity.Cor = cor;
        entity.Ativo = ativo;

        if (!VeiculoPlacaUtil.MesmaPlaca(placaAntiga, placa))
        {
            audit.EnfileirarAcao("Veiculo", entity.IdVeiculo.ToString(), AuditoriaAcoes.TrocarPlaca,
                new { placaAnterior = placaAntiga, placaNova = placa });
        }

        if (unidadeAntiga != idUnidade)
        {
            audit.EnfileirarAcao("Veiculo", entity.IdVeiculo.ToString(), AuditoriaAcoes.TransferirUnidade,
                new { idUnidadeAnterior = unidadeAntiga, idUnidadeNova = idUnidade });
        }

        await db.SaveChangesAsync(ct);
        return await MapDetalheAsync(entity, ct);
    }

    private async Task<Veiculo?> EncontrarPorPlacaAsync(string placaNormalizada, CancellationToken ct)
    {
        var exato = await db.Veiculo.AsNoTracking()
            .FirstOrDefaultAsync(v => v.Placa == placaNormalizada, ct);
        if (exato != null)
            return exato;

        if (VeiculoPlacaUtil.EhPlacaPadrao(placaNormalizada))
        {
            var prefixo = placaNormalizada.Length >= 3 ? placaNormalizada[..3] : placaNormalizada;
            var candidatos = await db.Veiculo.AsNoTracking()
                .Where(v => v.Placa != null && v.Placa.StartsWith(prefixo))
                .ToListAsync(ct);
            return candidatos.FirstOrDefault(v => VeiculoPlacaUtil.MesmaPlaca(v.Placa, placaNormalizada));
        }

        var identificacao = placaNormalizada.Trim();
        return await db.Veiculo.AsNoTracking()
            .FirstOrDefaultAsync(v => v.Placa == identificacao, ct);
    }

    private async Task<IReadOnlyList<VeiculoListaDto>> MapListaLoteAsync(
        IReadOnlyList<Veiculo> veiculos, HashSet<uint> presentes, CancellationToken ct)
    {
        if (veiculos.Count == 0)
            return Array.Empty<VeiculoListaDto>();

        var idsModelo = veiculos.Select(v => v.IdVeiculoModelo).Distinct().ToList();
        var modelos = await db.VeiculoModelo.AsNoTracking()
            .Where(m => idsModelo.Contains(m.IdVeiculoModelo))
            .Include(m => m.Fabricante)
            .Include(m => m.Tipo)
            .ToDictionaryAsync(m => m.IdVeiculoModelo, ct);

        var tenantId = db.CurrentTenantId;
        var rotulosUnidade = await RotulosUnidadeLoteAsync(
            veiculos.Where(v => v.IdUnidade != null).Select(v => v.IdUnidade!.Value).Distinct(), tenantId, ct);

        var items = new List<VeiculoListaDto>(veiculos.Count);
        foreach (var v in veiculos)
        {
            if (!modelos.TryGetValue(v.IdVeiculoModelo, out var modelo))
                throw new InvalidOperationException($"Modelo {v.IdVeiculoModelo} não encontrado para o veículo {v.IdVeiculo}.");

            string? unidadeRotulo = null;
            if (v.IdUnidade is uint idUni)
                rotulosUnidade.TryGetValue(idUni, out unidadeRotulo);

            var fabricanteNome = modelo.Fabricante?.Nome ?? string.Empty;
            var modeloNome = modelo.Nome ?? string.Empty;
            items.Add(new VeiculoListaDto
            {
                IdVeiculo = v.IdVeiculo,
                Placa = v.Placa,
                IdUnidade = v.IdUnidade,
                UnidadeRotulo = unidadeRotulo,
                IdVeiculoModelo = v.IdVeiculoModelo,
                ModeloNome = modeloNome,
                FabricanteNome = fabricanteNome,
                DescricaoModelo = VeiculoExibicao.FormatarDescricaoModelo(fabricanteNome, modeloNome),
                TipoNome = modelo.Tipo?.Nome ?? string.Empty,
                Cor = v.Cor,
                Ativo = v.Ativo,
                Presente = presentes.Contains(v.IdVeiculo)
            });
        }

        return items;
    }

    private async Task<VeiculoListaDto> MapListaAsync(Veiculo v, bool presente, CancellationToken ct)
    {
        var items = await MapListaLoteAsync(new List<Veiculo> { v }, new HashSet<uint>(presente ? new[] { v.IdVeiculo } : Array.Empty<uint>()), ct);
        return items[0];
    }

    private async Task<IReadOnlyDictionary<uint, string>> RotulosUnidadeLoteAsync(
        IEnumerable<uint> idsUnidade, uint idCondominio, CancellationToken ct)
    {
        var ids = idsUnidade.Distinct().ToList();
        if (ids.Count == 0)
            return new Dictionary<uint, string>();

        var unidades = await db.Unidade.AsNoTracking()
            .Where(u => ids.Contains(u.IdUnidade!.Value))
            .Select(u => new { u.IdUnidade, u.IdBloco, u.Numero })
            .ToListAsync(ct);

        var idsBloco = unidades.Where(u => u.IdBloco != null).Select(u => u.IdBloco!.Value).Distinct().ToList();
        var blocos = idsBloco.Count == 0
            ? new Dictionary<uint, string?>()
            : await db.Bloco.AsNoTracking()
                .Where(b => idsBloco.Contains(b.IdBloco!.Value))
                .ToDictionaryAsync(b => b.IdBloco!.Value, b => b.Descricao, ct);

        var map = new Dictionary<uint, string>();
        foreach (var u in unidades)
        {
            if (u.IdUnidade is not uint id) continue;
            string? bloco = u.IdBloco is uint idBloco && blocos.TryGetValue(idBloco, out var d) ? d : null;
            map[id] = UnidadeExibicao.FormatarDescricaoExibicao(bloco, u.Numero, id);
        }

        return map;
    }

    private async Task<VeiculoDetalheDto> MapDetalheAsync(Veiculo v, CancellationToken ct)
    {
        var mov = await db.VeiculoMovimentacao.AsNoTracking()
            .FirstOrDefaultAsync(m => m.IdVeiculo == v.IdVeiculo, ct);
        var lista = await MapListaAsync(v, mov != null, ct);
        return new VeiculoDetalheDto
        {
            IdVeiculo = lista.IdVeiculo,
            Placa = lista.Placa,
            IdUnidade = lista.IdUnidade,
            UnidadeRotulo = lista.UnidadeRotulo,
            IdVeiculoModelo = lista.IdVeiculoModelo,
            ModeloNome = lista.ModeloNome,
            FabricanteNome = lista.FabricanteNome,
            DescricaoModelo = lista.DescricaoModelo,
            TipoNome = lista.TipoNome,
            Cor = lista.Cor,
            Ativo = lista.Ativo,
            Presente = lista.Presente,
            IdMovimentacaoAberta = mov?.IdVeiculoMovimentacao,
            DataHoraEntrada = mov?.DataHoraEntrada
        };
    }
}