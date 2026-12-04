using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Notificacoes;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services;

public sealed class EncomendaNotificacaoPushService : IEncomendaNotificacaoPushService
{
    private readonly AppDbContext _db;
    private readonly ICondominioContext _tenant;
    private readonly IPreferenciaNotificacaoService _preferencias;
    private readonly IFcmMessagingClient _fcm;
    private readonly ILogger<EncomendaNotificacaoPushService> _logger;

    public EncomendaNotificacaoPushService(
        AppDbContext db,
        ICondominioContext tenant,
        IPreferenciaNotificacaoService preferencias,
        IFcmMessagingClient fcm,
        ILogger<EncomendaNotificacaoPushService> logger)
    {
        _db = db;
        _tenant = tenant;
        _preferencias = preferencias;
        _fcm = fcm;
        _logger = logger;
    }

    public void RegistrarPendenteEnvio(
        ulong idGuardaEncomenda, string codigoTipo, uint idCondominio, DateTime dataCriacao)
    {
        var jaExiste = _db.EncomendaNotificacaoPush.Local.Any(n =>
            n.IdGuardaEncomenda == idGuardaEncomenda && n.CodigoTipo == codigoTipo);
        if (jaExiste)
            return;

        _db.EncomendaNotificacaoPush.Add(new EncomendaNotificacaoPush
        {
            IdCondominio = idCondominio,
            IdGuardaEncomenda = idGuardaEncomenda,
            CodigoTipo = codigoTipo,
            Situacao = EncomendaNotificacaoPushSituacao.PendenteEnvio,
            DataCriacao = dataCriacao
        });
    }

    public async Task<int> ReprocessarPendentesAsync(int maxItens = 20, CancellationToken ct = default)
    {
        var limite = Math.Clamp(maxItens, 1, 100);
        var pendentes = await _db.EncomendaNotificacaoPush.IgnoreQueryFilters()
            .Where(n => n.Situacao == EncomendaNotificacaoPushSituacao.PendenteEnvio
                || n.Situacao == EncomendaNotificacaoPushSituacao.Parcial)
            .OrderBy(n => n.DataCriacao)
            .Take(limite)
            .ToListAsync(ct);

        if (pendentes.Count == 0)
            return 0;

        var processados = 0;
        foreach (var outbox in pendentes)
        {
            _tenant.SetCondominio(outbox.IdCondominio);
            try
            {
                await ProcessarOutboxAsync(outbox, ct);
                processados++;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex,
                    "Falha ao processar push {Codigo} da encomenda {IdEncomenda}",
                    outbox.CodigoTipo, outbox.IdGuardaEncomenda);
            }
        }

        return processados;
    }

    private async Task ProcessarOutboxAsync(EncomendaNotificacaoPush outbox, CancellationToken ct)
    {
        if (outbox.Situacao == EncomendaNotificacaoPushSituacao.Concluido
            || outbox.Situacao == EncomendaNotificacaoPushSituacao.Ignorado)
            return;

        var encomenda = await _db.GuardaEncomenda.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == outbox.IdGuardaEncomenda
                && e.IdCondominio == outbox.IdCondominio, ct);
        if (encomenda?.IdVinculoDestinatario is not uint idVinculo)
        {
            await MarcarOutboxIgnoradoAsync(outbox, ct);
            return;
        }

        var idPessoas = await NotificacaoEncomendaDelegadoElegibilidade.ResolverPessoasParaNotificacaoAsync(
            _db, outbox.IdCondominio, idVinculo, encomenda.IdUnidade, ct);
        if (idPessoas.Count == 0)
        {
            await MarcarOutboxIgnoradoAsync(outbox, ct);
            return;
        }

        var idTitular = await _db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .Where(v => v.IdVinculo == idVinculo)
            .Select(v => v.IdPessoa)
            .FirstOrDefaultAsync(ct);

        string? nomeTitular = null;
        if (idTitular is uint idT)
        {
            nomeTitular = await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                .Where(p => p.IdPessoa == idT)
                .Select(p => p.Nome)
                .FirstOrDefaultAsync(ct);
        }

        await GarantirLinhasDestinatarioAsync(outbox, idPessoas, ct);
        var destinatarios = await _db.EncomendaNotificacaoPushDestinatario
            .Where(d => d.IdEncomendaNotificacaoPush == outbox.IdEncomendaNotificacaoPush)
            .ToListAsync(ct);

        var codigoEncomenda = encomenda.CodigoEncomenda?.Trim();
        var dispositivosTodos = await _db.PessoaDispositivoPush.AsNoTracking()
            .Where(d => idPessoas.Contains(d.IdPessoa) && d.Situacao == PessoaDispositivoPushSituacao.Ativo)
            .ToListAsync(ct);

        await GarantirLinhasDispositivoAsync(outbox, dispositivosTodos, ct);
        var linhasDispositivo = await _db.EncomendaNotificacaoPushDispositivo
            .Where(l => l.IdEncomendaNotificacaoPush == outbox.IdEncomendaNotificacaoPush)
            .ToListAsync(ct);

        if (!_fcm.Disponivel)
        {
            foreach (var linha in linhasDispositivo.Where(l => PrecisaEnvio(l.Situacao)))
            {
                linha.Situacao = EncomendaNotificacaoPushDispositivoSituacao.Falha;
                linha.CodigoErro = "fcm_indisponivel";
                linha.DataUltimaTentativa = DateTime.UtcNow;
            }
            outbox.Situacao = EncomendaNotificacaoPushSituacao.Parcial;
            await _db.SaveChangesAsync(ct);
            return;
        }

        var dispositivosPorId = dispositivosTodos.ToDictionary(d => d.IdPessoaDispositivoPush!.Value);
        var dispositivosPorPessoa = dispositivosTodos
            .GroupBy(d => d.IdPessoa)
            .ToDictionary(g => g.Key, g => g.ToList());

        foreach (var dest in destinatarios.Where(d => !EncomendaNotificacaoPushDestinatarioSituacao.Terminal(d.Situacao)))
        {
            var pushAtivo = await _preferencias.CanalAtivoAsync(
                dest.IdPessoa, outbox.CodigoTipo, NotificacaoCanal.Push, ct);
            if (!pushAtivo || !dispositivosPorPessoa.TryGetValue(dest.IdPessoa, out var disps) || disps.Count == 0)
            {
                dest.Situacao = EncomendaNotificacaoPushDestinatarioSituacao.Ignorado;
                dest.DataUltimaTentativa = DateTime.UtcNow;
                continue;
            }

            var idsDispPessoa = disps.Select(d => d.IdPessoaDispositivoPush!.Value).ToHashSet();
            var linhasPessoa = linhasDispositivo
                .Where(l => idsDispPessoa.Contains(l.IdPessoaDispositivoPush))
                .ToList();

            foreach (var linha in linhasPessoa.Where(l => PrecisaEnvio(l.Situacao)))
            {
                if (!dispositivosPorId.TryGetValue(linha.IdPessoaDispositivoPush, out var disp))
                {
                    linha.Situacao = EncomendaNotificacaoPushDispositivoSituacao.Ignorado;
                    continue;
                }

                var nomeMorador = idTitular is uint tit && dest.IdPessoa == tit
                    ? null
                    : nomeTitular?.Trim();

                var resultado = await _fcm.EnviarEncomendaAsync(new FcmEncomendaNotificationRequest(
                    disp.FcmToken,
                    outbox.CodigoTipo,
                    outbox.IdCondominio,
                    outbox.IdGuardaEncomenda,
                    codigoEncomenda,
                    nomeMorador), ct);

                linha.DataUltimaTentativa = DateTime.UtcNow;
                if (resultado.Aceito)
                {
                    linha.Situacao = EncomendaNotificacaoPushDispositivoSituacao.AceitoFcm;
                    linha.FcmMessageId = resultado.MessageId;
                    linha.CodigoErro = null;
                }
                else
                {
                    linha.Situacao = EncomendaNotificacaoPushDispositivoSituacao.Falha;
                    linha.CodigoErro = resultado.CodigoErro;
                    if (resultado.TokenInvalido)
                        await DesativarDispositivoAsync(disp.IdPessoaDispositivoPush!.Value, ct);
                }
            }

            dest.Situacao = CalcularSituacaoDestinatario(linhasPessoa);
            dest.DataUltimaTentativa = DateTime.UtcNow;
        }

        outbox.Situacao = CalcularSituacaoAgregada(destinatarios, linhasDispositivo);
        await _db.SaveChangesAsync(ct);
    }

    private static string CalcularSituacaoDestinatario(IReadOnlyList<EncomendaNotificacaoPushDispositivo> linhas)
    {
        if (linhas.Count == 0)
            return EncomendaNotificacaoPushDestinatarioSituacao.Ignorado;

        var pendentesOuFalha = linhas.Any(l =>
            l.Situacao is EncomendaNotificacaoPushDispositivoSituacao.Pendente
                or EncomendaNotificacaoPushDispositivoSituacao.Falha);
        var algumAceito = linhas.Any(l => l.Situacao == EncomendaNotificacaoPushDispositivoSituacao.AceitoFcm);

        if (!pendentesOuFalha && algumAceito)
            return EncomendaNotificacaoPushDestinatarioSituacao.Concluido;
        if (algumAceito)
            return EncomendaNotificacaoPushDestinatarioSituacao.Parcial;
        if (pendentesOuFalha)
            return EncomendaNotificacaoPushDestinatarioSituacao.Pendente;
        return EncomendaNotificacaoPushDestinatarioSituacao.Ignorado;
    }

    private static string CalcularSituacaoAgregada(
        IReadOnlyList<EncomendaNotificacaoPushDestinatario> destinatarios,
        IReadOnlyList<EncomendaNotificacaoPushDispositivo> linhas)
    {
        if (destinatarios.Count == 0)
            return EncomendaNotificacaoPushSituacao.Ignorado;

        if (destinatarios.All(d => d.Situacao == EncomendaNotificacaoPushDestinatarioSituacao.Ignorado))
            return EncomendaNotificacaoPushSituacao.Ignorado;

        var algumConcluido = destinatarios.Any(d =>
            d.Situacao == EncomendaNotificacaoPushDestinatarioSituacao.Concluido
            || d.Situacao == EncomendaNotificacaoPushDestinatarioSituacao.Parcial);
        var pendentes = destinatarios.Any(d =>
            d.Situacao == EncomendaNotificacaoPushDestinatarioSituacao.Pendente
            || d.Situacao == EncomendaNotificacaoPushDestinatarioSituacao.Parcial)
            || linhas.Any(l => PrecisaEnvio(l.Situacao));

        if (!pendentes && algumConcluido)
            return EncomendaNotificacaoPushSituacao.Concluido;
        if (algumConcluido)
            return EncomendaNotificacaoPushSituacao.Parcial;
        if (pendentes)
            return EncomendaNotificacaoPushSituacao.Parcial;
        return EncomendaNotificacaoPushSituacao.Ignorado;
    }

    private static bool PrecisaEnvio(string situacao) =>
        situacao is EncomendaNotificacaoPushDispositivoSituacao.Pendente
            or EncomendaNotificacaoPushDispositivoSituacao.Falha;

    private async Task GarantirLinhasDestinatarioAsync(
        EncomendaNotificacaoPush outbox,
        IReadOnlyList<uint> idPessoas,
        CancellationToken ct)
    {
        if (outbox.IdEncomendaNotificacaoPush is null)
            await _db.SaveChangesAsync(ct);

        var idOutbox = outbox.IdEncomendaNotificacaoPush!.Value;
        var existentes = await _db.EncomendaNotificacaoPushDestinatario
            .Where(d => d.IdEncomendaNotificacaoPush == idOutbox)
            .ToListAsync(ct);

        var conjunto = idPessoas.ToHashSet();
        foreach (var row in existentes)
        {
            if (conjunto.Contains(row.IdPessoa))
                continue;
            if (EncomendaNotificacaoPushDestinatarioSituacao.Terminal(row.Situacao))
                continue;
            _db.EncomendaNotificacaoPushDestinatario.Remove(row);
        }

        var ja = existentes.Where(e => conjunto.Contains(e.IdPessoa)).Select(e => e.IdPessoa).ToHashSet();
        var agora = DateTime.UtcNow;
        foreach (var idPessoa in idPessoas)
        {
            if (ja.Contains(idPessoa))
                continue;
            _db.EncomendaNotificacaoPushDestinatario.Add(new EncomendaNotificacaoPushDestinatario
            {
                IdEncomendaNotificacaoPush = idOutbox,
                IdPessoa = idPessoa,
                Situacao = EncomendaNotificacaoPushDestinatarioSituacao.Pendente,
                DataCriacao = agora
            });
        }

        await _db.SaveChangesAsync(ct);
    }

    private async Task GarantirLinhasDispositivoAsync(
        EncomendaNotificacaoPush outbox,
        IReadOnlyList<PessoaDispositivoPush> dispositivos,
        CancellationToken ct)
    {
        if (outbox.IdEncomendaNotificacaoPush is null)
            await _db.SaveChangesAsync(ct);

        var idOutbox = outbox.IdEncomendaNotificacaoPush!.Value;
        var existentes = await _db.EncomendaNotificacaoPushDispositivo
            .Where(l => l.IdEncomendaNotificacaoPush == idOutbox)
            .Select(l => l.IdPessoaDispositivoPush)
            .ToListAsync(ct);

        foreach (var disp in dispositivos)
        {
            var idDisp = disp.IdPessoaDispositivoPush!.Value;
            if (existentes.Contains(idDisp))
                continue;

            _db.EncomendaNotificacaoPushDispositivo.Add(new EncomendaNotificacaoPushDispositivo
            {
                IdEncomendaNotificacaoPush = idOutbox,
                IdPessoaDispositivoPush = idDisp,
                Situacao = EncomendaNotificacaoPushDispositivoSituacao.Pendente
            });
        }

        await _db.SaveChangesAsync(ct);
    }

    private async Task MarcarOutboxIgnoradoAsync(EncomendaNotificacaoPush outbox, CancellationToken ct)
    {
        outbox.Situacao = EncomendaNotificacaoPushSituacao.Ignorado;
        await _db.SaveChangesAsync(ct);
    }

    private async Task DesativarDispositivoAsync(ulong idDispositivo, CancellationToken ct)
    {
        var row = await _db.PessoaDispositivoPush.FirstOrDefaultAsync(d => d.IdPessoaDispositivoPush == idDispositivo, ct);
        if (row is null)
            return;
        row.Situacao = PessoaDispositivoPushSituacao.Inativo;
        row.DataAtualizacao = DateTime.UtcNow;
    }
}