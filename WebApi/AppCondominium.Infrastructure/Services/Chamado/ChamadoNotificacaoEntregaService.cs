using System.Globalization;
using System.Text.Json;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Notificacoes;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Email;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using E = AppCondominium.Domain.Chamados.ChamadoNotificacaoEntregaSituacao;

namespace AppCondominium.Infrastructure.Services.Chamado;

public sealed class ChamadoNotificacaoEntregaService(
    AppDbContext db, ICondominioContext tenant, ChamadoAcessoService acesso,
    IPreferenciaNotificacaoService preferencias, IFcmMessagingClient fcm,
    ILogger<ChamadoNotificacaoEntregaService> logger) : IChamadoNotificacaoEntregaService
{
    private const int MaxTentativas = 5;
    private static readonly int[] RetentativasMinutos = [1, 5, 15, 45, 120];
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task RegistrarEntregasPublicacaoAsync(ulong idChamado, ulong idChamadoHistorico,
        uint idCondominio, string codigoTipo, DateTime dataCriacao, CancellationToken ct = default)
    {
        if (idCondominio != db.CurrentTenantId) throw new InvalidOperationException("Condomínio da publicação inválido.");
        var tipo = NotificacaoTipoCatalogo.Exigir(codigoTipo);
        var chamado = await acesso.Publicados().AsNoTracking().SingleAsync(c => c.IdChamado == idChamado, ct);
        if (!await db.ChamadoHistorico.AnyAsync(h => h.IdChamadoHistorico == idChamadoHistorico
            && h.IdChamado == idChamado && h.Publicado, ct))
            throw new InvalidOperationException("Só publicações concluídas podem ser notificadas.");
        var pessoas = new HashSet<uint>();
        if (ChamadoAcessoService.ParaAdministracao(codigoTipo))
        {
            var config = await db.ChamadoNotificacaoDestinatario.AsNoTracking().ToListAsync(ct);
            var perfis = config.Where(x => x.IdPerfil != null).Select(x => x.IdPerfil!.Value).ToArray();
            var explicitas = config.Where(x => x.IdPessoa != null).Select(x => x.IdPessoa!.Value).ToArray();
            if (config.Count > 0)
            {
                var ativos = acesso.VinculosAtivos().Where(v => v.IdPessoa != null
                    && ((v.IdPerfil != null && perfis.Contains(v.IdPerfil.Value))
                        || explicitas.Contains(v.IdPessoa!.Value)));
                pessoas.UnionWith(await ativos.Select(v => v.IdPessoa!.Value).Distinct().ToListAsync(ct));
            }
            else if (codigoTipo == "CHAMADO_NOVO")
            {
                logger.LogWarning(
                    "Chamados sem destinatários configurados no condomínio {IdCondominio}; nenhum destinatário administrativo será incluído até a configuração na aba Chamados.",
                    idCondominio);
            }
        }
        if (ChamadoAcessoService.ParaAutor(codigoTipo) && chamado.IdPessoaAutor is uint autor)
            pessoas.Add(autor);
        if (codigoTipo == "CHAMADO_NOVO" && chamado.IdPessoaAutor is uint solicitante)
        {
            var atorAbertura = await db.ChamadoHistorico.AsNoTracking()
                .Where(h => h.IdChamadoHistorico == idChamadoHistorico)
                .Select(h => h.IdPessoaAtor)
                .FirstOrDefaultAsync(ct);
            if (atorAbertura != 0 && atorAbertura != solicitante)
                pessoas.Add(solicitante);
        }
        if (ChamadoAcessoService.ParaSeguidores(codigoTipo))
            pessoas.UnionWith(await acesso.SeguidoresComAcesso(chamado).Where(s => s.IdPessoa != null)
                .Select(s => s.IdPessoa!.Value).Distinct().ToListAsync(ct));

        var existentes = (await db.ChamadoNotificacaoEntrega.AsNoTracking().Where(e => e.IdChamadoHistorico == idChamadoHistorico
            && e.CodigoTipo == codigoTipo).Select(e => new { e.IdPessoa, e.Canal }).ToListAsync(ct))
            .Select(e => (e.IdPessoa, e.Canal)).ToHashSet();
        var entregas = new List<ChamadoNotificacaoEntrega>();
        foreach (var pessoa in pessoas)
        {
            if (!await acesso.PodeReceberAsync(chamado, pessoa, codigoTipo, ct)) continue;
            if (tipo.EmailDisponivel && !existentes.Contains((pessoa, ChamadoNotificacaoCanal.Email))
                && await preferencias.CanalAtivoAsync(pessoa, codigoTipo, NotificacaoCanal.Email, ct))
                Adicionar(pessoa, ChamadoNotificacaoCanal.Email);
            if (tipo.PushDisponivel && !existentes.Contains((pessoa, ChamadoNotificacaoCanal.Push))
                && await preferencias.CanalAtivoAsync(pessoa, codigoTipo, NotificacaoCanal.Push, ct))
                Adicionar(pessoa, ChamadoNotificacaoCanal.Push);
        }
        if (entregas.Count == 0) return;

        db.ChamadoNotificacaoEntrega.AddRange(entregas);
        await db.SaveChangesAsync(ct);
        foreach (var e in entregas)
            e.ChaveIdempotencia = $"CHAM|{e.IdChamadoNotificacaoEntrega!.Value.ToString(CultureInfo.InvariantCulture)}|{(e.Canal == ChamadoNotificacaoCanal.Email ? "E" : "P")}";
        await db.SaveChangesAsync(ct);

        void Adicionar(uint pessoa, string canal) => entregas.Add(new()
        {
            IdChamado = idChamado, IdChamadoHistorico = idChamadoHistorico, IdCondominio = idCondominio,
            IdPessoa = pessoa, Canal = canal, CodigoTipo = codigoTipo, DataCriacao = dataCriacao,
            // A chave definitiva depende do AUTO_INCREMENT e ainda é gravada na mesma transação.
            ChaveIdempotencia = $"TEMP|{Guid.NewGuid():N}"
        });
    }

    internal Task SincronizarFilaParaTestesAsync(int limite, CancellationToken ct = default) =>
        SincronizarFilaAsync(limite, ct);

    public async Task<int> ReprocessarPendentesAsync(int maxItens = 20, CancellationToken ct = default)
    {
        var tenantAnterior = tenant.IdCondominio;
        var processados = 0;
        var candidatasLidas = 0;
        var agora = DateTime.UtcNow;
        var limite = Math.Clamp(maxItens, 1, 100);
        try
        {
            try
            {
                await SincronizarFilaAsync(limite, ct);
            }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex)
            {
                logger.LogError(ex,
                    "Falha ao sincronizar entregas de chamado com a fila de e-mail; reprocessamento de pendentes continua.");
            }

            var pendentes = await db.ChamadoNotificacaoEntrega.IgnoreQueryFilters().AsNoTracking()
                .Where(e => e.Situacao == E.Pendente && (e.ProximaTentativaEm == null || e.ProximaTentativaEm <= agora))
                .OrderBy(e => e.DataCriacao).ThenBy(e => e.IdChamadoNotificacaoEntrega).Take(limite).ToListAsync(ct);
            candidatasLidas = pendentes.Count;
            if (pendentes.Count > 0)
            {
                logger.LogDebug(
                    "Reprocessamento de Chamados: {Pendentes} entrega(s) candidata(s); tenant HTTP anterior {TenantAnterior}.",
                    pendentes.Count, tenantAnterior);
            }

            foreach (var candidata in pendentes)
            {
                ct.ThrowIfCancellationRequested();
                if (candidata.IdCondominio is not uint condominio) continue;
                tenant.SetCondominio(condominio);
                var entrega = await ReservarAsync(candidata, ct);
                if (entrega is null)
                {
                    logger.LogWarning(
                        "Entrega de chamado {IdEntrega} não reservada (condomínio {IdCondominio}, tenant EF {TenantEf}).",
                        candidata.IdChamadoNotificacaoEntrega, condominio, db.CurrentTenantId);
                    continue;
                }
                try
                {
                    if (entrega.Canal == ChamadoNotificacaoCanal.Email)
                        await EnfileirarEmailAsync(entrega.IdChamadoNotificacaoEntrega!.Value, condominio, ct);
                    else
                        await ProcessarPushAsync(entrega, ct);
                    processados++;
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    logger.LogWarning(ex, "Falha na entrega de notificação do chamado {IdEntrega}.", entrega.IdChamadoNotificacaoEntrega);
                    db.ChangeTracker.Clear();
                    var atual = await db.ChamadoNotificacaoEntrega.SingleOrDefaultAsync(e =>
                        e.IdChamadoNotificacaoEntrega == entrega.IdChamadoNotificacaoEntrega, ct);
                    if (atual?.Situacao == E.Pendente)
                    {
                        Falhou(atual, "Falha ao processar a notificação.");
                        await db.SaveChangesAsync(ct);
                    }
                }
            }
        }
        finally
        {
            if (tenantAnterior is uint original) tenant.SetCondominio(original);
            else tenant.Clear();
        }

        if (processados == 0 && candidatasLidas > 0)
        {
            logger.LogWarning(
                "Reprocessamento de Chamados: {Pendentes} candidata(s) e nenhuma processada — verificar reserva (BloquearEntrega) ou filtros.",
                candidatasLidas);
        }

        return processados;
    }

    private Task<ChamadoNotificacaoEntrega?> ReservarAsync(ChamadoNotificacaoEntrega candidata, CancellationToken ct) =>
        ChamadoPublicacaoService.EmTransacaoAsync<ChamadoNotificacaoEntrega?>(db, async token =>
        {
            if (candidata.IdCondominio is not uint condominio)
                return null;
            var e = await BloquearEntregaAsync(candidata.IdChamadoNotificacaoEntrega!.Value, condominio, token);
            var agora = DateTime.UtcNow;
            if (e?.Situacao != E.Pendente || e.ProximaTentativaEm > agora || e.Tentativas != candidata.Tentativas)
                return null;
            if (e.Tentativas >= MaxTentativas)
            {
                e.Situacao = E.Falha;
                e.ProximaTentativaEm = null;
                e.UltimoErro ??= "Limite de tentativas atingido.";
                return null;
            }
            e.Tentativas++;
            e.DataUltimaTentativa = agora;
            // Lease persistente: não mantém uma transação aberta durante chamadas ao FCM.
            e.ProximaTentativaEm = agora.AddMinutes(15);
            return e;
        }, ct);

    private Task EnfileirarEmailAsync(ulong idEntrega, uint idCondominio, CancellationToken ct) =>
        ChamadoPublicacaoService.EmTransacaoAsync(db, async token =>
        {
            var e = await BloquearEntregaAsync(idEntrega, idCondominio, token);
            if (e?.Situacao != E.Pendente) return false;
            var pessoa = e.IdPessoa!.Value;
            if (!await PodeEnviarAsync(e, NotificacaoCanal.Email, token)
                || await ObterEmailAsync(db, pessoa, token) is not string endereco)
            {
                Ignorar(e);
                return false;
            }
            var existente = await db.EmailQueues.SingleOrDefaultAsync(q => q.ChaveIdempotencia == e.ChaveIdempotencia, token);
            if (existente is null)
            {
                existente = new() { ChaveIdempotencia = e.ChaveIdempotencia };
                await ChamadoEmailFilaConteudo.PreencherFilaComTemplateAsync(
                    db, existente, idCondominio, pessoa, e.IdChamado!.Value, e.CodigoTipo!, endereco, token);
                db.EmailQueues.Add(existente);
                await db.SaveChangesAsync(token);
            }
            else if (await ChamadoEmailFilaConteudo.RegravarTemplateSeLegadoAsync(db, existente, e, endereco, token))
            {
                await db.SaveChangesAsync(token);
            }
            e.Situacao = E.Enfileirado;
            e.IdEmailQueue = existente.Id;
            e.ProximaTentativaEm = null;
            e.UltimoErro = null;
            return true;
        }, ct);

    private async Task ProcessarPushAsync(ChamadoNotificacaoEntrega e, CancellationToken ct)
    {
        if (!await PodeEnviarAsync(e, NotificacaoCanal.Push, ct))
        {
            Ignorar(e);
            await db.SaveChangesAsync(ct);
            return;
        }

        var estado = e.EstadoEnvioPush is null ? new EstadoPush() : JsonSerializer.Deserialize<EstadoPush>(e.EstadoEnvioPush, Json) ?? new();
        var ativos = await db.PessoaDispositivoPush.AsNoTracking().Where(d =>
            d.IdPessoa == e.IdPessoa && d.Situacao == PessoaDispositivoPushSituacao.Ativo).ToListAsync(ct);
        var porId = ativos.ToDictionary(d => d.IdPessoaDispositivoPush!.Value);
        foreach (var id in estado.Dispositivos.Keys.Where(id => !porId.ContainsKey(id)).ToArray())
        {
            if (estado.Dispositivos[id].Situacao == "falha_temp")
                estado.Dispositivos[id] = estado.Dispositivos[id] with { Situacao = "ignorado" };
        }
        foreach (var (id, dispositivo) in porId)
        {
            estado.Dispositivos.TryGetValue(id, out var anterior);
            if (anterior?.Situacao is "ok" or "falha_def") continue;
            if (!await PodeEnviarAsync(e, NotificacaoCanal.Push, ct))
            {
                Ignorar(e);
                await db.SaveChangesAsync(ct);
                return;
            }
            var resultado = fcm.Disponivel
                ? await fcm.EnviarChamadoAsync(new(dispositivo.FcmToken, e.CodigoTipo!, e.IdCondominio!.Value,
                    e.IdChamado!.Value, ChamadoProtocolo.Formatar(e.IdChamado.Value), null), ct)
                : new FcmSendResult(false, null, false, "fcm_indisponivel");
            estado.Dispositivos[id] = new(
                resultado.Aceito ? "ok" : resultado.TokenInvalido ? "falha_def" : "falha_temp",
                resultado.MessageId, resultado.CodigoErro, (anterior?.Tentativas ?? 0) + 1);
            e.EstadoEnvioPush = JsonSerializer.Serialize(estado, Json);
            if (resultado.TokenInvalido)
            {
                var disp = await db.PessoaDispositivoPush.SingleOrDefaultAsync(d => d.IdPessoaDispositivoPush == id
                    && d.IdPessoa == dispositivo.IdPessoa && d.FcmToken == dispositivo.FcmToken, ct);
                if (disp is not null)
                {
                    disp.Situacao = PessoaDispositivoPushSituacao.Inativo;
                    disp.DataAtualizacao = DateTime.UtcNow;
                }
            }
            await db.SaveChangesAsync(ct);
        }

        e.EstadoEnvioPush = JsonSerializer.Serialize(estado, Json);
        if (estado.Dispositivos.Values.Any(d => d.Situacao == "falha_temp"))
            Falhou(e, "Falha temporária ao enviar push.");
        else
        {
            e.Situacao = estado.Dispositivos.Count == 0 ? E.Ignorado : E.Concluido;
            e.ProximaTentativaEm = null;
            e.UltimoErro = null;
        }
        await db.SaveChangesAsync(ct);
    }

    private async Task<bool> PodeEnviarAsync(ChamadoNotificacaoEntrega e, NotificacaoCanal canal, CancellationToken ct) =>
        await acesso.PodeReceberNotificacaoAsync(e.IdChamado!.Value, e.IdPessoa!.Value, e.CodigoTipo!, ct)
        && await preferencias.CanalAtivoAsync(e.IdPessoa.Value, e.CodigoTipo!, canal, ct);

    /// <summary>
    /// Bloqueia a entrega por PK. O condomínio vem da linha (como em Encomendas), não de <see cref="AppDbContext.CurrentTenantId"/> —
    /// necessário para worker/background sem tenant HTTP e para evitar falha silenciosa com filtros globais.
    /// </summary>
    private async Task<ChamadoNotificacaoEntrega?> BloquearEntregaAsync(ulong id, uint idCondominio, CancellationToken ct)
    {
        if (!db.Database.IsMySql())
        {
            return await db.ChamadoNotificacaoEntrega.IgnoreQueryFilters()
                .SingleOrDefaultAsync(e => e.IdChamadoNotificacaoEntrega == id && e.IdCondominio == idCondominio, ct);
        }

        var e = (await db.ChamadoNotificacaoEntrega.FromSqlInterpolated(
                $"SELECT * FROM `ChamadoNotificacaoEntrega` WHERE `IdChamadoNotificacaoEntrega` = {id} FOR UPDATE")
            .IgnoreQueryFilters().AsTracking().ToListAsync(ct)).SingleOrDefault();
        return e?.IdCondominio == idCondominio ? e : null;
    }

    private async Task SincronizarFilaAsync(int limite, CancellationToken ct)
    {
        var entregas = await ChamadoNotificacaoFilaSync.ConsultarEntregasEnfileiradas(db, limite).ToListAsync(ct);
        if (entregas.Count == 0) return;

        var idsFila = entregas.Select(e => e.IdEmailQueue!.Value).Distinct().ToList();
        var filas = await ChamadoNotificacaoFilaSync.ConsultarFilasPorIds(db, idsFila).ToDictionaryAsync(q => q.Id, ct);

        var alterou = false;
        foreach (var entrega in entregas)
        {
            ct.ThrowIfCancellationRequested();
            if (entrega.IdEmailQueue is not long idFila || !filas.TryGetValue(idFila, out var fila))
                continue;

            if (!ChamadoNotificacaoFilaSync.ChavesIdempotenciaCompativeis(entrega.ChaveIdempotencia, fila.ChaveIdempotencia))
            {
                logger.LogError(
                    "Entrega de chamado {IdEntrega} (IdEmailQueue {IdEmailQueue}) com ChaveIdempotencia divergente da fila; sincronização ignorada.",
                    entrega.IdChamadoNotificacaoEntrega, idFila);
                continue;
            }

            if (!ChamadoNotificacaoFilaSync.FilaEmEstadoTerminalParaSincronizar(fila))
                continue;

            entrega.Situacao = fila.Status switch
            {
                EmailQueueStatus.Enviado => E.Concluido,
                EmailQueueStatus.Cancelado => E.Ignorado,
                _ => E.Falha
            };
            entrega.ProximaTentativaEm = null;
            entrega.DataUltimaTentativa = fila.UltimaTentativa;
            entrega.UltimoErro = fila.MensagemErro is { Length: > 500 } ? fila.MensagemErro[..500] : fila.MensagemErro;
            alterou = true;
        }

        if (alterou) await db.SaveChangesAsync(ct);
    }

    internal static async Task<string?> ObterEmailAsync(AppDbContext db, uint pessoa, CancellationToken ct)
    {
        var bruto = await db.Pessoafisica.IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.IdPessoa == pessoa)
            .Select(p => p.Email)
            .FirstOrDefaultAsync(ct);
        return NormalizarEmailDestino(bruto);
    }

    /// <summary>Mesma regra de normalização da notificação de Encomendas (Pessoafisica.email).</summary>
    internal static string? NormalizarEmailDestino(string? bruto)
    {
        if (string.IsNullOrWhiteSpace(bruto)) return null;
        var normalizado = bruto.Trim().ToLowerInvariant();
        return normalizado.Contains('@', StringComparison.Ordinal) ? normalizado : null;
    }

    private static void Ignorar(ChamadoNotificacaoEntrega e)
    {
        e.Situacao = E.Ignorado;
        e.ProximaTentativaEm = null;
        e.UltimoErro = null;
    }

    private static void Falhou(ChamadoNotificacaoEntrega e, string erro)
    {
        e.UltimoErro = erro;
        e.Situacao = e.Tentativas >= MaxTentativas ? E.Falha : E.Pendente;
        e.ProximaTentativaEm = e.Situacao == E.Pendente
            ? DateTime.UtcNow.AddMinutes(RetentativasMinutos[Math.Clamp(e.Tentativas - 1, 0, RetentativasMinutos.Length - 1)])
            : null;
    }

    private sealed record EstadoPush
    {
        public Dictionary<ulong, Dispositivo> Dispositivos { get; init; } = [];
    }

    private sealed record Dispositivo(string Situacao, string? FcmMessageId, string? Codigo, int Tentativas);
}
