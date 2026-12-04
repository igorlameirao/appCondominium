using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Notificacoes;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services;

public sealed class EncomendaNotificacaoService : IEncomendaNotificacaoService
{
    private readonly AppDbContext _db;
    private readonly ICondominioContext _tenant;
    private readonly IPreferenciaNotificacaoService _preferencias;
    private readonly IEmailQueuePump _emailQueuePump;
    private readonly ILogger<EncomendaNotificacaoService> _logger;

    public EncomendaNotificacaoService(
        AppDbContext db,
        ICondominioContext tenant,
        IPreferenciaNotificacaoService preferencias,
        IEmailQueuePump emailQueuePump,
        ILogger<EncomendaNotificacaoService> logger)
    {
        _db = db;
        _tenant = tenant;
        _preferencias = preferencias;
        _emailQueuePump = emailQueuePump;
        _logger = logger;
    }

    public Task NotificarRecebidaAsync(ulong idGuardaEncomenda, CancellationToken ct = default)
        => ProcessarAsync(idGuardaEncomenda, EncomendaNotificacaoTipos.Recebida, ct);

    public Task NotificarRetiradaAsync(ulong idGuardaEncomenda, CancellationToken ct = default)
        => ProcessarAsync(idGuardaEncomenda, EncomendaNotificacaoTipos.Retirada, ct);

    public void RegistrarPendenteEnfileiramento(
        ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, DateTime dataCriacao)
    {
        var jaExiste = _db.EncomendaNotificacaoEmail.Local.Any(n =>
            n.IdGuardaEncomenda == idGuardaEncomenda && n.CodigoTipo == codigoTipo);
        if (jaExiste)
            return;

        _db.EncomendaNotificacaoEmail.Add(new EncomendaNotificacaoEmail
        {
            IdCondominio = idCondominio,
            IdGuardaEncomenda = idGuardaEncomenda,
            CodigoTipo = codigoTipo,
            Situacao = EncomendaNotificacaoSituacao.PendenteEnfileiramento,
            DataCriacao = dataCriacao
        });
    }

    public async Task<int> ReprocessarEnfileiramentosPendentesAsync(int maxItens = 20, CancellationToken ct = default)
    {
        var limite = Math.Clamp(maxItens, 1, 100);
        var pendentes = await _db.EncomendaNotificacaoEmail.IgnoreQueryFilters()
            .Where(n => n.Situacao == EncomendaNotificacaoSituacao.PendenteEnfileiramento
                || n.Situacao == EncomendaNotificacaoSituacao.Parcial)
            .OrderBy(n => n.DataCriacao)
            .Take(limite)
            .ToListAsync(ct);

        if (pendentes.Count == 0)
            return 0;

        var prefetch = await CriarPrefetchAsync(pendentes, ct);

        var processados = 0;
        foreach (var registro in pendentes)
        {
            _tenant.SetCondominio(registro.IdCondominio);
            try
            {
                if (await JaConcluidoAsync(registro, ct))
                    continue;

                await TentarEnfileirarAsync(registro, ct, prefetch);
                processados++;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex,
                    "Falha ao reprocessar notificação {Codigo} da encomenda {IdEncomenda}",
                    registro.CodigoTipo, registro.IdGuardaEncomenda);
            }
        }

        return processados;
    }

    private async Task ProcessarAsync(ulong idGuardaEncomenda, string codigoTipo, CancellationToken ct)
    {
        var idCondominio = _tenant.RequireTenantId();

        var registro = await ReservarIdempotenciaAsync(idGuardaEncomenda, codigoTipo, idCondominio, ct);
        if (await JaConcluidoAsync(registro, ct))
            return;

        try
        {
            await TentarEnfileirarAsync(registro, ct, prefetch: null);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex,
                "Falha ao enfileirar notificação {Codigo} da encomenda {IdEncomenda}",
                codigoTipo, idGuardaEncomenda);
        }
    }

    private static string MontarChaveIdempotencia(ulong idOutbox, uint idPessoa) =>
        $"ENC-{idOutbox}-{idPessoa}";

    private async Task<bool> JaConcluidoAsync(EncomendaNotificacaoEmail registro, CancellationToken ct)
    {
        if (registro.Situacao == EncomendaNotificacaoSituacao.Ignorado)
            return true;

        if (registro.IdEncomendaNotificacaoEmail is not ulong idOutbox)
            return registro.Situacao == EncomendaNotificacaoSituacao.Enfileirado
                && registro.IdEmailQueue is > 0;

        var temFilhas = await _db.EncomendaNotificacaoEmailDestinatario
            .AnyAsync(d => d.IdEncomendaNotificacaoEmail == idOutbox, ct);

        // Legado: pai com IdEmailQueue preenchido (fluxo monodestinatário) não reprocessa, qualquer Situacao.
        if (!temFilhas && registro.IdEmailQueue is > 0)
            return true;

        if (!temFilhas && registro.Situacao == EncomendaNotificacaoSituacao.Enfileirado)
            return true;

        if (registro.Situacao == EncomendaNotificacaoSituacao.Enfileirado && temFilhas)
        {
            var abertas = await _db.EncomendaNotificacaoEmailDestinatario
                .AnyAsync(d => d.IdEncomendaNotificacaoEmail == idOutbox
                    && EncomendaNotificacaoEmailDestinatarioSituacao.PrecisaProcessar(d.Situacao), ct);
            return !abertas;
        }

        return false;
    }

    private async Task<EncomendaNotificacaoEmail> ReservarIdempotenciaAsync(
        ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, CancellationToken ct)
    {
        var existente = await _db.EncomendaNotificacaoEmail
            .FirstOrDefaultAsync(n => n.IdGuardaEncomenda == idGuardaEncomenda && n.CodigoTipo == codigoTipo, ct);
        if (existente is not null)
            return existente;

        var novo = new EncomendaNotificacaoEmail
        {
            IdCondominio = idCondominio,
            IdGuardaEncomenda = idGuardaEncomenda,
            CodigoTipo = codigoTipo,
            Situacao = EncomendaNotificacaoSituacao.PendenteEnfileiramento,
            DataCriacao = DateTime.UtcNow
        };
        _db.EncomendaNotificacaoEmail.Add(novo);

        try
        {
            await _db.SaveChangesAsync(ct);
            return novo;
        }
        catch (DbUpdateException)
        {
            return await _db.EncomendaNotificacaoEmail
                .FirstAsync(n => n.IdGuardaEncomenda == idGuardaEncomenda && n.CodigoTipo == codigoTipo, ct);
        }
    }

    private async Task TentarEnfileirarAsync(
        EncomendaNotificacaoEmail registro, CancellationToken ct, EnfileiramentoPrefetch? prefetch)
    {
        if (await JaConcluidoAsync(registro, ct))
            return;

        if (registro.IdEncomendaNotificacaoEmail is not ulong idOutbox)
            await _db.SaveChangesAsync(ct);

        idOutbox = registro.IdEncomendaNotificacaoEmail!.Value;

        GuardaEncomenda? encomenda = null;
        if (prefetch?.Encomendas.TryGetValue(registro.IdGuardaEncomenda, out var encPre) == true)
            encomenda = encPre;
        else
        {
            encomenda = await _db.GuardaEncomenda.IgnoreQueryFilters()
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == registro.IdGuardaEncomenda
                    && e.IdCondominio == registro.IdCondominio, ct);
        }

        if (encomenda is null || encomenda.IdVinculoDestinatario is not uint idVinculo)
        {
            await MarcarIgnoradoAsync(registro, ct);
            return;
        }

        var idPessoas = await NotificacaoEncomendaDelegadoElegibilidade.ResolverPessoasParaNotificacaoAsync(
            _db, registro.IdCondominio, idVinculo, encomenda.IdUnidade, ct);
        if (idPessoas.Count == 0)
        {
            await MarcarIgnoradoAsync(registro, ct);
            return;
        }

        uint? idTitular = null;
        if (prefetch?.Vinculos.TryGetValue(idVinculo, out var vPre) == true)
            idTitular = vPre.IdPessoa;
        else
        {
            idTitular = await _db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
                .Where(v => v.IdVinculo == idVinculo)
                .Select(v => v.IdPessoa)
                .FirstOrDefaultAsync(ct);
        }

        var nomeTitular = idTitular is uint idT
            ? prefetch?.NomePorPessoa.GetValueOrDefault(idT)
                ?? await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                    .Where(p => p.IdPessoa == idT).Select(p => p.Nome).FirstOrDefaultAsync(ct)
            : null;

        await SincronizarFilhasAsync(idOutbox, idPessoas, ct);
        var filhas = await _db.EncomendaNotificacaoEmailDestinatario
            .Where(d => d.IdEncomendaNotificacaoEmail == idOutbox)
            .ToListAsync(ct);

        var contexto = await CarregarContextoMensagemAsync(registro, encomenda, prefetch, ct);

        foreach (var filha in filhas.Where(f => EncomendaNotificacaoEmailDestinatarioSituacao.PrecisaProcessar(f.Situacao)))
        {
            await ProcessarFilhaAsync(
                registro, filha, encomenda, contexto, nomeTitular, idTitular, ct);
        }

        registro.Situacao = CalcularSituacaoPai(filhas);
        registro.IdEmailQueue = null;
        await _db.SaveChangesAsync(ct);
        _emailQueuePump.Pulse();
    }

    private async Task SincronizarFilhasAsync(ulong idOutbox, IReadOnlyList<uint> idPessoas, CancellationToken ct)
    {
        var existentes = await _db.EncomendaNotificacaoEmailDestinatario
            .Where(d => d.IdEncomendaNotificacaoEmail == idOutbox)
            .ToListAsync(ct);

        var conjunto = idPessoas.ToHashSet();
        var agora = DateTime.UtcNow;

        foreach (var filha in existentes)
        {
            if (conjunto.Contains(filha.IdPessoa))
                continue;

            if (filha.Situacao == EncomendaNotificacaoEmailDestinatarioSituacao.Enfileirado)
                continue;

            _db.EncomendaNotificacaoEmailDestinatario.Remove(filha);
        }

        var ja = existentes.Where(e => conjunto.Contains(e.IdPessoa)).Select(e => e.IdPessoa).ToHashSet();
        foreach (var idPessoa in idPessoas)
        {
            if (ja.Contains(idPessoa))
                continue;

            var chave = MontarChaveIdempotencia(idOutbox, idPessoa);
            _db.EncomendaNotificacaoEmailDestinatario.Add(new EncomendaNotificacaoEmailDestinatario
            {
                IdEncomendaNotificacaoEmail = idOutbox,
                IdPessoa = idPessoa,
                ChaveIdempotencia = chave,
                Situacao = EncomendaNotificacaoEmailDestinatarioSituacao.PendenteEnfileiramento,
                DataCriacao = agora
            });
        }

        await _db.SaveChangesAsync(ct);
    }

    private async Task ProcessarFilhaAsync(
        EncomendaNotificacaoEmail registro,
        EncomendaNotificacaoEmailDestinatario filha,
        GuardaEncomenda encomenda,
        ContextoMensagem contexto,
        string? nomeTitular,
        uint? idTitular,
        CancellationToken ct)
    {
        if (filha.Situacao == EncomendaNotificacaoEmailDestinatarioSituacao.Enfileirado
            && filha.IdEmailQueue is > 0)
            return;

        if (await ReconciliarFilaExistenteAsync(filha, ct))
            return;

        var emailAtivo = await _preferencias.CanalAtivoAsync(
            filha.IdPessoa, registro.CodigoTipo, NotificacaoCanal.Email, ct);
        if (!emailAtivo)
        {
            filha.Situacao = EncomendaNotificacaoEmailDestinatarioSituacao.Ignorado;
            return;
        }

        var emailDestino = contexto.EmailPorPessoa.GetValueOrDefault(filha.IdPessoa)
            ?? await ObterEmailValidoAsync(filha.IdPessoa, ct);
        if (emailDestino is null)
        {
            filha.Situacao = EncomendaNotificacaoEmailDestinatarioSituacao.Ignorado;
            return;
        }

        var nomeDestinatario = contexto.NomePorPessoa.GetValueOrDefault(filha.IdPessoa) ?? "Morador";
        var nomeMoradorEncomenda = nomeTitular?.Trim();

        string html;
        string texto;
        string assunto;
        if (registro.CodigoTipo == EncomendaNotificacaoTipos.Recebida)
        {
            var quando = encomenda.DataHoraEntrada ?? DateTime.UtcNow;
            (html, texto, assunto) = EncomendaEmailTemplate.Recebida(
                nomeDestinatario.Trim(),
                contexto.NomeCondominio,
                contexto.CodigoEncomenda,
                contexto.UnidadeExibicao,
                quando,
                encomenda.Transportadora,
                nomeMoradorEncomenda);
        }
        else if (registro.CodigoTipo == EncomendaNotificacaoTipos.Retirada)
        {
            var quando = encomenda.DataHoraRetirada ?? DateTime.UtcNow;
            (html, texto, assunto) = EncomendaEmailTemplate.Retirada(
                nomeDestinatario.Trim(),
                contexto.NomeCondominio,
                contexto.CodigoEncomenda,
                contexto.UnidadeExibicao,
                quando,
                nomeMoradorEncomenda);
        }
        else
        {
            filha.Situacao = EncomendaNotificacaoEmailDestinatarioSituacao.Ignorado;
            return;
        }

        try
        {
            await EfTransacaoCompativel.ExecutarAsync(_db, async () =>
            {
                var fila = new EmailQueue
                {
                    Destinatario = emailDestino,
                    Assunto = assunto,
                    Corpo = html,
                    CorpoHtml = true,
                    Status = EmailQueueStatus.Pendente,
                    DataCriacao = DateTime.UtcNow,
                    ChaveIdempotencia = filha.ChaveIdempotencia
                };
                _db.EmailQueues.Add(fila);
                await _db.SaveChangesAsync(ct);

                filha.IdEmailQueue = fila.Id;
                filha.Situacao = EncomendaNotificacaoEmailDestinatarioSituacao.Enfileirado;
                filha.DataUltimaTentativa = DateTime.UtcNow;
                await _db.SaveChangesAsync(ct);
            }, ct);
        }
        catch (DbUpdateException)
        {
            if (await ReconciliarFilaExistenteAsync(filha, ct))
                return;

            filha.Situacao = EncomendaNotificacaoEmailDestinatarioSituacao.FalhaEnfileiramento;
            filha.DataUltimaTentativa = DateTime.UtcNow;
        }
        catch (Exception)
        {
            filha.Situacao = EncomendaNotificacaoEmailDestinatarioSituacao.FalhaEnfileiramento;
            filha.DataUltimaTentativa = DateTime.UtcNow;
        }
    }

    private async Task<bool> ReconciliarFilaExistenteAsync(
        EncomendaNotificacaoEmailDestinatario filha, CancellationToken ct)
    {
        var existente = await _db.EmailQueues.AsNoTracking()
            .FirstOrDefaultAsync(q => q.ChaveIdempotencia == filha.ChaveIdempotencia, ct);
        if (existente is null)
            return false;

        filha.IdEmailQueue = existente.Id;
        filha.Situacao = EncomendaNotificacaoEmailDestinatarioSituacao.Enfileirado;
        filha.DataUltimaTentativa = DateTime.UtcNow;
        return true;
    }

    private static string CalcularSituacaoPai(IReadOnlyList<EncomendaNotificacaoEmailDestinatario> filhas)
    {
        if (filhas.Count == 0)
            return EncomendaNotificacaoSituacao.Ignorado;

        var algumEnfileirado = filhas.Any(f => f.Situacao == EncomendaNotificacaoEmailDestinatarioSituacao.Enfileirado);
        var algumAberto = filhas.Any(f => EncomendaNotificacaoEmailDestinatarioSituacao.PrecisaProcessar(f.Situacao));

        if (filhas.All(f => f.Situacao == EncomendaNotificacaoEmailDestinatarioSituacao.Ignorado))
            return EncomendaNotificacaoSituacao.Ignorado;

        if (algumEnfileirado && algumAberto)
            return EncomendaNotificacaoSituacao.Parcial;

        if (algumEnfileirado && !algumAberto)
            return EncomendaNotificacaoSituacao.Enfileirado;

        if (!algumEnfileirado && algumAberto)
            return EncomendaNotificacaoSituacao.PendenteEnfileiramento;

        return EncomendaNotificacaoSituacao.Ignorado;
    }

    private async Task<ContextoMensagem> CarregarContextoMensagemAsync(
        EncomendaNotificacaoEmail registro,
        GuardaEncomenda encomenda,
        EnfileiramentoPrefetch? prefetch,
        CancellationToken ct)
    {
        var nomeCondominio = prefetch?.NomesCondominio.GetValueOrDefault(registro.IdCondominio)
            ?? await _db.Condominio.IgnoreQueryFilters().AsNoTracking()
                .Where(c => c.IdCondominio == registro.IdCondominio)
                .Select(c => c.Nome)
                .FirstOrDefaultAsync(ct) ?? "Condomínio";

        string unidadeExibicao = "#";
        if (encomenda.IdUnidade is uint idUnidade)
        {
            Unidade? unidade = null;
            if (prefetch?.Unidades.TryGetValue(idUnidade, out var uPre) == true)
                unidade = uPre;
            else
            {
                unidade = await _db.Unidade.IgnoreQueryFilters().AsNoTracking()
                    .FirstOrDefaultAsync(u => u.IdUnidade == idUnidade, ct);
            }

            string? blocoDesc = null;
            if (unidade?.IdBloco is uint idBloco)
            {
                if (prefetch?.DescricoesBloco.TryGetValue(idBloco, out var blocoPre) == true)
                    blocoDesc = blocoPre;
                else
                {
                    blocoDesc = await _db.Bloco.IgnoreQueryFilters().AsNoTracking()
                        .Where(b => b.IdBloco == idBloco && b.IdCondominio == registro.IdCondominio)
                        .Select(b => b.Descricao)
                        .FirstOrDefaultAsync(ct);
                }
            }

            unidadeExibicao = UnidadeExibicao.FormatarDescricaoExibicao(
                blocoDesc, unidade?.Numero, idUnidade);
        }

        var codigoEncomenda = encomenda.CodigoEncomenda?.Trim() ?? $"#{registro.IdGuardaEncomenda}";
        return new ContextoMensagem(
            nomeCondominio.Trim(),
            codigoEncomenda,
            unidadeExibicao,
            prefetch?.NomePorPessoa ?? new Dictionary<uint, string?>(),
            prefetch?.EmailPorPessoa ?? new Dictionary<uint, string?>());
    }

    private async Task<EnfileiramentoPrefetch> CriarPrefetchAsync(
        IReadOnlyList<EncomendaNotificacaoEmail> pendentes, CancellationToken ct)
    {
        var idsEnc = pendentes.Select(p => p.IdGuardaEncomenda).Distinct().ToList();
        var encomendas = await _db.GuardaEncomenda.IgnoreQueryFilters().AsNoTracking()
            .Where(e => idsEnc.Contains(e.IdGuardaEncomenda!.Value))
            .ToDictionaryAsync(e => e.IdGuardaEncomenda!.Value, ct);

        var idsVinculo = encomendas.Values
            .Where(e => e.IdVinculoDestinatario is uint)
            .Select(e => e.IdVinculoDestinatario!.Value)
            .Distinct()
            .ToList();

        var vinculos = idsVinculo.Count == 0
            ? new Dictionary<uint, PessoaVinculo>()
            : await _db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
                .Where(v => idsVinculo.Contains(v.IdVinculo!.Value))
                .ToDictionaryAsync(v => v.IdVinculo!.Value, ct);

        var idPessoasEnc = new HashSet<uint>();
        foreach (var enc in encomendas.Values)
        {
            if (enc.IdVinculoDestinatario is not uint idVinc)
                continue;
            if (enc.IdCondominio is not uint idCondominioEnc)
                continue;
            var resolved = await NotificacaoEncomendaDelegadoElegibilidade.ResolverPessoasParaNotificacaoAsync(
                _db, idCondominioEnc, idVinc, enc.IdUnidade, ct);
            foreach (var id in resolved)
                idPessoasEnc.Add(id);
        }

        var idsPessoa = idPessoasEnc.ToList();

        var nomesPessoa = idsPessoa.Count == 0
            ? new Dictionary<uint, string?>()
            : await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                .Where(p => idsPessoa.Contains(p.IdPessoa!.Value))
                .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome, ct);

        var emailsPessoa = idsPessoa.Count == 0
            ? new Dictionary<uint, string?>()
            : await _db.Pessoafisica.IgnoreQueryFilters().AsNoTracking()
                .Where(p => idsPessoa.Contains(p.IdPessoa!.Value))
                .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Email, ct);

        var emailPorPessoa = new Dictionary<uint, string?>();
        var nomePorPessoa = new Dictionary<uint, string?>();
        foreach (var idPessoa in idsPessoa)
        {
            nomePorPessoa[idPessoa] = nomesPessoa.GetValueOrDefault(idPessoa);
            emailPorPessoa[idPessoa] = NormalizarEmail(emailsPessoa.GetValueOrDefault(idPessoa));
        }

        var idsCondominio = pendentes.Select(p => p.IdCondominio).Distinct().ToList();
        var nomesCondominio = await _db.Condominio.IgnoreQueryFilters().AsNoTracking()
            .Where(c => idsCondominio.Contains(c.IdCondominio!.Value))
            .ToDictionaryAsync(c => c.IdCondominio!.Value, c => c.Nome ?? "Condomínio", ct);

        var idsUnidade = encomendas.Values
            .Where(e => e.IdUnidade is uint)
            .Select(e => e.IdUnidade!.Value)
            .Distinct()
            .ToList();

        var unidades = idsUnidade.Count == 0
            ? new Dictionary<uint, Unidade>()
            : await _db.Unidade.IgnoreQueryFilters().AsNoTracking()
                .Where(u => idsUnidade.Contains(u.IdUnidade!.Value))
                .ToDictionaryAsync(u => u.IdUnidade!.Value, ct);

        var idsBloco = unidades.Values
            .Where(u => u.IdBloco is uint)
            .Select(u => u.IdBloco!.Value)
            .Distinct()
            .ToList();

        var descricoesBloco = idsBloco.Count == 0
            ? new Dictionary<uint, string?>()
            : await _db.Bloco.IgnoreQueryFilters().AsNoTracking()
                .Where(b => idsBloco.Contains(b.IdBloco!.Value))
                .ToDictionaryAsync(b => b.IdBloco!.Value, b => b.Descricao, ct);

        return new EnfileiramentoPrefetch(
            encomendas, vinculos, nomesCondominio, unidades, descricoesBloco, nomePorPessoa, emailPorPessoa);
    }

    private async Task MarcarIgnoradoAsync(EncomendaNotificacaoEmail registro, CancellationToken ct)
    {
        registro.Situacao = EncomendaNotificacaoSituacao.Ignorado;
        await _db.SaveChangesAsync(ct);
    }

    private async Task<string?> ObterEmailValidoAsync(uint idPessoa, CancellationToken ct)
    {
        var bruto = await _db.Pessoafisica.IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.IdPessoa == idPessoa)
            .Select(p => p.Email)
            .FirstOrDefaultAsync(ct);
        return NormalizarEmail(bruto);
    }

    private static string? NormalizarEmail(string? bruto)
    {
        if (string.IsNullOrWhiteSpace(bruto))
            return null;
        var normalizado = bruto.Trim().ToLowerInvariant();
        return normalizado.Contains('@') ? normalizado : null;
    }

    private sealed record ContextoMensagem(
        string NomeCondominio,
        string CodigoEncomenda,
        string UnidadeExibicao,
        Dictionary<uint, string?> NomePorPessoa,
        Dictionary<uint, string?> EmailPorPessoa);

    private sealed class EnfileiramentoPrefetch
    {
        public EnfileiramentoPrefetch(
            Dictionary<ulong, GuardaEncomenda> encomendas,
            Dictionary<uint, PessoaVinculo> vinculos,
            Dictionary<uint, string> nomesCondominio,
            Dictionary<uint, Unidade> unidades,
            Dictionary<uint, string?> descricoesBloco,
            Dictionary<uint, string?> nomePorPessoa,
            Dictionary<uint, string?> emailPorPessoa)
        {
            Encomendas = encomendas;
            Vinculos = vinculos;
            NomesCondominio = nomesCondominio;
            Unidades = unidades;
            DescricoesBloco = descricoesBloco;
            NomePorPessoa = nomePorPessoa;
            EmailPorPessoa = emailPorPessoa;
        }

        public Dictionary<ulong, GuardaEncomenda> Encomendas { get; }
        public Dictionary<uint, PessoaVinculo> Vinculos { get; }
        public Dictionary<uint, string> NomesCondominio { get; }
        public Dictionary<uint, Unidade> Unidades { get; }
        public Dictionary<uint, string?> DescricoesBloco { get; }
        public Dictionary<uint, string?> NomePorPessoa { get; }
        public Dictionary<uint, string?> EmailPorPessoa { get; }
    }
}