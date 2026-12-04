using System.Data;
using System.Diagnostics;
using AppCondominium.Application.Common;
using AppCondominium.Application.Encomendas;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Encomendas;
using AppCondominium.Domain.Validators;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services;

public partial class EncomendaService : IEncomendaService
{
    private static readonly uint[] PapeisRecebimentoPortaria =
    [
        PapelVinculoCodigos.Funcionario,
        PapelVinculoCodigos.Terceirizado,
        PapelVinculoCodigos.Sindico,
        PapelVinculoCodigos.Subsindico,
        PapelVinculoCodigos.Entregador,
        PapelVinculoCodigos.Administradora,
        PapelVinculoCodigos.Conselheiro
    ];

    private readonly AppDbContext _db;
    private readonly ICondominioContext _tenant;
    private readonly IEncomendaNotificacaoService _notificacoes;
    private readonly IEncomendaNotificacaoPushService _notificacoesPush;
    private readonly ILogger<EncomendaService> _logger;

    public EncomendaService(
        AppDbContext db,
        ICondominioContext tenant,
        IEncomendaNotificacaoService notificacoes,
        IEncomendaNotificacaoPushService notificacoesPush,
        ILogger<EncomendaService> logger)
    {
        _db = db;
        _tenant = tenant;
        _notificacoes = notificacoes;
        _notificacoesPush = notificacoesPush;
        _logger = logger;
    }

    public async Task<GuardaEncomenda> ReceberAsync(
        ReceberEncomendaRequest request, uint idPessoaFuncionario, CancellationToken ct = default)
    {
        var total = Stopwatch.StartNew();
        var idCondominio = _tenant.RequireTenantId();

        var swValidacao = Stopwatch.StartNew();
        var consultouLocal = request.IdLocal is uint;
        var destinatario = await ValidarEntradaRecebimentoAsync(
            request, idPessoaFuncionario, idCondominio, ct);
        ValidarDestinatarioMorador(destinatario, request.IdUnidade, idCondominio);

        var validacaoMs = swValidacao.ElapsedMilliseconds;
        var codigoMetricas = new GerarCodigoEncomendaMetricas();
        long operacaoTransacaoMs = 0;
        long saveEncomendaMs = 0;
        long saveEventoNotifMs = 0;
        long commitMs = 0;

        var encomenda = await ExecutarComTransacaoRetryAsync(async innerCt =>
        {
            var tx = Stopwatch.StartNew();
            var codigo = await GerarCodigoEncomendaAsync(idCondominio, innerCt, codigoMetricas);
            var agora = DateTime.UtcNow;

            var item = new GuardaEncomenda
            {
                IdCondominio = idCondominio,
                IdUnidade = request.IdUnidade,
                IdVinculoDestinatario = request.IdVinculoDestinatario,
                CodigoEncomenda = codigo,
                Situacao = SituacaoEncomendaCodigos.Pendente,
                IdLocal = request.IdLocal,
                Transportadora = NormalizarOpcional(request.Transportadora, 120),
                CodigoRastreio = NormalizarOpcional(request.CodigoRastreio, 120),
                ChaveFotoEncomenda = NormalizarOpcional(request.ChaveFotoEncomenda, 512),
                DataHoraEntrada = agora,
                IdPessoaEntrada = idPessoaFuncionario
            };

            _db.GuardaEncomenda.Add(item);
            var swSaveEnc = Stopwatch.StartNew();
            await _db.SaveChangesAsync(innerCt);
            saveEncomendaMs = swSaveEnc.ElapsedMilliseconds;

            AdicionarEvento(idCondominio, item.IdGuardaEncomenda, null,
                EncomendaEventoTipos.Recebimento, agora, idPessoaFuncionario, request.IdVinculoDestinatario,
                $"Recebimento da encomenda {codigo}.");
            _notificacoes.RegistrarPendenteEnfileiramento(
                item.IdGuardaEncomenda!.Value, EncomendaNotificacaoTipos.Recebida, idCondominio, agora);
            _notificacoesPush.RegistrarPendenteEnvio(
                item.IdGuardaEncomenda!.Value, EncomendaNotificacaoTipos.Recebida, idCondominio, agora);
            var swSaveEvt = Stopwatch.StartNew();
            await _db.SaveChangesAsync(innerCt);
            saveEventoNotifMs = swSaveEvt.ElapsedMilliseconds;

            operacaoTransacaoMs = tx.ElapsedMilliseconds;
            return item;
        }, ct, ms => commitMs = ms);

        _logger.LogInformation(
            "ReceberAsync diagnóstico idEncomenda={IdEncomenda} " +
            "totalMs={TotalMs} validacaoMs={ValidacaoMs} consultouLocal={ConsultouLocal} " +
            "operacaoTransacaoMs={OperacaoTransacaoMs} commitMs={CommitMs} " +
            "codigoEncTotalMs={CodigoEncTotalMs} codigoSqlEnsureMs={CodigoSqlEnsureMs} codigoSqlLockMs={CodigoSqlLockMs} " +
            "codigoLoadRowMs={CodigoLoadRowMs} codigoSaveSeqMs={CodigoSaveSeqMs} codigoSaveSeqCount={CodigoSaveSeqCount} " +
            "saveEncomendaMs={SaveEncomendaMs} saveEventoNotifMs={SaveEventoNotifMs}",
            encomenda.IdGuardaEncomenda,
            total.ElapsedMilliseconds,
            validacaoMs,
            consultouLocal,
            operacaoTransacaoMs,
            commitMs,
            codigoMetricas.TotalMs,
            codigoMetricas.SqlEnsureMs,
            codigoMetricas.SqlLockMs,
            codigoMetricas.LoadRowMs,
            codigoMetricas.SaveSeqMs,
            codigoMetricas.SaveSeqCount,
            saveEncomendaMs,
            saveEventoNotifMs);

        return encomenda;
    }

    public async Task<GuardaEncomenda> RetirarManualAsync(
        ulong idGuardaEncomenda, RetirarEncomendaManualRequest request, uint idPessoaFuncionario, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        await ValidarFuncionarioPortariaAsync(idPessoaFuncionario, idCondominio, ct);

        if (string.IsNullOrWhiteSpace(request.DocumentoRetirante))
            throw new InvalidOperationException("Documento do retirante é obrigatório na retirada presencial sem QR.");

        return await ExecutarComTransacaoRetryAsync(innerCt =>
            AplicarBaixaRetiradaNucleoAsync(new AplicarBaixaRetiradaRequest
            {
                IdGuardaEncomenda = idGuardaEncomenda,
                TipoRetirante = request.TipoRetirante,
                NomeRetirante = request.NomeRetirante,
                NomeAutorizadoReferencia = request.NomeAutorizadoReferencia,
                DocumentoRetirante = request.DocumentoRetirante.Trim(),
                MetodoValidacao = MetodoValidacaoCodigos.PresencialSemQr,
                IdAutorizacaoRetirada = request.IdAutorizacaoRetirada,
                IdPassaporteRetirada = null,
                IdPessoaFuncionario = idPessoaFuncionario
            }, idCondominio, innerCt), ct);
    }

    public async Task<RetirarEncomendaManualLoteResponse> RetirarManualLoteAsync(
        RetirarEncomendaManualLoteRequest request, uint idPessoaFuncionario, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        await ValidarFuncionarioPortariaAsync(idPessoaFuncionario, idCondominio, ct);

        if (request.IdsGuardaEncomenda is null || request.IdsGuardaEncomenda.Count == 0)
            throw new InvalidOperationException("Selecione ao menos uma encomenda.");
        if (string.IsNullOrWhiteSpace(request.NomeRetirante))
            throw new InvalidOperationException("Informe quem retirou.");
        if (string.IsNullOrWhiteSpace(request.DocumentoRetirante))
            throw new InvalidOperationException("Documento do retirante é obrigatório na retirada presencial sem QR.");
        if (request.TipoRetirante == TipoRetiranteCodigos.Terceiro && request.IdAutorizacaoRetirada is null)
            throw new InvalidOperationException("Autorização é obrigatória para retirada por terceiro.");

        var ids = request.IdsGuardaEncomenda.Distinct().ToList();
        var retiradas = new List<ulong>();
        var nomeRetirante = request.NomeRetirante.Trim();
        var documento = request.DocumentoRetirante.Trim();
        var nomeAuthRef = string.IsNullOrWhiteSpace(request.NomeAutorizadoReferencia)
            ? null
            : request.NomeAutorizadoReferencia.Trim();

        await ExecutarComTransacaoRetryAsync(async innerCt =>
        {
            foreach (var idEnc in ids)
            {
                await AplicarBaixaRetiradaNucleoAsync(new AplicarBaixaRetiradaRequest
                {
                    IdGuardaEncomenda = idEnc,
                    TipoRetirante = request.TipoRetirante,
                    NomeRetirante = nomeRetirante,
                    NomeAutorizadoReferencia = nomeAuthRef,
                    DocumentoRetirante = documento,
                    MetodoValidacao = MetodoValidacaoCodigos.PresencialSemQr,
                    IdAutorizacaoRetirada = request.IdAutorizacaoRetirada,
                    IdPassaporteRetirada = null,
                    IdPessoaFuncionario = idPessoaFuncionario
                }, idCondominio, innerCt);
                retiradas.Add(idEnc);
            }
            return retiradas;
        }, ct);

        return new RetirarEncomendaManualLoteResponse { IdsGuardaEncomendaRetiradas = retiradas };
    }

    public Task<GuardaEncomenda> AplicarBaixaRetiradaAsync(AplicarBaixaRetiradaRequest request, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        return ExecutarComTransacaoRetryAsync(
            innerCt => AplicarBaixaRetiradaNucleoAsync(request, idCondominio, innerCt), ct);
    }

    internal async Task<GuardaEncomenda> AplicarBaixaRetiradaNucleoAsync(
        AplicarBaixaRetiradaRequest request, uint idCondominio, CancellationToken ct)
    {
        var item = await _db.GuardaEncomenda
            .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == request.IdGuardaEncomenda, ct)
            ?? throw new InvalidOperationException("Encomenda não encontrada.");

        if (item.Situacao != SituacaoEncomendaCodigos.Pendente)
            throw new InvalidOperationException("A encomenda já foi retirada ou não está pendente.");

        var agora = DateTime.UtcNow;
        ulong? idAutorizacaoUsada = null;
        var metodoQr = request.MetodoValidacao == MetodoValidacaoCodigos.QrCode;

        if (request.TipoRetirante == TipoRetiranteCodigos.Destinatario)
        {
            var dest = await _db.PessoaVinculo.IgnoreQueryFilters()
                .FirstOrDefaultAsync(v => v.IdVinculo == item.IdVinculoDestinatario, ct)
                ?? throw new InvalidOperationException("Destinatário da encomenda inexistente.");
            var pessoa = await _db.Pessoa.IgnoreQueryFilters()
                .FirstOrDefaultAsync(p => p.IdPessoa == dest.IdPessoa, ct);
            item.TipoRetirante = TipoRetiranteCodigos.Destinatario;
            item.NomeRetirante = !string.IsNullOrWhiteSpace(request.NomeRetirante)
                ? request.NomeRetirante.Trim()
                : pessoa?.Nome?.Trim();
        }
        else if (request.TipoRetirante == TipoRetiranteCodigos.Terceiro)
        {
            if (string.IsNullOrWhiteSpace(request.NomeRetirante))
                throw new InvalidOperationException("Nome do terceiro retirante é obrigatório.");

            if (metodoQr && request.IdPassaporteRetirada is not null && request.IdAutorizacaoRetirada is null)
            {
                item.TipoRetirante = TipoRetiranteCodigos.Terceiro;
                item.NomeRetirante = request.NomeRetirante.Trim();
                item.IdAutorizacaoRetirada = null;
            }
            else
            {
                var auth = await ValidarEConsumirAutorizacaoAsync(
                    item, request.IdAutorizacaoRetirada, request.NomeRetirante.Trim(), ct);
                idAutorizacaoUsada = auth.IdAutorizacaoRetirada;
                item.TipoRetirante = TipoRetiranteCodigos.Terceiro;
                item.NomeRetirante = request.NomeRetirante.Trim();
                item.IdAutorizacaoRetirada = auth.IdAutorizacaoRetirada;
            }
        }
        else
        {
            throw new InvalidOperationException("Tipo de retirante inválido.");
        }

        if (!string.IsNullOrWhiteSpace(request.DocumentoRetirante))
            item.DocumentoRetirante = request.DocumentoRetirante.Trim();
        else if (!metodoQr)
            item.DocumentoRetirante = request.DocumentoRetirante?.Trim();

        item.MetodoValidacao = request.MetodoValidacao;
        item.IdPassaporteRetirada = request.IdPassaporteRetirada;
        item.Situacao = SituacaoEncomendaCodigos.Retirado;
        item.IdPessoaFuncionarioRetirada = request.IdPessoaFuncionario;
        item.DataHoraRetirada = agora;

        var detalheRetirada = metodoQr ? "Retirada via passaporte (QR)." : "Retirada presencial sem QR.";
        if (!string.IsNullOrWhiteSpace(request.NomeAutorizadoReferencia)
            && !string.IsNullOrWhiteSpace(item.NomeRetirante)
            && !string.Equals(request.NomeAutorizadoReferencia.Trim(), item.NomeRetirante.Trim(),
                StringComparison.OrdinalIgnoreCase))
        {
            detalheRetirada += $" Autorizado/identificado: {request.NomeAutorizadoReferencia.Trim()};"
                + $" retirado por: {item.NomeRetirante.Trim()}.";
        }

        AdicionarEvento(idCondominio, item.IdGuardaEncomenda, idAutorizacaoUsada,
            EncomendaEventoTipos.Retirada, agora, request.IdPessoaFuncionario, null, detalheRetirada);
        if (idAutorizacaoUsada is not null)
        {
            var tipoAuth = await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
                .Where(a => a.IdAutorizacaoRetirada == idAutorizacaoUsada)
                .Select(a => a.TipoAutorizacao)
                .FirstOrDefaultAsync(ct);
            if (tipoAuth == TipoAutorizacaoRetiradaCodigos.Pontual)
            {
                AdicionarEvento(idCondominio, item.IdGuardaEncomenda, idAutorizacaoUsada,
                    EncomendaEventoTipos.AutorizacaoConsumida, agora, request.IdPessoaFuncionario, null,
                    "Autorização pontual consumida na retirada.");
            }
        }

        if (item.IdGuardaEncomenda is ulong idEnc)
        {
            _notificacoes.RegistrarPendenteEnfileiramento(
                idEnc, EncomendaNotificacaoTipos.Retirada, idCondominio, agora);
            _notificacoesPush.RegistrarPendenteEnvio(
                idEnc, EncomendaNotificacaoTipos.Retirada, idCondominio, agora);
        }

        await _db.SaveChangesAsync(ct);
        return item;
    }

    public async Task<EncomendaAutorizacaoRetirada> CriarAutorizacaoAsync(
        CriarAutorizacaoRetiradaRequest request, uint idPessoaCriador, bool viaPortaria, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        if (viaPortaria)
            await ValidarFuncionarioPortariaAsync(idPessoaCriador, idCondominio, ct);
        else
            await ValidarConcedenteMoradorAsync(request.IdVinculoConcedente, idPessoaCriador, idCondominio, ct);

        var concedente = await _db.PessoaVinculo.IgnoreQueryFilters()
            .FirstOrDefaultAsync(v => v.IdVinculo == request.IdVinculoConcedente, ct)
            ?? throw new InvalidOperationException("Vínculo concedente inexistente.");
        ValidarDestinatarioMorador(concedente, concedente.IdUnidade, idCondominio);

        if (request.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Pontual)
        {
            if (request.IdGuardaEncomenda is not ulong idEnc)
                throw new InvalidOperationException("Encomenda é obrigatória para autorização pontual.");
            var enc = await _db.GuardaEncomenda.FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idEnc, ct)
                ?? throw new InvalidOperationException("Encomenda não encontrada.");
            ValidarEncomendaPontualParaAutorizacao(enc, request.IdVinculoConcedente);
        }
        else if (request.TipoAutorizacao != TipoAutorizacaoRetiradaCodigos.Permanente)
        {
            throw new InvalidOperationException("Tipo de autorização inválido.");
        }

        var (idPessoaTerceiro, nomeTerceiro) = await ResolverTerceiroAutorizacaoAsync(
            request.TipoAutorizacao, request.IdPessoaTerceiro, request.NomeTerceiro,
            request.IdVinculoConcedente, idCondominio, ct);

        DateTime? dataValidadeGravada = null;
        if (request.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Permanente
            && request.DataValidade is DateTime)
        {
            if (EncomendaAutorizacaoValidade.DataTerminoAntesDeHoje(request.DataValidade))
                throw new InvalidOperationException("Data de término não pode estar no passado.");
            dataValidadeGravada = EncomendaAutorizacaoValidade.NormalizarFimDoUltimoDia(request.DataValidade);
        }

        var agora = DateTime.UtcNow;
        var auth = new EncomendaAutorizacaoRetirada
        {
            IdCondominio = idCondominio,
            TipoAutorizacao = request.TipoAutorizacao,
            IdGuardaEncomenda = request.IdGuardaEncomenda,
            IdVinculoConcedente = request.IdVinculoConcedente,
            IdPessoaTerceiro = idPessoaTerceiro,
            NomeTerceiro = nomeTerceiro,
            Situacao = SituacaoAutorizacaoRetiradaCodigos.Ativa,
            DataCriacao = agora,
            IdPessoaCriador = idPessoaCriador,
            DataValidade = dataValidadeGravada
        };

        _db.EncomendaAutorizacaoRetirada.Add(auth);
        await _db.SaveChangesAsync(ct);
        await RegistrarEventoAsync(idCondominio, request.IdGuardaEncomenda, auth.IdAutorizacaoRetirada,
            EncomendaEventoTipos.AutorizacaoCriada, agora, idPessoaCriador, request.IdVinculoConcedente,
            $"Autorização {(request.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Pontual ? "pontual" : "permanente")} criada.", ct);
        return auth;
    }

    public Task<IReadOnlyList<EncomendaAutorizacaoRetirada>> CriarAutorizacoesPontuaisAsync(
        CriarAutorizacoesPontuaisRetiradaRequest request, uint idPessoaCriador, bool viaPortaria, CancellationToken ct = default)
        => ExecutarComTransacaoRetryAsync(
            innerCt => CriarAutorizacoesPontuaisNucleoAsync(request, idPessoaCriador, viaPortaria, innerCt),
            ct);

    private async Task<IReadOnlyList<EncomendaAutorizacaoRetirada>> CriarAutorizacoesPontuaisNucleoAsync(
        CriarAutorizacoesPontuaisRetiradaRequest request, uint idPessoaCriador, bool viaPortaria, CancellationToken ct)
    {
        var idCondominio = _tenant.RequireTenantId();
        if (viaPortaria)
            await ValidarFuncionarioPortariaAsync(idPessoaCriador, idCondominio, ct);
        else
            await ValidarConcedenteMoradorAsync(request.IdVinculoConcedente, idPessoaCriador, idCondominio, ct);

        var concedente = await _db.PessoaVinculo.IgnoreQueryFilters()
            .FirstOrDefaultAsync(v => v.IdVinculo == request.IdVinculoConcedente, ct)
            ?? throw new InvalidOperationException("Vínculo concedente inexistente.");
        ValidarDestinatarioMorador(concedente, concedente.IdUnidade, idCondominio);

        var (idPessoaTerceiro, nomeTerceiro) = await ResolverTerceiroAutorizacaoAsync(
            TipoAutorizacaoRetiradaCodigos.Pontual, request.IdPessoaTerceiro, request.NomeTerceiro,
            request.IdVinculoConcedente, idCondominio, ct);

        var idsBrutos = request.IdsGuardaEncomenda ?? new List<ulong>();
        if (idsBrutos.Count == 0)
            throw new InvalidOperationException("Selecione ao menos uma encomenda.");

        var idsDistintos = new List<ulong>();
        var vistos = new HashSet<ulong>();
        foreach (var id in idsBrutos)
        {
            if (id == 0)
                throw new InvalidOperationException("Identificador de encomenda inválido.");
            if (!vistos.Add(id))
                throw new InvalidOperationException("Não é permitido repetir a mesma encomenda na solicitação.");
            idsDistintos.Add(id);
        }

        var encomendas = await _db.GuardaEncomenda
            .Where(e => idsDistintos.Contains(e.IdGuardaEncomenda!.Value))
            .ToListAsync(ct);

        if (encomendas.Count != idsDistintos.Count)
            throw new InvalidOperationException("Uma ou mais encomendas não foram encontradas.");

        foreach (var enc in encomendas)
            ValidarEncomendaPontualParaAutorizacao(enc, request.IdVinculoConcedente);

        var agora = DateTime.UtcNow;
        var criadas = new List<EncomendaAutorizacaoRetirada>(encomendas.Count);

        foreach (var enc in encomendas.OrderBy(e => e.IdGuardaEncomenda))
        {
            var auth = new EncomendaAutorizacaoRetirada
            {
                IdCondominio = idCondominio,
                TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
                IdGuardaEncomenda = enc.IdGuardaEncomenda,
                IdVinculoConcedente = request.IdVinculoConcedente,
                IdPessoaTerceiro = idPessoaTerceiro,
                NomeTerceiro = nomeTerceiro,
                Situacao = SituacaoAutorizacaoRetiradaCodigos.Ativa,
                DataCriacao = agora,
                IdPessoaCriador = idPessoaCriador,
            };
            _db.EncomendaAutorizacaoRetirada.Add(auth);
            criadas.Add(auth);
        }

        await _db.SaveChangesAsync(ct);

        foreach (var auth in criadas)
        {
            await RegistrarEventoAsync(idCondominio, auth.IdGuardaEncomenda, auth.IdAutorizacaoRetirada,
                EncomendaEventoTipos.AutorizacaoCriada, agora, idPessoaCriador, request.IdVinculoConcedente,
                "Autorização pontual criada.", ct);
        }

        return criadas;
    }

    private static void ValidarEncomendaPontualParaAutorizacao(GuardaEncomenda enc, uint idVinculoConcedente)
    {
        if (enc.Situacao != SituacaoEncomendaCodigos.Pendente)
            throw new InvalidOperationException("Autorização pontual exige encomenda pendente.");
        if (enc.IdVinculoDestinatario != idVinculoConcedente)
            throw new InvalidOperationException("A encomenda não pertence ao morador concedente.");
    }

    public async Task<EncomendaAutorizacaoRetirada> RevogarAutorizacaoAsync(
        ulong idAutorizacao, uint idPessoaAtual, CancellationToken ct = default)
    {
        var auth = await _db.EncomendaAutorizacaoRetirada
            .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == idAutorizacao, ct)
            ?? throw new InvalidOperationException("Autorização não encontrada.");

        if (auth.IdPessoaCriador != idPessoaAtual)
            throw new InvalidOperationException("Somente quem criou a autorização pode revogá-la.");

        if (auth.Situacao != SituacaoAutorizacaoRetiradaCodigos.Ativa)
            throw new InvalidOperationException("Autorização não está ativa.");

        var agora = DateTime.UtcNow;
        auth.Situacao = SituacaoAutorizacaoRetiradaCodigos.Revogada;
        auth.DataRevogacao = agora;
        await _db.SaveChangesAsync(ct);

        await RegistrarEventoAsync(auth.IdCondominio!.Value, auth.IdGuardaEncomenda, auth.IdAutorizacaoRetirada,
            EncomendaEventoTipos.AutorizacaoRevogada, agora, idPessoaAtual, auth.IdVinculoConcedente,
            "Autorização revogada pelo criador.", ct);
        return auth;
    }

    public async Task<IReadOnlyList<EncomendaAutorizacaoRetirada>> ListarAutorizacoesPortariaAsync(
        uint? idVinculoConcedente, byte? situacao, CancellationToken ct = default)
    {
        var query = _db.EncomendaAutorizacaoRetirada.AsNoTracking();
        if (idVinculoConcedente is uint idVc)
            query = query.Where(a => a.IdVinculoConcedente == idVc);
        if (situacao is byte sit)
            query = query.Where(a => a.Situacao == sit);
        query = query.Where(a =>
            a.TipoAutorizacao != TipoAutorizacaoRetiradaCodigos.Permanente
            || (a.IdPessoaTerceiro != null && a.IdPessoaTerceiro > 0));
        return await query.OrderByDescending(a => a.DataCriacao).ToListAsync(ct);
    }

    public Task<EncomendaAutorizacaoRetirada?> ObterAutorizacaoPortariaAsync(ulong idAutorizacao, CancellationToken ct = default)
        => _db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == idAutorizacao, ct);

    public async Task<IReadOnlyList<GuardaEncomendaResumoDto>> ListarPendentesPortariaAsync(CancellationToken ct = default)
    {
        var rows = await _db.GuardaEncomenda.AsNoTracking()
            .Where(e => e.Situacao == SituacaoEncomendaCodigos.Pendente)
            .OrderByDescending(e => e.DataHoraEntrada)
            .ToListAsync(ct);
        var dtos = rows.Select(MapResumo).ToList();
        await PreencherRotuloLocalArmazenamentoAsync(dtos, ct);
        return dtos;
    }

    public async Task<PortariaEncomendaContagensDto> ObterContagensEncomendasPortariaAsync(CancellationToken ct = default)
    {
        var pendentes = await _db.GuardaEncomenda.AsNoTracking()
            .CountAsync(e => e.Situacao == SituacaoEncomendaCodigos.Pendente, ct);
        return new PortariaEncomendaContagensDto { Pendentes = pendentes };
    }

    public async Task<PagedResult<GuardaEncomendaResumoDto>> ListarEncomendasPortariaPaginadoAsync(
        int page,
        int pageSize,
        byte? situacao,
        uint? idUnidade,
        uint? idVinculoDestinatario,
        string? codigoEncomenda,
        CancellationToken ct = default)
    {
        (page, pageSize) = NormalizarPaginacaoMorador(page, pageSize);

        var query = _db.GuardaEncomenda.AsNoTracking().AsQueryable();

        if (situacao is byte sit)
        {
            if (sit != SituacaoEncomendaCodigos.Pendente && sit != SituacaoEncomendaCodigos.Retirado)
                throw new InvalidOperationException("Situação de filtro inválida.");
            query = query.Where(e => e.Situacao == sit);
        }

        if (idUnidade is uint idU)
            query = query.Where(e => e.IdUnidade == idU);

        if (idVinculoDestinatario is uint idV)
            query = query.Where(e => e.IdVinculoDestinatario == idV);

        if (!string.IsNullOrWhiteSpace(codigoEncomenda))
        {
            var c = codigoEncomenda.Trim();
            query = query.Where(e => e.CodigoEncomenda != null && e.CodigoEncomenda.Contains(c));
        }

        IOrderedQueryable<GuardaEncomenda> ordenada = situacao == SituacaoEncomendaCodigos.Retirado
            ? query.OrderByDescending(e => e.DataHoraRetirada).ThenByDescending(e => e.IdGuardaEncomenda)
            : query.OrderByDescending(e => e.DataHoraEntrada).ThenByDescending(e => e.IdGuardaEncomenda);

        var total = await ordenada.CountAsync(ct);
        var rows = await ordenada
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var items = rows.Select(MapResumo).ToList();
        await PreencherRotuloLocalArmazenamentoAsync(items, ct);

        return new PagedResult<GuardaEncomendaResumoDto>
        {
            Items = items,
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<GuardaEncomendaDetalheDto?> ObterDetalhePortariaAsync(
        ulong idGuardaEncomenda, bool incluirDocumentoSensivel, CancellationToken ct = default)
    {
        var item = await _db.GuardaEncomenda.AsNoTracking()
            .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idGuardaEncomenda, ct);
        if (item is null)
            return null;

        var dto = MapDetalhe(item, incluirDocumentoSensivel);
        await PreencherRotuloLocalArmazenamentoAsync([dto], ct);
        return dto;
    }

    public async Task<IReadOnlyList<GuardaEncomendaResumoDto>> ListarEncomendasMoradorAsync(
        uint idPessoa, byte? situacao, CancellationToken ct = default)
    {
        var ids = await IdsVinculosMoradorAsync(idPessoa, ct);
        if (ids.Count == 0)
            return [];

        var query = QueryEncomendasMorador(ids);
        if (situacao is byte sit)
            query = query.Where(e => e.Situacao == sit);

        var rows = await query.OrderByDescending(e => e.DataHoraEntrada).ThenByDescending(e => e.IdGuardaEncomenda)
            .ToListAsync(ct);
        var dtos = rows.Select(MapResumo).ToList();
        await PreencherPassaporteAtivoMoradorAsync(dtos, ids, ct);
        await PreencherRotuloLocalArmazenamentoAsync(dtos, ct);
        await PreencherAutorizacoesVigentesMoradorAsync(dtos, ids, ct);
        return dtos;
    }

    public async Task<MoradorEncomendaContagensDto> ObterContagensEncomendasMoradorAsync(
        uint idPessoa, CancellationToken ct = default)
    {
        var ids = await IdsVinculosMoradorAsync(idPessoa, ct);
        if (ids.Count == 0)
            return new MoradorEncomendaContagensDto();

        var baseQuery = QueryEncomendasMorador(ids);
        var pendentes = await baseQuery.CountAsync(e => e.Situacao == SituacaoEncomendaCodigos.Pendente, ct);
        var retiradas = await baseQuery.CountAsync(e => e.Situacao == SituacaoEncomendaCodigos.Retirado, ct);
        return new MoradorEncomendaContagensDto
        {
            Pendentes = pendentes,
            Retiradas = retiradas
        };
    }

    public async Task<PagedResult<GuardaEncomendaResumoDto>> ListarEncomendasMoradorPaginadoAsync(
        uint idPessoa,
        byte situacao,
        int page,
        int pageSize,
        DateTime? retiradaDe,
        DateTime? retiradaAte,
        string? transportadora,
        string? codigoEncomenda,
        CancellationToken ct = default)
    {
        (page, pageSize) = NormalizarPaginacaoMorador(page, pageSize);

        var ids = await IdsVinculosMoradorAsync(idPessoa, ct);
        if (ids.Count == 0)
        {
            return new PagedResult<GuardaEncomendaResumoDto>
            {
                Items = [],
                TotalCount = 0,
                Page = page,
                PageSize = pageSize
            };
        }

        var query = QueryEncomendasMorador(ids).Where(e => e.Situacao == situacao);

        if (situacao == SituacaoEncomendaCodigos.Retirado)
        {
            if (retiradaDe is DateTime de)
                query = query.Where(e => e.DataHoraRetirada != null && e.DataHoraRetirada >= de);
            if (retiradaAte is DateTime ate)
                query = query.Where(e => e.DataHoraRetirada != null && e.DataHoraRetirada <= ate);
        }

        if (!string.IsNullOrWhiteSpace(transportadora))
        {
            var t = transportadora.Trim();
            query = query.Where(e => e.Transportadora != null && e.Transportadora.Contains(t));
        }

        if (!string.IsNullOrWhiteSpace(codigoEncomenda))
        {
            var c = codigoEncomenda.Trim();
            query = query.Where(e => e.CodigoEncomenda != null && e.CodigoEncomenda.Contains(c));
        }

        IOrderedQueryable<GuardaEncomenda> ordenada = situacao == SituacaoEncomendaCodigos.Retirado
            ? query.OrderByDescending(e => e.DataHoraRetirada).ThenByDescending(e => e.IdGuardaEncomenda)
            : query.OrderByDescending(e => e.DataHoraEntrada).ThenByDescending(e => e.IdGuardaEncomenda);

        var total = await ordenada.CountAsync(ct);
        var rows = await ordenada
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var items = rows.Select(MapResumo).ToList();
        await PreencherPassaporteAtivoMoradorAsync(items, ids, ct);
        await PreencherRotuloLocalArmazenamentoAsync(items, ct);
        await PreencherAutorizacoesVigentesMoradorAsync(items, ids, ct);

        return new PagedResult<GuardaEncomendaResumoDto>
        {
            Items = items,
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    private async Task PreencherPassaporteAtivoMoradorAsync(
        IList<GuardaEncomendaResumoDto> itens,
        HashSet<uint> idsVinculoMorador,
        CancellationToken ct)
    {
        if (itens.Count == 0 || idsVinculoMorador.Count == 0)
            return;

        var encomendasPendentes = itens
            .Where(i => i.Situacao == SituacaoEncomendaCodigos.Pendente)
            .ToDictionary(i => i.IdGuardaEncomenda);
        if (encomendasPendentes.Count == 0)
            return;

        var idsEncomenda = encomendasPendentes.Keys.ToList();
        var idCondominio = _tenant.RequireTenantId();
        var agora = DateTime.UtcNow;

        var links = await (
            from item in _db.EncomendaPassaporteItem.AsNoTracking()
            join pass in _db.EncomendaPassaporteRetirada.AsNoTracking()
                on item.IdPassaporteRetirada equals pass.IdPassaporteRetirada
            where idsEncomenda.Contains(item.IdGuardaEncomenda!.Value)
                && item.SituacaoItem == SituacaoPassaporteItemCodigos.Elegivel
                && pass.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
                && pass.IdCondominio == idCondominio
            select new
            {
                IdGuardaEncomenda = item.IdGuardaEncomenda!.Value,
                IdPassaporteRetirada = pass.IdPassaporteRetirada!.Value,
                IdVinculoConcedente = pass.IdVinculoConcedente!.Value,
                DataEmissao = pass.DataEmissao!.Value,
                DataValidade = pass.DataValidade!.Value
            }
        ).ToListAsync(ct);

        var mapa = new Dictionary<ulong, ulong>();
        foreach (var row in links.OrderByDescending(x => x.DataEmissao))
        {
            if (!encomendasPendentes.TryGetValue(row.IdGuardaEncomenda, out var enc))
                continue;
            if (!idsVinculoMorador.Contains(row.IdVinculoConcedente))
                continue;
            if (enc.IdVinculoDestinatario != row.IdVinculoConcedente)
                continue;
            if (row.DataValidade < agora)
                continue;
            if (!mapa.ContainsKey(row.IdGuardaEncomenda))
                mapa[row.IdGuardaEncomenda] = row.IdPassaporteRetirada;
        }

        foreach (var dto in itens)
        {
            if (!mapa.TryGetValue(dto.IdGuardaEncomenda, out var idPass))
                continue;
            dto.IdPassaporteRetiradaAtivo = idPass;
            dto.PossuiPassaporteDigitalAtivo = true;
        }

        var pendentesSemPass = encomendasPendentes
            .Where(kv => !mapa.ContainsKey(kv.Key))
            .ToList();
        if (pendentesSemPass.Count == 0)
            return;

        var vinculosAlvo = pendentesSemPass
            .Select(kv => kv.Value.IdVinculoDestinatario)
            .Where(id => id is uint)
            .Cast<uint>()
            .Distinct()
            .ToList();
        if (vinculosAlvo.Count == 0)
            return;

        var passPermanentes = await _db.EncomendaPassaporteRetirada.AsNoTracking()
            .Where(p => p.TipoVinculo == TipoVinculoPassaporteCodigos.Permanente
                && p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
                && p.IdCondominio == idCondominio
                && p.DataValidade >= agora
                && vinculosAlvo.Contains(p.IdVinculoConcedente!.Value)
                && idsVinculoMorador.Contains(p.IdVinculoConcedente!.Value))
            .OrderByDescending(p => p.DataEmissao)
            .ToListAsync(ct);

        if (passPermanentes.Count == 0)
            return;

        var idsAuthPerm = passPermanentes
            .Where(p => p.IdAutorizacaoRetirada is ulong)
            .Select(p => p.IdAutorizacaoRetirada!.Value)
            .Distinct()
            .ToList();
        var authsPermAtivas = idsAuthPerm.Count == 0
            ? []
            : await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
                .Where(a => idsAuthPerm.Contains(a.IdAutorizacaoRetirada!.Value)
                    && a.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa)
                .ToListAsync(ct);
        var authAtivaPorId = authsPermAtivas
            .Where(a => !EncomendaAutorizacaoValidade.ExpiradaEm(a.DataValidade, agora))
            .ToDictionary(a => a.IdAutorizacaoRetirada!.Value);

        foreach (var kv in pendentesSemPass)
        {
            if (kv.Value.IdVinculoDestinatario is not uint idVinc)
                continue;
            var pass = passPermanentes
                .FirstOrDefault(p => p.IdVinculoConcedente == idVinc
                    && p.IdAutorizacaoRetirada is ulong idAuth
                    && authAtivaPorId.ContainsKey(idAuth));
            if (pass?.IdPassaporteRetirada is null)
                continue;
            mapa[kv.Key] = pass.IdPassaporteRetirada.Value;
            kv.Value.IdPassaporteRetiradaAtivo = pass.IdPassaporteRetirada;
            kv.Value.PossuiPassaporteDigitalAtivo = true;
        }
    }

    private async Task PreencherAutorizacoesVigentesMoradorAsync(
        IList<GuardaEncomendaResumoDto> itens,
        HashSet<uint> idsVinculoMorador,
        CancellationToken ct)
    {
        if (itens.Count == 0 || idsVinculoMorador.Count == 0)
            return;

        var pendentes = itens
            .Where(i => i.Situacao == SituacaoEncomendaCodigos.Pendente)
            .ToList();
        if (pendentes.Count == 0)
        {
            foreach (var dto in itens)
                dto.AutorizacoesVigentes = [];
            return;
        }

        var agora = DateTime.UtcNow;
        var idCondominio = _tenant.RequireTenantId();
        var idsEncomenda = pendentes.Select(p => p.IdGuardaEncomenda).ToList();
        var encPorId = pendentes.ToDictionary(p => p.IdGuardaEncomenda);
        var vinculosDest = pendentes
            .Where(p => p.IdVinculoDestinatario is uint)
            .Select(p => p.IdVinculoDestinatario!.Value)
            .Distinct()
            .ToList();

        var pontuais = await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .Where(a => a.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Pontual
                && a.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa
                && a.IdGuardaEncomenda != null
                && idsEncomenda.Contains(a.IdGuardaEncomenda.Value)
                && idsVinculoMorador.Contains(a.IdVinculoConcedente!.Value))
            .ToListAsync(ct);
        pontuais = pontuais
            .Where(a => !EncomendaAutorizacaoValidade.ExpiradaEm(a.DataValidade, agora))
            .Where(a => encPorId[a.IdGuardaEncomenda!.Value].IdVinculoDestinatario == a.IdVinculoConcedente)
            .ToList();

        var pontuaisPorEnc = pontuais
            .GroupBy(a => a.IdGuardaEncomenda!.Value)
            .ToDictionary(g => g.Key, g => g.OrderBy(a => a.NomeTerceiro).ToList());

        var permanentes = await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .Where(a => a.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Permanente
                && a.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa
                && a.IdPessoaTerceiro != null && a.IdPessoaTerceiro > 0
                && vinculosDest.Contains(a.IdVinculoConcedente!.Value)
                && idsVinculoMorador.Contains(a.IdVinculoConcedente!.Value))
            .ToListAsync(ct);
        permanentes = permanentes
            .Where(a => !EncomendaAutorizacaoValidade.ExpiradaEm(a.DataValidade, agora))
            .ToList();
        var permPorVinculo = permanentes
            .GroupBy(a => a.IdVinculoConcedente!.Value)
            .ToDictionary(g => g.Key, g => g.OrderBy(a => a.NomeTerceiro).ToList());

        var passaportesItem = await (
            from item in _db.EncomendaPassaporteItem.AsNoTracking()
            join pass in _db.EncomendaPassaporteRetirada.AsNoTracking()
                on item.IdPassaporteRetirada equals pass.IdPassaporteRetirada
            where idsEncomenda.Contains(item.IdGuardaEncomenda!.Value)
                && item.SituacaoItem == SituacaoPassaporteItemCodigos.Elegivel
                && pass.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
                && pass.IdCondominio == idCondominio
                && pass.DataValidade >= agora
                && idsVinculoMorador.Contains(pass.IdVinculoConcedente!.Value)
            select new
            {
                IdGuardaEncomenda = item.IdGuardaEncomenda!.Value,
                IdPassaporteRetirada = pass.IdPassaporteRetirada!.Value,
                Nome = pass.NomeTerceiroExibicao,
                pass.DataEmissao,
                pass.IdVinculoConcedente
            }
        ).ToListAsync(ct);

        passaportesItem = passaportesItem
            .Where(p => encPorId[p.IdGuardaEncomenda].IdVinculoDestinatario == p.IdVinculoConcedente)
            .ToList();

        var passPorEnc = new Dictionary<ulong, List<(ulong IdPassaporte, string Nome)>>();
        foreach (var row in passaportesItem.OrderByDescending(x => x.DataEmissao))
        {
            if (!passPorEnc.TryGetValue(row.IdGuardaEncomenda, out var lista))
            {
                lista = [];
                passPorEnc[row.IdGuardaEncomenda] = lista;
            }

            if (lista.Any(x => x.IdPassaporte == row.IdPassaporteRetirada))
                continue;
            lista.Add((row.IdPassaporteRetirada, (row.Nome ?? "").Trim()));
        }

        var passaportesPermanentes = await _db.EncomendaPassaporteRetirada.AsNoTracking()
            .Where(p => p.TipoVinculo == TipoVinculoPassaporteCodigos.Permanente
                && p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
                && p.IdCondominio == idCondominio
                && p.DataValidade >= agora
                && vinculosDest.Contains(p.IdVinculoConcedente!.Value)
                && idsVinculoMorador.Contains(p.IdVinculoConcedente!.Value))
            .OrderByDescending(p => p.DataEmissao)
            .ToListAsync(ct);

        var idsAuthPassPerm = passaportesPermanentes
            .Where(p => p.IdAutorizacaoRetirada is ulong)
            .Select(p => p.IdAutorizacaoRetirada!.Value)
            .Distinct()
            .ToList();
        var authsPassPerm = idsAuthPassPerm.Count == 0
            ? []
            : permanentes.Where(a => idsAuthPassPerm.Contains(a.IdAutorizacaoRetirada!.Value)).ToList();
        var authPassPermPorId = authsPassPerm.ToDictionary(a => a.IdAutorizacaoRetirada!.Value);

        var passPermPorVinculo = new Dictionary<uint, List<(ulong IdPassaporte, string Nome)>>();
        foreach (var pass in passaportesPermanentes)
        {
            if (pass.IdVinculoConcedente is not uint idVinc
                || pass.IdPassaporteRetirada is not ulong idPass
                || pass.IdAutorizacaoRetirada is not ulong idAuth
                || !authPassPermPorId.ContainsKey(idAuth))
                continue;

            if (!passPermPorVinculo.TryGetValue(idVinc, out var lista))
            {
                lista = [];
                passPermPorVinculo[idVinc] = lista;
            }

            if (lista.Any(x => x.IdPassaporte == idPass))
                continue;
            lista.Add((idPass, (pass.NomeTerceiroExibicao ?? "").Trim()));
        }

        foreach (var dto in itens)
        {
            if (dto.Situacao != SituacaoEncomendaCodigos.Pendente)
            {
                dto.AutorizacoesVigentes = [];
                continue;
            }

            var listaAuth = new List<EncomendaAutorizacaoVigenteResumoDto>();

            if (pontuaisPorEnc.TryGetValue(dto.IdGuardaEncomenda, out var pts))
            {
                foreach (var a in pts)
                {
                    if (a.IdAutorizacaoRetirada is not ulong idAuth)
                        continue;
                    listaAuth.Add(new EncomendaAutorizacaoVigenteResumoDto
                    {
                        IdReferencia = idAuth,
                        Tipo = AutorizacaoVigenteTipoCodigos.Pontual,
                        NomeAutorizado = (a.NomeTerceiro ?? "").Trim()
                    });
                }
            }

            if (passPorEnc.TryGetValue(dto.IdGuardaEncomenda, out var pps))
            {
                foreach (var p in pps)
                {
                    listaAuth.Add(new EncomendaAutorizacaoVigenteResumoDto
                    {
                        IdReferencia = p.IdPassaporte,
                        Tipo = AutorizacaoVigenteTipoCodigos.PassaporteDigital,
                        NomeAutorizado = p.Nome
                    });
                }
            }

            if (dto.IdVinculoDestinatario is uint idVinculo)
            {
                if (permPorVinculo.TryGetValue(idVinculo, out var perms))
                {
                    foreach (var a in perms)
                    {
                        if (a.IdAutorizacaoRetirada is not ulong idAuth)
                            continue;
                        listaAuth.Add(new EncomendaAutorizacaoVigenteResumoDto
                        {
                            IdReferencia = idAuth,
                            Tipo = AutorizacaoVigenteTipoCodigos.Permanente,
                            NomeAutorizado = (a.NomeTerceiro ?? "").Trim()
                        });
                    }
                }

                if (passPermPorVinculo.TryGetValue(idVinculo, out var passPerms))
                {
                    foreach (var p in passPerms)
                    {
                        listaAuth.Add(new EncomendaAutorizacaoVigenteResumoDto
                        {
                            IdReferencia = p.IdPassaporte,
                            Tipo = AutorizacaoVigenteTipoCodigos.PassaporteDigital,
                            NomeAutorizado = p.Nome
                        });
                    }
                }
            }

            dto.AutorizacoesVigentes = OrdenarAutorizacoesVigentes(listaAuth);
        }
    }

    private static IReadOnlyList<EncomendaAutorizacaoVigenteResumoDto> OrdenarAutorizacoesVigentes(
        List<EncomendaAutorizacaoVigenteResumoDto> lista)
    {
        static int OrdemTipo(byte tipo) => tipo switch
        {
            AutorizacaoVigenteTipoCodigos.Pontual => 0,
            AutorizacaoVigenteTipoCodigos.PassaporteDigital => 1,
            AutorizacaoVigenteTipoCodigos.Permanente => 2,
            _ => 3
        };

        return lista
            .Where(a => !string.IsNullOrWhiteSpace(a.NomeAutorizado))
            .GroupBy(a => (a.Tipo, a.IdReferencia))
            .Select(g => g.First())
            .OrderBy(a => OrdemTipo(a.Tipo))
            .ThenBy(a => a.NomeAutorizado, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private async Task PreencherNomesResponsavelEventosAsync(
        IList<EncomendaEventoDto> eventos, CancellationToken ct)
    {
        if (eventos.Count == 0)
            return;

        var idsPessoa = eventos
            .Where(e => e.IdPessoaAtor is > 0)
            .Select(e => e.IdPessoaAtor!.Value)
            .Distinct()
            .ToList();

        var idsVinculo = eventos
            .Where(e => e.IdVinculoAtor is > 0)
            .Select(e => e.IdVinculoAtor!.Value)
            .Distinct()
            .ToList();

        var nomesPessoa = idsPessoa.Count == 0
            ? new Dictionary<uint, string?>()
            : await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                .Where(p => idsPessoa.Contains(p.IdPessoa!.Value))
                .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome, ct);

        var vinculoParaPessoa = new Dictionary<uint, uint>();
        if (idsVinculo.Count > 0)
        {
            var vinculos = await _db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
                .Where(v => idsVinculo.Contains(v.IdVinculo!.Value))
                .Select(v => new { IdVinculo = v.IdVinculo!.Value, IdPessoa = v.IdPessoa })
                .ToListAsync(ct);

            foreach (var v in vinculos)
            {
                if (v.IdPessoa is > 0)
                    vinculoParaPessoa[v.IdVinculo] = v.IdPessoa.Value;
            }

            var idsPessoaVinculo = vinculoParaPessoa.Values
                .Where(id => !nomesPessoa.ContainsKey(id))
                .Distinct()
                .ToList();
            if (idsPessoaVinculo.Count > 0)
            {
                var extra = await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                    .Where(p => idsPessoaVinculo.Contains(p.IdPessoa!.Value))
                    .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome, ct);
                foreach (var kv in extra)
                    nomesPessoa[kv.Key] = kv.Value;
            }
        }

        foreach (var ev in eventos)
        {
            if (ev.IdPessoaAtor is uint idPessoa
                && nomesPessoa.TryGetValue(idPessoa, out var nomePessoa)
                && !string.IsNullOrWhiteSpace(nomePessoa))
            {
                ev.NomeResponsavel = nomePessoa.Trim();
                continue;
            }

            if (ev.IdVinculoAtor is uint idVinculo
                && vinculoParaPessoa.TryGetValue(idVinculo, out var idPessoaVinc)
                && nomesPessoa.TryGetValue(idPessoaVinc, out var nomeVinc)
                && !string.IsNullOrWhiteSpace(nomeVinc))
            {
                ev.NomeResponsavel = nomeVinc.Trim();
            }
        }
    }

    private async Task PreencherRotuloLocalArmazenamentoAsync(
        IList<GuardaEncomendaResumoDto> itens, CancellationToken ct)
    {
        var idsLocal = itens
            .Where(i => i.IdLocal is uint)
            .Select(i => i.IdLocal!.Value)
            .Distinct()
            .ToList();
        if (idsLocal.Count == 0)
            return;

        var rotulos = await _db.Local.AsNoTracking()
            .Where(l => idsLocal.Contains(l.IdLocal!.Value))
            .ToDictionaryAsync(l => l.IdLocal!.Value, l => l.Descricao, ct);

        foreach (var dto in itens)
        {
            if (dto.IdLocal is not uint idLocal)
                continue;
            if (rotulos.TryGetValue(idLocal, out var desc) && !string.IsNullOrWhiteSpace(desc))
                dto.RotuloLocalArmazenamento = desc.Trim();
        }
    }

    private async Task<HashSet<uint>> IdsVinculosMoradorAsync(uint idPessoa, CancellationToken ct)
    {
        var idCondominio = _tenant.RequireTenantId();
        var vinculos = await VinculosMoradorAtivosAsync(idPessoa, idCondominio, ct);
        return vinculos
            .Where(v => v.IdVinculo != null)
            .Select(v => v.IdVinculo!.Value)
            .ToHashSet();
    }

    private IQueryable<GuardaEncomenda> QueryEncomendasMorador(HashSet<uint> idsVinculo) =>
        _db.GuardaEncomenda.AsNoTracking()
            .Where(e => e.IdVinculoDestinatario != null && idsVinculo.Contains(e.IdVinculoDestinatario.Value));

    private static (int Page, int PageSize) NormalizarPaginacaoMorador(int page, int pageSize)
    {
        page = Math.Max(1, page);
        if (pageSize is not (10 or 20 or 50))
            pageSize = 20;
        return (page, pageSize);
    }

    public async Task<GuardaEncomendaDetalheDto?> ObterDetalheMoradorAsync(
        ulong idGuardaEncomenda, uint idPessoa, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var item = await _db.GuardaEncomenda.AsNoTracking()
            .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idGuardaEncomenda, ct);
        if (item is null)
            return null;

        var vinculos = await VinculosMoradorAtivosAsync(idPessoa, idCondominio, ct);
        var titular = item.IdVinculoDestinatario is uint idVinc
            && vinculos.Any(v => v.IdVinculo == idVinc);
        if (!titular)
        {
            if (item.IdVinculoDestinatario is not uint idVinculoDest
                || !await NotificacaoEncomendaDelegadoElegibilidade.PermiteDetalheComoDelegadoAsync(
                    _db, idCondominio, idPessoa, idVinculoDest, item.IdUnidade, ct))
                throw new InvalidOperationException("Acesso não permitido a esta encomenda.");
        }

        return MapDetalhe(item, incluirDocumentoSensivel: false);
    }

    public async Task<IReadOnlyList<EncomendaEventoDto>> ListarEventosPortariaAsync(
        ulong idGuardaEncomenda, CancellationToken ct = default)
    {
        var existe = await _db.GuardaEncomenda.AsNoTracking()
            .AnyAsync(e => e.IdGuardaEncomenda == idGuardaEncomenda, ct);
        if (!existe)
            throw new InvalidOperationException("Encomenda não encontrada.");

        var eventos = await _db.EncomendaEvento.AsNoTracking()
            .Where(e => e.IdGuardaEncomenda == idGuardaEncomenda)
            .OrderByDescending(e => e.DataHoraEvento)
            .Select(e => new EncomendaEventoDto
            {
                IdEncomendaEvento = e.IdEncomendaEvento!.Value,
                TipoEvento = e.TipoEvento,
                DataHoraEvento = e.DataHoraEvento,
                IdPessoaAtor = e.IdPessoaAtor,
                IdVinculoAtor = e.IdVinculoAtor,
                Detalhe = e.Detalhe
            })
            .ToListAsync(ct);
        await PreencherNomesResponsavelEventosAsync(eventos, ct);
        return eventos;
    }

    public async Task<IReadOnlyList<MoradorUnidadeLookupDto>> ListarMoradoresAtivosUnidadeAsync(
        uint idUnidade, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var vinculos = await _db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .Where(v => v.IdUnidade == idUnidade
                && v.IdCondominio == idCondominio
                && v.CodigoPapelVinculo == PapelVinculoCodigos.Morador
                && v.DataInicio != null
                && v.DataInicio <= hoje
                && (v.DataFim == null || v.DataFim >= hoje))
            .ToListAsync(ct);

        var idsPessoa = vinculos.Where(v => v.IdPessoa != null).Select(v => v.IdPessoa!.Value).Distinct().ToList();
        var nomes = idsPessoa.Count == 0
            ? new Dictionary<uint, string?>()
            : await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                .Where(p => idsPessoa.Contains(p.IdPessoa!.Value))
                .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome, ct);

        return vinculos
            .Where(v => v.IdVinculo != null && v.IdPessoa != null)
            .Select(v => new MoradorUnidadeLookupDto
            {
                IdVinculo = v.IdVinculo!.Value,
                IdPessoa = v.IdPessoa!.Value,
                Nome = nomes.GetValueOrDefault(v.IdPessoa!.Value)
            })
            .OrderBy(m => m.Nome)
            .ToList();
    }

    public async Task<IReadOnlyList<EncomendaAutorizacaoRetirada>> ListarAutorizacoesMoradorAsync(
        uint idPessoa, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var vinculos = await VinculosMoradorAtivosAsync(idPessoa, idCondominio, ct);
        var ids = vinculos.Select(v => v.IdVinculo!.Value).ToList();
        if (ids.Count == 0)
            return [];

        return await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .Where(a => ids.Contains(a.IdVinculoConcedente!.Value))
            .Where(a =>
                a.TipoAutorizacao != TipoAutorizacaoRetiradaCodigos.Permanente
                || (a.IdPessoaTerceiro != null && a.IdPessoaTerceiro > 0))
            .OrderByDescending(a => a.DataCriacao)
            .ToListAsync(ct);
    }

    private async Task<EncomendaAutorizacaoRetirada> ValidarEConsumirAutorizacaoAsync(
        GuardaEncomenda encomenda, ulong? idAutorizacaoInformada, string nomeRetirante, CancellationToken ct)
    {
        if (idAutorizacaoInformada is not ulong idAuth)
            throw new InvalidOperationException("Autorização é obrigatória para retirada por terceiro sem QR.");

        var auth = await _db.EncomendaAutorizacaoRetirada
            .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == idAuth, ct)
            ?? throw new InvalidOperationException("Autorização não encontrada.");

        if (auth.Situacao != SituacaoAutorizacaoRetiradaCodigos.Ativa)
            throw new InvalidOperationException("Autorização inválida ou não está ativa.");
        if (EncomendaAutorizacaoValidade.ExpiradaEm(auth.DataValidade, DateTime.UtcNow))
            throw new InvalidOperationException("Autorização expirada.");
        if (auth.IdVinculoConcedente != encomenda.IdVinculoDestinatario)
            throw new InvalidOperationException("Autorização não pertence ao destinatário da encomenda.");

        if (auth.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Pontual)
        {
            if (auth.IdGuardaEncomenda != encomenda.IdGuardaEncomenda)
                throw new InvalidOperationException("Autorização pontual não refere esta encomenda.");
            auth.Situacao = SituacaoAutorizacaoRetiradaCodigos.Usada;
        }
        else if (auth.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Permanente)
        {
            if (auth.IdPessoaTerceiro is not uint idPessoaTerceiro || idPessoaTerceiro == 0)
                throw new InvalidOperationException("Autorização permanente inválida: selecione uma autorização vinculada a pessoa cadastrada.");
        }
        else
        {
            throw new InvalidOperationException("Tipo de autorização inválido.");
        }

        return auth;
    }

    private async Task<T> ExecutarComTransacaoRetryAsync<T>(
        Func<CancellationToken, Task<T>> operacao,
        CancellationToken ct,
        Action<long>? registrarCommitMs = null)
    {
        if (!_db.Database.IsRelational())
            return await operacao(ct);

        var strategy = _db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            var resultado = await operacao(ct);
            var swCommit = Stopwatch.StartNew();
            await tx.CommitAsync(ct);
            registrarCommitMs?.Invoke(swCommit.ElapsedMilliseconds);
            return resultado;
        });
    }

    private sealed class GerarCodigoEncomendaMetricas
    {
        public long TotalMs { get; set; }
        public long SqlEnsureMs { get; set; }
        public long SqlLockMs { get; set; }
        public long LoadRowMs { get; set; }
        public long SaveSeqMs { get; set; }
        public int SaveSeqCount { get; set; }
    }

    private async Task<string> GerarCodigoEncomendaAsync(
        uint idCondominio, CancellationToken ct, GerarCodigoEncomendaMetricas? metricas = null)
    {
        var total = metricas is null ? null : Stopwatch.StartNew();
        var ano = (ushort)DateTime.UtcNow.Year;

        uint proximo;
        if (EhMySql(_db))
        {
            proximo = await ReservarProximoSequencialMySqlAsync(idCondominio, ano, ct, metricas);
        }
        else
        {
            proximo = await ReservarProximoSequencialEfAsync(idCondominio, ano, ct, metricas);
        }

        if (metricas is not null && total is not null)
            metricas.TotalMs = total.ElapsedMilliseconds;

        return FormatarCodigoEncomenda(ano, proximo);
    }

    private static string FormatarCodigoEncomenda(ushort ano, uint proximo)
    {
        var largura = proximo <= 999_999 ? 6 : proximo.ToString().Length;
        return $"ENC-{ano}-{proximo.ToString().PadLeft(largura, '0')}";
    }

    private static bool EhMySql(AppDbContext db) =>
        db.Database.ProviderName?.Contains("MySql", StringComparison.OrdinalIgnoreCase) == true;

    /// <summary>Incremento atômico via LAST_INSERT_ID (1 round-trip de escrita + 1 leitura na mesma transação).</summary>
    private async Task<uint> ReservarProximoSequencialMySqlAsync(
        uint idCondominio, ushort ano, CancellationToken ct, GerarCodigoEncomendaMetricas? metricas)
    {
        var swUpsert = Stopwatch.StartNew();
        await _db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO EncomendaSequenciaCodigo (IdCondominio, Ano, UltimoSequencial)
            VALUES ({idCondominio}, {ano}, LAST_INSERT_ID(1))
            ON DUPLICATE KEY UPDATE UltimoSequencial = LAST_INSERT_ID(UltimoSequencial + 1)
            """);
        if (metricas is not null)
            metricas.SqlEnsureMs = swUpsert.ElapsedMilliseconds;

        var swRead = Stopwatch.StartNew();
        var proximo = await LerLastInsertIdNaSessaoMySqlAsync(ct);
        if (metricas is not null)
        {
            metricas.LoadRowMs = swRead.ElapsedMilliseconds;
            metricas.SqlLockMs = 0;
            metricas.SaveSeqMs = 0;
            metricas.SaveSeqCount = 0;
        }

        return proximo;
    }

    private async Task<uint> LerLastInsertIdNaSessaoMySqlAsync(CancellationToken ct)
    {
        var connection = _db.Database.GetDbConnection();
        if (connection.State != ConnectionState.Open)
            await _db.Database.OpenConnectionAsync(ct);

        await using var cmd = connection.CreateCommand();
        cmd.CommandText = "SELECT CAST(LAST_INSERT_ID() AS UNSIGNED)";
        if (_db.Database.CurrentTransaction?.GetDbTransaction() is { } tx)
            cmd.Transaction = tx;

        var raw = await cmd.ExecuteScalarAsync(ct);
        return raw switch
        {
            null or DBNull => throw new InvalidOperationException("LAST_INSERT_ID() não retornou sequência."),
            ulong u => u > uint.MaxValue
                ? throw new InvalidOperationException("Sequência ENC excedeu o limite suportado.")
                : (uint)u,
            long l when l >= 0 && l <= uint.MaxValue => (uint)l,
            int i when i >= 0 => (uint)i,
            decimal d when d >= 0 && d <= uint.MaxValue => (uint)d,
            _ => Convert.ToUInt32(raw)
        };
    }

    private async Task<uint> ReservarProximoSequencialEfAsync(
        uint idCondominio, ushort ano, CancellationToken ct, GerarCodigoEncomendaMetricas? metricas)
    {
        var swLoad = Stopwatch.StartNew();
        var row = await _db.EncomendaSequenciaCodigo
            .FirstOrDefaultAsync(s => s.IdCondominio == idCondominio && s.Ano == ano, ct);
        if (metricas is not null)
            metricas.LoadRowMs = swLoad.ElapsedMilliseconds;

        if (row is null)
        {
            row = new EncomendaSequenciaCodigo { IdCondominio = idCondominio, Ano = ano, UltimoSequencial = 0 };
            _db.EncomendaSequenciaCodigo.Add(row);
            var swSave = Stopwatch.StartNew();
            await _db.SaveChangesAsync(ct);
            if (metricas is not null)
            {
                metricas.SaveSeqMs += swSave.ElapsedMilliseconds;
                metricas.SaveSeqCount++;
            }
        }

        var proximo = row.UltimoSequencial + 1;
        row.UltimoSequencial = proximo;
        var swSaveSeq = Stopwatch.StartNew();
        await _db.SaveChangesAsync(ct);
        if (metricas is not null)
        {
            metricas.SaveSeqMs += swSaveSeq.ElapsedMilliseconds;
            metricas.SaveSeqCount++;
            metricas.SqlEnsureMs = 0;
            metricas.SqlLockMs = 0;
        }

        return proximo;
    }

    private async Task<PessoaVinculo> ValidarEntradaRecebimentoAsync(
        ReceberEncomendaRequest request, uint idPessoaFuncionario, uint idCondominio, CancellationToken ct)
    {
        if (EhMySql(_db))
            return await ValidarEntradaRecebimentoMySqlAsync(request, idPessoaFuncionario, idCondominio, ct);

        await ValidarFuncionarioPortariaAsync(idPessoaFuncionario, idCondominio, ct);
        var destinatario = await _db.PessoaVinculo.IgnoreQueryFilters()
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.IdVinculo == request.IdVinculoDestinatario, ct)
            ?? throw new InvalidOperationException("Destinatário inexistente.");
        if (request.IdLocal is uint idLocal)
            await ValidarLocalArmazenamentoAsync(idLocal, idCondominio, ct);
        return destinatario;
    }

    private async Task<PessoaVinculo> ValidarEntradaRecebimentoMySqlAsync(
        ReceberEncomendaRequest request, uint idPessoaFuncionario, uint idCondominio, CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();

        FormattableString sql;
        if (request.IdLocal is uint idLocal)
        {
            sql = $"""
                SELECT
                    EXISTS (
                        SELECT 1 FROM PessoaVinculo pv_f
                        WHERE pv_f.IdPessoa = {idPessoaFuncionario}
                          AND pv_f.IdCondominio = {idCondominio}
                          AND pv_f.DataInicio IS NOT NULL AND pv_f.DataInicio <= {hoje}
                          AND (pv_f.DataFim IS NULL OR pv_f.DataFim >= {hoje})
                          AND pv_f.CodigoPapelVinculo IN (
                            {PapelVinculoCodigos.Funcionario},
                            {PapelVinculoCodigos.Terceirizado},
                            {PapelVinculoCodigos.Sindico},
                            {PapelVinculoCodigos.Subsindico},
                            {PapelVinculoCodigos.Entregador},
                            {PapelVinculoCodigos.Administradora},
                            {PapelVinculoCodigos.Conselheiro})
                    ) AS FuncionarioOk,
                    EXISTS (
                        SELECT 1 FROM Local l
                        WHERE l.IdLocal = {idLocal}
                          AND l.IdCondominio = {idCondominio}
                          AND l.TipoLocal = {LocalTipoCodigos.Armazenamento}
                    ) AS LocalOk,
                    pv.IdVinculo AS IdVinculo,
                    pv.IdPessoa AS IdPessoa,
                    pv.CodigoPapelVinculo AS CodigoPapelVinculo,
                    pv.IdCondominio AS IdCondominio,
                    pv.IdUnidade AS IdUnidade,
                    pv.DataInicio AS DataInicio,
                    pv.DataFim AS DataFim
                FROM PessoaVinculo pv
                WHERE pv.IdVinculo = {request.IdVinculoDestinatario}
                LIMIT 1
                """;
        }
        else
        {
            sql = $"""
                SELECT
                    EXISTS (
                        SELECT 1 FROM PessoaVinculo pv_f
                        WHERE pv_f.IdPessoa = {idPessoaFuncionario}
                          AND pv_f.IdCondominio = {idCondominio}
                          AND pv_f.DataInicio IS NOT NULL AND pv_f.DataInicio <= {hoje}
                          AND (pv_f.DataFim IS NULL OR pv_f.DataFim >= {hoje})
                          AND pv_f.CodigoPapelVinculo IN (
                            {PapelVinculoCodigos.Funcionario},
                            {PapelVinculoCodigos.Terceirizado},
                            {PapelVinculoCodigos.Sindico},
                            {PapelVinculoCodigos.Subsindico},
                            {PapelVinculoCodigos.Entregador},
                            {PapelVinculoCodigos.Administradora},
                            {PapelVinculoCodigos.Conselheiro})
                    ) AS FuncionarioOk,
                    1 AS LocalOk,
                    pv.IdVinculo AS IdVinculo,
                    pv.IdPessoa AS IdPessoa,
                    pv.CodigoPapelVinculo AS CodigoPapelVinculo,
                    pv.IdCondominio AS IdCondominio,
                    pv.IdUnidade AS IdUnidade,
                    pv.DataInicio AS DataInicio,
                    pv.DataFim AS DataFim
                FROM PessoaVinculo pv
                WHERE pv.IdVinculo = {request.IdVinculoDestinatario}
                LIMIT 1
                """;
        }

        var row = await _db.Database.SqlQuery<PreRecebimentoValidacaoRow>(sql).FirstOrDefaultAsync(ct)
            ?? throw new InvalidOperationException("Destinatário inexistente.");

        if (row.FuncionarioOk == 0)
            throw new InvalidOperationException("Colaborador sem vínculo ativo de portaria no condomínio.");

        if (request.IdLocal is uint idLocalArmazenamento && row.LocalOk == 0)
        {
            var local = await _db.Local.IgnoreQueryFilters().AsNoTracking()
                .FirstOrDefaultAsync(l => l.IdLocal == idLocalArmazenamento, ct);
            if (local is null)
                throw new InvalidOperationException("Local inexistente.");
            if (local.TipoLocal != LocalTipoCodigos.Armazenamento)
                throw new InvalidOperationException("Local deve ser do tipo Armazenamento.");
            if (local.IdCondominio != idCondominio)
                throw new InvalidOperationException("Local não pertence ao condomínio ativo.");
        }

        return new PessoaVinculo
        {
            IdVinculo = row.IdVinculo,
            IdPessoa = row.IdPessoa,
            CodigoPapelVinculo = row.CodigoPapelVinculo,
            IdCondominio = row.IdCondominio,
            IdUnidade = row.IdUnidade,
            DataInicio = row.DataInicio,
            DataFim = row.DataFim
        };
    }

    private sealed class PreRecebimentoValidacaoRow
    {
        public int FuncionarioOk { get; set; }
        public int LocalOk { get; set; }
        public uint? IdVinculo { get; set; }
        public uint? IdPessoa { get; set; }
        public uint? CodigoPapelVinculo { get; set; }
        public uint? IdCondominio { get; set; }
        public uint? IdUnidade { get; set; }
        public DateOnly? DataInicio { get; set; }
        public DateOnly? DataFim { get; set; }
    }

    private async Task ValidarFuncionarioPortariaAsync(uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var ok = await _db.PessoaVinculo.IgnoreQueryFilters().AnyAsync(v =>
            v.IdPessoa == idPessoa
            && v.IdCondominio == idCondominio
            && v.DataInicio != null
            && v.DataInicio <= hoje
            && (v.DataFim == null || v.DataFim >= hoje)
            && PapeisRecebimentoPortaria.Contains(v.CodigoPapelVinculo!.Value), ct);
        if (!ok)
            throw new InvalidOperationException("Colaborador sem vínculo ativo de portaria no condomínio.");
    }

    private static void ValidarDestinatarioMorador(PessoaVinculo destinatario, uint? idUnidade, uint idCondominio)
    {
        if (destinatario.CodigoPapelVinculo != PapelVinculoCodigos.Morador)
            throw new InvalidOperationException("Destinatário deve ser morador ativo na unidade.");
        if (destinatario.IdCondominio != idCondominio)
            throw new InvalidOperationException("Destinatário não pertence ao condomínio ativo.");
        if (idUnidade is uint unidade && destinatario.IdUnidade != unidade)
            throw new InvalidOperationException("Destinatário não está vinculado à unidade informada.");
        if (!PessoaVinculoAtivo.EstaAtivo(destinatario.DataInicio, destinatario.DataFim))
            throw new InvalidOperationException("Vínculo do destinatário não está ativo.");
    }

    private async Task ValidarConcedenteMoradorAsync(
        uint idVinculoConcedente, uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        var vinculo = await _db.PessoaVinculo.IgnoreQueryFilters()
            .FirstOrDefaultAsync(v => v.IdVinculo == idVinculoConcedente, ct)
            ?? throw new InvalidOperationException("Vínculo concedente inexistente.");
        if (vinculo.IdPessoa != idPessoa)
            throw new InvalidOperationException("O morador só pode conceder autorização em nome do próprio vínculo.");
        ValidarDestinatarioMorador(vinculo, vinculo.IdUnidade, idCondominio);
    }

    private async Task ValidarLocalArmazenamentoAsync(uint idLocal, uint idCondominio, CancellationToken ct)
    {
        var local = await _db.Local.FirstOrDefaultAsync(l => l.IdLocal == idLocal, ct)
            ?? throw new InvalidOperationException("Local inexistente.");
        if (local.TipoLocal != LocalTipoCodigos.Armazenamento)
            throw new InvalidOperationException("Local deve ser do tipo Armazenamento.");
        if (local.IdCondominio != idCondominio)
            throw new InvalidOperationException("Local não pertence ao condomínio ativo.");
    }

    public async Task<IReadOnlyList<PessoaAutorizacaoRetiradaLookupDto>> ListarPessoasParaAutorizacaoPermanenteAsync(
        string? filter, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var f = filter?.Trim();
        if (string.IsNullOrEmpty(f) || f.Length < 3)
            return [];

        var idsVinculo = _db.PessoaVinculo.IgnoreQueryFilters()
            .Where(v => v.IdCondominio == idCondominio)
            .Select(v => v.IdPessoa);
        var idsFornecedor = _db.Fornecedor.AsNoTracking()
            .Where(fr => fr.IdCondominio == idCondominio)
            .Select(fr => fr.IdPessoa);
        var idsPessoa = await idsVinculo.Union(idsFornecedor).Distinct().ToListAsync(ct);
        if (idsPessoa.Count == 0)
            return [];

        var query = _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.IdPessoa != null && idsPessoa.Contains(p.IdPessoa));
        var digits = DocumentoValidator.NormalizarCpfCnpj(f);
        if (!string.IsNullOrEmpty(digits) && digits.Length >= 3)
        {
            query = query.Where(p =>
                (p.Nome != null && p.Nome.Contains(f))
                || (p.CPFCNPJ != null && p.CPFCNPJ.Contains(digits)));
        }
        else
        {
            query = query.Where(p => p.Nome != null && p.Nome.Contains(f));
        }

        var pessoas = await query.OrderBy(p => p.Nome).Take(20).ToListAsync(ct);
        var ids = pessoas.Where(p => p.IdPessoa != null).Select(p => p.IdPessoa!.Value).ToList();
        if (ids.Count == 0)
            return [];

        var emails = await _db.Pessoafisica.IgnoreQueryFilters().AsNoTracking()
            .Where(pf => pf.IdPessoa != null && ids.Contains(pf.IdPessoa.Value))
            .ToDictionaryAsync(pf => pf.IdPessoa!.Value, pf => pf.Email, ct);
        var pjs = await _db.PessoaJuridica.IgnoreQueryFilters().AsNoTracking()
            .Where(pj => pj.IdPessoa != null && ids.Contains(pj.IdPessoa.Value))
            .ToDictionaryAsync(pj => pj.IdPessoa!.Value, pj => pj.NomeFantasia, ct);

        return pessoas.Select(p =>
        {
            var id = p.IdPessoa!.Value;
            string? secundaria = null;
            if (pjs.TryGetValue(id, out var fantasia) && !string.IsNullOrWhiteSpace(fantasia))
                secundaria = fantasia.Trim();
            else if (!string.IsNullOrWhiteSpace(p.CPFCNPJ))
                secundaria = p.CPFCNPJ.Trim();
            else if (emails.TryGetValue(id, out var email) && !string.IsNullOrWhiteSpace(email))
                secundaria = email.Trim();

            return new PessoaAutorizacaoRetiradaLookupDto
            {
                IdPessoa = id,
                Nome = p.Nome?.Trim() ?? $"Pessoa {id}",
                IdentificacaoSecundaria = secundaria
            };
        }).ToList();
    }

    private async Task<(uint? IdPessoaTerceiro, string NomeTerceiro)> ResolverTerceiroAutorizacaoAsync(
        byte tipoAutorizacao,
        uint? idPessoaInformado,
        string? nomeInformado,
        uint idVinculoConcedente,
        uint idCondominio,
        CancellationToken ct)
    {
        if (tipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Permanente)
        {
            if (idPessoaInformado is not uint idPessoa || idPessoa == 0)
                throw new InvalidOperationException("Selecione uma pessoa cadastrada para autorização permanente.");

            var nomeCadastro = await ObterNomePessoaElegivelCondominioAsync(idPessoa, idCondominio, ct);
            await GarantirSemDuplicidadePermanenteAtivaAsync(
                idVinculoConcedente, idPessoa, ct);
            return (idPessoa, nomeCadastro);
        }

        if (string.IsNullOrWhiteSpace(nomeInformado))
            throw new InvalidOperationException("Nome do autorizado é obrigatório.");

        uint? idGravado = null;
        if (idPessoaInformado is uint idOpcional && idOpcional > 0)
        {
            await GarantirPessoaElegivelCondominioAsync(idOpcional, idCondominio, ct);
            idGravado = idOpcional;
        }

        return (idGravado, nomeInformado.Trim());
    }

    private async Task<string> ObterNomePessoaElegivelCondominioAsync(uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        await GarantirPessoaElegivelCondominioAsync(idPessoa, idCondominio, ct);
        var pessoa = await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(p => p.IdPessoa == idPessoa, ct)
            ?? throw new InvalidOperationException("Pessoa autorizada não encontrada.");
        if (string.IsNullOrWhiteSpace(pessoa.Nome))
            throw new InvalidOperationException("Pessoa sem nome cadastrado.");
        return pessoa.Nome.Trim();
    }

    private async Task GarantirPessoaElegivelCondominioAsync(uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        var noCondominio = await _db.PessoaVinculo.IgnoreQueryFilters().AnyAsync(
            v => v.IdPessoa == idPessoa && v.IdCondominio == idCondominio, ct)
            || await _db.Fornecedor.AsNoTracking().AnyAsync(
                f => f.IdPessoa == idPessoa && f.IdCondominio == idCondominio, ct);
        if (!noCondominio)
            throw new InvalidOperationException("Pessoa não pertence ao cadastro deste condomínio.");
    }

    private async Task GarantirSemDuplicidadePermanenteAtivaAsync(
        uint idVinculoConcedente, uint idPessoaTerceiro, CancellationToken ct)
    {
        var agora = DateTime.UtcNow;
        var ativas = await _db.EncomendaAutorizacaoRetirada
            .Where(a =>
                a.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Permanente
                && a.IdVinculoConcedente == idVinculoConcedente
                && a.IdPessoaTerceiro == idPessoaTerceiro
                && a.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa)
            .ToListAsync(ct);

        if (ativas.Any(a => !EncomendaAutorizacaoValidade.ExpiradaEm(a.DataValidade, agora)))
            throw new InvalidOperationException(
                "Já existe autorização permanente ativa para esta pessoa neste vínculo.");
    }

    private async Task<List<PessoaVinculo>> VinculosMoradorAtivosAsync(uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        return await _db.PessoaVinculo.IgnoreQueryFilters()
            .Where(v => v.IdPessoa == idPessoa
                && v.IdCondominio == idCondominio
                && v.CodigoPapelVinculo == PapelVinculoCodigos.Morador
                && v.DataInicio != null
                && v.DataInicio <= hoje
                && (v.DataFim == null || v.DataFim >= hoje))
            .ToListAsync(ct);
    }

    private void AdicionarEvento(
        uint idCondominio,
        ulong? idGuardaEncomenda,
        ulong? idAutorizacao,
        string tipo,
        DateTime quando,
        uint? idPessoaAtor,
        uint? idVinculoAtor,
        string detalhe)
    {
        _db.EncomendaEvento.Add(new EncomendaEvento
        {
            IdCondominio = idCondominio,
            IdGuardaEncomenda = idGuardaEncomenda,
            IdAutorizacaoRetirada = idAutorizacao,
            TipoEvento = tipo,
            DataHoraEvento = quando,
            IdPessoaAtor = idPessoaAtor,
            IdVinculoAtor = idVinculoAtor,
            Detalhe = detalhe
        });
    }

    private async Task RegistrarEventoAsync(
        uint idCondominio,
        ulong? idGuardaEncomenda,
        ulong? idAutorizacao,
        string tipo,
        DateTime quando,
        uint? idPessoaAtor,
        uint? idVinculoAtor,
        string detalhe,
        CancellationToken ct)
    {
        AdicionarEvento(idCondominio, idGuardaEncomenda, idAutorizacao, tipo, quando, idPessoaAtor, idVinculoAtor, detalhe);
        await _db.SaveChangesAsync(ct);
    }

    private static string? NormalizarOpcional(string? valor, int max)
    {
        if (string.IsNullOrWhiteSpace(valor))
            return null;
        var t = valor.Trim();
        return t.Length > max ? t[..max] : t;
    }

    private static GuardaEncomendaResumoDto MapResumo(GuardaEncomenda e) => new()
    {
        IdGuardaEncomenda = e.IdGuardaEncomenda!.Value,
        CodigoEncomenda = e.CodigoEncomenda,
        Situacao = e.Situacao,
        IdUnidade = e.IdUnidade,
        IdVinculoDestinatario = e.IdVinculoDestinatario,
        DataHoraEntrada = e.DataHoraEntrada,
        DataHoraRetirada = e.DataHoraRetirada,
        Transportadora = e.Transportadora,
        CodigoRastreio = e.CodigoRastreio,
        IdLocal = e.IdLocal
    };

    private static GuardaEncomendaDetalheDto MapDetalhe(GuardaEncomenda e, bool incluirDocumentoSensivel)
    {
        var dto = new GuardaEncomendaDetalheDto
        {
            IdGuardaEncomenda = e.IdGuardaEncomenda!.Value,
            CodigoEncomenda = e.CodigoEncomenda,
            Situacao = e.Situacao,
            IdUnidade = e.IdUnidade,
            IdVinculoDestinatario = e.IdVinculoDestinatario,
            DataHoraEntrada = e.DataHoraEntrada,
            DataHoraRetirada = e.DataHoraRetirada,
            Transportadora = e.Transportadora,
            CodigoRastreio = e.CodigoRastreio,
            IdLocal = e.IdLocal,
            ChaveFotoEncomenda = e.ChaveFotoEncomenda,
            TipoRetirante = e.TipoRetirante,
            NomeRetirante = e.NomeRetirante,
            MetodoValidacao = e.MetodoValidacao,
            IdAutorizacaoRetirada = e.IdAutorizacaoRetirada,
            DocumentoRetirante = incluirDocumentoSensivel ? e.DocumentoRetirante : null,
            IdPessoaEntrada = e.IdPessoaEntrada,
            IdPessoaFuncionarioRetirada = e.IdPessoaFuncionarioRetirada
        };
        return dto;
    }
}