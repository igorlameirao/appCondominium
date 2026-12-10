using AppCondominium.Application.Banners;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Application.Sync;
using AppCondominium.Domain.Banners;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services.Sync;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace AppCondominium.Infrastructure.Services.Banner;

public sealed class AppBannerService(
    AppDbContext db,
    StorageObjectKeyBuilder chaves,
    IArquivoStorage arquivos,
    BannerNotificacaoDispatcher notificacoes,
    BannerAppSyncOrchestrator bannerSync,
    IAppSyncSignalService syncSinal,
    ILogger<AppBannerService> logger) : IAppBannerService
{
    public async Task<AppBannerListarResultado> ListarAsync(uint idCondominio, AppBannerListarFiltro filtro, CancellationToken ct)
    {
        var query = db.AppBanner.AsNoTracking().Where(b => b.IdCondominio == idCondominio);
        if (!filtro.IncluirArquivados)
            query = query.Where(b => b.Situacao != AppBannerSituacao.Arquivado);
        if (filtro.Situacao is byte sit)
            query = query.Where(b => b.Situacao == sit);
        if (!string.IsNullOrWhiteSpace(filtro.Busca))
        {
            var b = $"%{filtro.Busca.Trim()}%";
            query = query.Where(x => EF.Functions.Like(x.Titulo, b) || (x.Subtitulo != null && EF.Functions.Like(x.Subtitulo, b)));
        }

        var total = await query.CountAsync(ct);
        var pagina = Math.Max(1, filtro.Pagina);
        var tamanho = Math.Clamp(filtro.TamanhoPagina, 1, 100);
        var itens = await query
            .OrderBy(b => b.OrdemPrioridade)
            .ThenByDescending(b => b.DataInicio)
            .Skip((pagina - 1) * tamanho)
            .Take(tamanho)
            .Select(b => ParaListItem(b))
            .ToListAsync(ct);

        return new() { Itens = itens, Total = total, Pagina = pagina, TamanhoPagina = tamanho };
    }

    public async Task<AppBannerDetalheDto?> ObterAsync(uint idCondominio, uint idBanner, CancellationToken ct)
    {
        var b = await db.AppBanner.AsNoTracking()
            .FirstOrDefaultAsync(x => x.IdCondominio == idCondominio && x.IdBanner == idBanner, ct);
        return b is null ? null : ParaDetalhe(b);
    }

    public async Task<AppBannerDetalheDto> CriarAsync(
        uint idCondominio, uint idPessoa, AppBannerSalvarRequest request, CancellationToken ct)
    {
        ValidarRequest(request);
        var agora = DateTime.UtcNow;
        var situacao = ResolverSituacao(request.DataInicio, agora);
        var elegiveisAntes = await bannerSync.CapturarElegiveisAsync(idCondominio, ct);

        var entity = await EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            await BloquearCondominioAsync(idCondominio, ct);
            await GarantirLimiteVigenciaAsync(idCondominio, null, request.DataInicio, request.DataFim, situacao, ct);

            var criado = MontarEntidade(request, idCondominio, idPessoa, agora, situacao, 1);
            db.AppBanner.Add(criado);
            await db.SaveChangesAsync(ct);

            if (situacao == AppBannerSituacao.Vigente && EstaVigente(criado, agora))
                await PromoverVigenteAoTopoAsync(idCondominio, criado.IdBanner!.Value, ct);
            else
                criado.OrdemPrioridade = await ProximaOrdemFimAsync(idCondominio, ct);

            await PromoverImagensStagingAsync(criado, request.UploadSessaoGuid, ct);
            if (situacao is AppBannerSituacao.Vigente or AppBannerSituacao.Agendado)
                await bannerSync.IncrementarRevisionNaTransacaoAsync(idCondominio, ct);
            await db.SaveChangesAsync(ct);
            return criado;
        }, ct);

        if (situacao == AppBannerSituacao.Vigente && EstaVigente(entity, agora))
        {
            try { await notificacoes.DispararPrimeiraVigenciaAsync(entity, ct); }
            catch (Exception ex) { logger.LogWarning(ex, "Falha ao notificar banner {Id}", entity.IdBanner); }
        }

        if (situacao is AppBannerSituacao.Vigente or AppBannerSituacao.Agendado)
        {
            try { await bannerSync.NotificarPosCommitAsync(idCondominio, elegiveisAntes, ct); }
            catch (Exception ex) { logger.LogWarning(ex, "Falha sync FCM banners condomínio {Id}", idCondominio); }
        }

        return ParaDetalhe(entity);
    }

    public async Task<AppBannerDetalheDto> AtualizarAsync(
        uint idCondominio, uint idBanner, uint idPessoa, AppBannerSalvarRequest request, CancellationToken ct)
    {
        ValidarRequest(request);
        var agora = DateTime.UtcNow;
        var elegiveisAntes = await bannerSync.CapturarElegiveisAsync(idCondominio, ct);

        var entity = await EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            await BloquearCondominioAsync(idCondominio, ct);
            var banner = await db.AppBanner
                .FirstOrDefaultAsync(b => b.IdCondominio == idCondominio && b.IdBanner == idBanner, ct)
                ?? throw new InvalidOperationException("Banner não encontrado.");
            if (banner.Situacao == AppBannerSituacao.Arquivado)
                throw new InvalidOperationException("Banners arquivados são somente leitura.");

            var novaSituacao = banner.Situacao is AppBannerSituacao.Inativo
                ? AppBannerSituacao.Inativo
                : ResolverSituacao(request.DataInicio, agora);

            await GarantirLimiteVigenciaAsync(idCondominio, idBanner, request.DataInicio, request.DataFim, novaSituacao, ct);

            AplicarCampos(banner, request, idPessoa, agora);
            banner.Situacao = novaSituacao;
            banner.VersaoConteudo++;
            await PromoverImagensStagingAsync(banner, request.UploadSessaoGuid, ct);
            if (novaSituacao is AppBannerSituacao.Vigente or AppBannerSituacao.Agendado or AppBannerSituacao.Inativo)
                await bannerSync.IncrementarRevisionNaTransacaoAsync(idCondominio, ct);
            await db.SaveChangesAsync(ct);
            return banner;
        }, ct);

        try { await bannerSync.NotificarPosCommitAsync(idCondominio, elegiveisAntes, ct); }
        catch (Exception ex) { logger.LogWarning(ex, "Falha sync FCM banners condomínio {Id}", idCondominio); }

        return ParaDetalhe(entity);
    }

    public async Task<AppBannerDetalheDto> DuplicarParaEdicaoAsync(uint idCondominio, uint idBanner, CancellationToken ct)
    {
        var origem = await db.AppBanner.AsNoTracking()
            .FirstOrDefaultAsync(b => b.IdCondominio == idCondominio && b.IdBanner == idBanner, ct)
            ?? throw new InvalidOperationException("Banner não encontrado.");
        return ParaDetalhe(CloneParaDuplicacao(origem, idBanner));
    }

    public async Task DefinirSituacaoAsync(uint idCondominio, uint idBanner, uint idPessoa, byte situacao, CancellationToken ct)
    {
        if (situacao is not (AppBannerSituacao.Inativo or AppBannerSituacao.Vigente))
            throw new InvalidOperationException("Situação inválida para alteração manual.");

        var elegiveisAntes = await bannerSync.CapturarElegiveisAsync(idCondominio, ct);

        var agora = DateTime.UtcNow;

        await EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            await BloquearCondominioAsync(idCondominio, ct);
            var entity = await db.AppBanner.FirstOrDefaultAsync(b => b.IdCondominio == idCondominio && b.IdBanner == idBanner, ct)
                ?? throw new InvalidOperationException("Banner não encontrado.");
            if (entity.Situacao == AppBannerSituacao.Arquivado)
                throw new InvalidOperationException("Banners arquivados são somente leitura.");

            var situacaoAtual = entity.Situacao;

            if (situacao == AppBannerSituacao.Inativo)
            {
                if (situacaoAtual is not (AppBannerSituacao.Vigente or AppBannerSituacao.Agendado))
                    throw new InvalidOperationException("Somente banners vigentes ou agendados podem ser desativados.");
                entity.Situacao = AppBannerSituacao.Inativo;
                if (situacaoAtual == AppBannerSituacao.Vigente)
                    entity.VersaoConteudo++;
            }
            else if (situacao == AppBannerSituacao.Vigente)
            {
                if (situacaoAtual != AppBannerSituacao.Inativo)
                    throw new InvalidOperationException("Somente banners inativos podem ser reativados.");
                if (entity.DataFim is DateTime fim && fim <= agora)
                    throw new InvalidOperationException(
                        "A vigência deste banner já encerrou. Ajuste as datas no editor ou duplique o banner.");

                var situacaoAlvo = ResolverSituacao(entity.DataInicio, agora);
                await GarantirLimiteVigenciaAsync(idCondominio, idBanner, entity.DataInicio, entity.DataFim,
                    situacaoAlvo, ct);
                entity.Situacao = situacaoAlvo;
                if (situacaoAlvo == AppBannerSituacao.Vigente)
                {
                    entity.DataHoraPrimeiraVigencia ??= agora;
                    await PromoverVigenteAoTopoAsync(idCondominio, idBanner, ct);
                }
            }
            else
            {
                throw new InvalidOperationException("Situação inválida para alteração manual.");
            }

            entity.IdPessoaAtualizador = idPessoa;
            entity.DataHoraAtualizacao = agora;

            await NormalizarOrdemCondominioAsync(idCondominio, ct);
            await bannerSync.IncrementarRevisionNaTransacaoAsync(idCondominio, ct);

            await db.SaveChangesAsync(ct);
        }, ct);

        try { await bannerSync.NotificarPosCommitAsync(idCondominio, elegiveisAntes, ct); }
        catch (Exception ex) { logger.LogWarning(ex, "Falha sync FCM banners condomínio {Id}", idCondominio); }
    }

    public async Task ExcluirDefinitivoAsync(uint idCondominio, uint idBanner, CancellationToken ct)
    {
        await EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            await BloquearCondominioAsync(idCondominio, ct);

            var entity = await db.AppBanner.FirstOrDefaultAsync(b => b.IdCondominio == idCondominio && b.IdBanner == idBanner, ct)
                ?? throw new InvalidOperationException("Banner não encontrado.");
            if (entity.Situacao != AppBannerSituacao.Agendado || entity.DataHoraPrimeiraVigencia is not null)
                throw new InvalidOperationException("Exclusão definitiva permitida apenas para agendados nunca publicados.");

            var dependentes = await db.AppBanner
                .Where(b => b.IdCondominio == idCondominio && b.IdBannerOrigem == idBanner)
                .ToListAsync(ct);
            foreach (var dependente in dependentes)
                dependente.IdBannerOrigem = null;

            db.AppBanner.Remove(entity);
            await NormalizarOrdemCondominioAsync(idCondominio, ct);
            await db.SaveChangesAsync(ct);
        }, ct);
    }

    public async Task ReordenarAsync(
        uint idCondominio, uint idPessoa, IReadOnlyList<AppBannerOrdenacaoItem> itens, CancellationToken ct)
    {
        if (itens.Count == 0) return;

        var elegiveisAntes = await bannerSync.CapturarElegiveisAsync(idCondominio, ct);

        await EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            await BloquearCondominioAsync(idCondominio, ct);
            var ids = itens.Select(i => i.IdBanner).ToHashSet();
            var banners = await db.AppBanner.Where(b => b.IdCondominio == idCondominio && ids.Contains(b.IdBanner!.Value))
                .ToListAsync(ct);
            if (banners.Count != ids.Count)
                throw new InvalidOperationException("Lista de ordenação contém banner inválido.");

            foreach (var item in itens)
            {
                var b = banners.Single(x => x.IdBanner == item.IdBanner);
                b.OrdemPrioridade = item.OrdemPrioridade;
                b.IdPessoaAtualizador = idPessoa;
                b.DataHoraAtualizacao = DateTime.UtcNow;
                b.VersaoConteudo++;
            }

            await NormalizarOrdemCondominioAsync(idCondominio, ct);
            await bannerSync.IncrementarRevisionNaTransacaoAsync(idCondominio, ct);
            await db.SaveChangesAsync(ct);
        }, ct);

        try { await bannerSync.NotificarPosCommitAsync(idCondominio, elegiveisAntes, ct); }
        catch (Exception ex) { logger.LogWarning(ex, "Falha sync FCM banners condomínio {Id}", idCondominio); }
    }

    public async Task MoverOrdemAsync(
        uint idCondominio, uint idBanner, int direcao, uint idPessoa, CancellationToken ct)
    {
        if (direcao is not (-1 or 1))
            throw new InvalidOperationException("Direção de ordenação inválida.");

        var elegiveisAntes = await bannerSync.CapturarElegiveisAsync(idCondominio, ct);

        await EfTransacaoCompativel.ExecutarAsync(db, async () =>
        {
            await BloquearCondominioAsync(idCondominio, ct);
            var lista = await db.AppBanner
                .Where(b => b.IdCondominio == idCondominio && b.Situacao != AppBannerSituacao.Arquivado)
                .OrderBy(b => b.OrdemPrioridade).ThenBy(b => b.IdBanner)
                .ToListAsync(ct);
            var idx = lista.FindIndex(b => b.IdBanner == idBanner);
            if (idx < 0)
                throw new InvalidOperationException("Banner não encontrado.");
            var outro = idx + direcao;
            if (outro < 0 || outro >= lista.Count)
                return;

            (lista[idx].OrdemPrioridade, lista[outro].OrdemPrioridade) =
                (lista[outro].OrdemPrioridade, lista[idx].OrdemPrioridade);
            var agora = DateTime.UtcNow;
            foreach (var b in new[] { lista[idx], lista[outro] })
            {
                b.IdPessoaAtualizador = idPessoa;
                b.DataHoraAtualizacao = agora;
                b.VersaoConteudo++;
            }

            await NormalizarOrdemCondominioAsync(idCondominio, ct);
            await bannerSync.IncrementarRevisionNaTransacaoAsync(idCondominio, ct);
            await db.SaveChangesAsync(ct);
        }, ct);

        try { await bannerSync.NotificarPosCommitAsync(idCondominio, elegiveisAntes, ct); }
        catch (Exception ex) { logger.LogWarning(ex, "Falha sync FCM banners condomínio {Id}", idCondominio); }
    }

    public async Task<AppBannerAtivosMoradorResposta> ListarAtivosMoradorAsync(
        uint idCondominio, uint idPessoa, uint? codigoPapel, uint? idPerfil, CancellationToken ct)
    {
        var agora = DateTime.UtcNow;
        var revision = await syncSinal.ObterRevisionAsync(idCondominio, AppSyncModulos.Banners, ct);

        var lista = await db.AppBanner.AsNoTracking()
            .Where(b => b.IdCondominio == idCondominio && b.Situacao == AppBannerSituacao.Vigente
                && b.DataInicio <= agora && (b.DataFim == null || b.DataFim > agora))
            .OrderBy(b => b.OrdemPrioridade)
            .ToListAsync(ct);

        var resultado = new List<AppBannerAtivoDto>();
        foreach (var b in lista)
        {
            if (!AppBannerSegmentacao.TryParsear(b.SegmentacaoAtiva, b.PublicoAlvoPapeisJson, b.PublicoAlvoPerfisJson,
                    out var seg, out _))
                continue;
            if (!AppBannerSegmentacao.PessoaElegivel(seg!, b.SegmentacaoAtiva, codigoPapel, idPerfil))
                continue;
            resultado.Add(ParaAtivo(b));
        }

        _ = idPessoa;
        return new AppBannerAtivosMoradorResposta { Revision = revision, Itens = resultado };
    }

    public async Task ProcessarManutencaoAsync(CancellationToken ct)
    {
        var agora = DateTime.UtcNow;
        var agendados = await db.AppBanner.IgnoreQueryFilters()
            .Where(b => b.Situacao == AppBannerSituacao.Agendado && b.DataInicio <= agora)
            .ToListAsync(ct);

        var expirados = await db.AppBanner.IgnoreQueryFilters()
            .Where(b => (b.Situacao == AppBannerSituacao.Vigente || b.Situacao == AppBannerSituacao.Agendado)
                && b.DataFim != null && b.DataFim <= agora)
            .ToListAsync(ct);

        var condosAfetados = agendados.Select(b => b.IdCondominio)
            .Concat(expirados.Select(b => b.IdCondominio))
            .Where(id => id is not null)
            .Select(id => id!.Value)
            .Distinct()
            .ToList();

        var elegiveisAntesPorCondo = new Dictionary<uint, HashSet<uint>>();
        foreach (var idCondominio in condosAfetados)
            elegiveisAntesPorCondo[idCondominio] = await bannerSync.CapturarElegiveisAsync(idCondominio, ct);

        foreach (var b in agendados)
        {
            b.Situacao = AppBannerSituacao.Vigente;
            b.DataHoraPrimeiraVigencia ??= agora;
        }

        foreach (var b in expirados)
        {
            b.Situacao = AppBannerSituacao.Arquivado;
            b.DataHoraArquivamento = agora;
        }

        foreach (var idCondominio in condosAfetados)
            await bannerSync.IncrementarRevisionNaTransacaoAsync(idCondominio, ct);

        if (agendados.Count > 0 || expirados.Count > 0)
            await db.SaveChangesAsync(ct);

        foreach (var grupo in agendados.Where(b => b.IdCondominio is not null).GroupBy(b => b.IdCondominio!.Value))
        {
            foreach (var b in grupo.OrderByDescending(x => x.DataInicio).ThenBy(x => x.IdBanner))
                await PromoverVigenteAoTopoAsync(grupo.Key, b.IdBanner!.Value, ct);
        }

        foreach (var idCondominio in condosAfetados)
            await NormalizarOrdemCondominioAsync(idCondominio, ct);

        if (agendados.Count > 0 || expirados.Count > 0)
            await db.SaveChangesAsync(ct);

        foreach (var idCondominio in condosAfetados)
        {
            if (!elegiveisAntesPorCondo.TryGetValue(idCondominio, out var antes))
                antes = [];
            try { await bannerSync.NotificarPosCommitAsync(idCondominio, antes, ct); }
            catch (Exception ex) { logger.LogWarning(ex, "Falha sync FCM manutenção condomínio {Id}", idCondominio); }
        }

        var notificar = agendados.Where(b => b.PrimeiraVigenciaNotificacaoEm is null).ToList();
        foreach (var b in notificar)
        {
            try { await notificacoes.DispararPrimeiraVigenciaAsync(b, ct); }
            catch (Exception ex) { logger.LogWarning(ex, "Falha notificação banner {Id}", b.IdBanner); }
        }
    }

    public Task DispararNotificacoesPendentesAsync(CancellationToken ct) => ProcessarManutencaoAsync(ct);

    private async Task GarantirLimiteVigenciaAsync(
        uint idCondominio, uint? idBannerIgnorar, DateTime inicio, DateTime? fim, byte situacao, CancellationToken ct)
    {
        if (!AppBannerLimiteVigencia.ContaParaLimite(situacao))
            return;

        var existentes = await db.AppBanner.AsNoTracking()
            .Where(b => b.IdCondominio == idCondominio
                && (b.Situacao == AppBannerSituacao.Agendado || b.Situacao == AppBannerSituacao.Vigente)
                && (idBannerIgnorar == null || b.IdBanner != idBannerIgnorar))
            .Select(b => new IntervaloVigencia(b.DataInicio, b.DataFim))
            .ToListAsync(ct);

        var pico = AppBannerLimiteVigencia.PicoSimultaneidade(
            existentes, new IntervaloVigencia(inicio, fim), idBannerIgnorar);
        if (pico > AppBannerLimites.MaxVigentesSimultaneos)
            throw new InvalidOperationException(
                $"Limite de {AppBannerLimites.MaxVigentesSimultaneos} banners vigentes simultâneos seria excedido.");
    }

    private async Task BloquearCondominioAsync(uint idCondominio, CancellationToken ct)
    {
        if (!db.Database.IsMySql())
        {
            _ = await db.Condominio.AsNoTracking().AnyAsync(c => c.IdCondominio == idCondominio, ct);
            return;
        }

        await db.Condominio.FromSqlInterpolated(
                $"SELECT * FROM `Condominio` WHERE `IdCondominio` = {idCondominio} FOR UPDATE")
            .AsNoTracking()
            .AnyAsync(ct);
    }

    private async Task PromoverImagensStagingAsync(AppBanner entity, Guid? sessao, CancellationToken ct)
    {
        if (sessao is null || entity.IdBanner is not uint id || entity.IdCondominio is not uint condo)
            return;

        foreach (var tipo in new[] { "lateral", "arte-completa" })
        {
            var staging = chaves.BannerUploadStaging(condo, sessao.Value, tipo);
            if (!await arquivos.ExisteAsync(staging, ct))
                continue;

            var alvoGuid = Guid.NewGuid();
            var destino = tipo == "lateral"
                ? chaves.BannerLateral(condo, id, alvoGuid)
                : chaves.BannerArteCompleta(condo, id, alvoGuid);
            var obj = await arquivos.AbrirAsync(staging, ct);
            if (obj is null) continue;
            await using (obj.Conteudo)
                await arquivos.SalvarSubstituindoAsync(destino, obj.Conteudo, obj.ContentType, ct);
            await arquivos.ExcluirAsync(staging, ct);
            if (tipo == "lateral") entity.ChaveImagemLateral = destino;
            else entity.ChaveArteCompleta = destino;
        }
    }

    private static byte ResolverSituacao(DateTime dataInicio, DateTime agora) =>
        dataInicio <= agora ? AppBannerSituacao.Vigente : AppBannerSituacao.Agendado;

    private static bool EstaVigente(AppBanner b, DateTime agora) =>
        b.Situacao == AppBannerSituacao.Vigente && b.DataInicio <= agora && (b.DataFim is null || b.DataFim > agora);

    private static void ValidarRequest(AppBannerSalvarRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Titulo) || request.Titulo.Length > AppBannerLimites.TituloMax)
            throw new InvalidOperationException("Título obrigatório e dentro do limite.");
        if (request.DataFim is DateTime fim && fim <= request.DataInicio)
            throw new InvalidOperationException("Data de término deve ser posterior ao início.");
        if (!AppBannerSegmentacao.TryParsear(request.SegmentacaoAtiva, request.PublicoAlvoPapeisJson,
                request.PublicoAlvoPerfisJson, out _, out var errSeg))
            throw new InvalidOperationException(errSeg ?? "Segmentação inválida.");

        request.DescricaoCompleta = AppBannerHtmlSanitizer.Sanitizar(request.DescricaoCompleta);
        if (request.TipoDestino == AppBannerTipoDestino.LinkExterno && string.IsNullOrWhiteSpace(request.DestinoPayload))
            throw new InvalidOperationException("Link externo exige URL HTTPS no destino.");

        switch (request.Formato)
        {
            case AppBannerFormato.FotoPersonalizada when string.IsNullOrWhiteSpace(request.UploadSessaoGuid?.ToString())
                && request.ConfirmarChavesStaging:
                break;
            case AppBannerFormato.ArteCompleta:
                break;
        }
    }

    private static AppBanner MontarEntidade(
        AppBannerSalvarRequest r, uint condo, uint pessoa, DateTime agora, byte situacao, int ordem)
    {
        var e = new AppBanner();
        AplicarCampos(e, r, pessoa, agora);
        e.IdCondominio = condo;
        e.IdPessoaCriador = pessoa;
        e.DataHoraCriacao = agora;
        e.Situacao = situacao;
        e.OrdemPrioridade = ordem;
        if (situacao == AppBannerSituacao.Vigente)
            e.DataHoraPrimeiraVigencia = agora;
        if (e.NotificacaoTitulo is null) e.NotificacaoTitulo = e.Titulo;
        if (e.NotificacaoMensagem is null) e.NotificacaoMensagem = e.Subtitulo ?? e.Titulo;
        if (r.DataFim is null && r.DataInicio != default)
            e.DataFim = r.DataInicio.Add(AppBannerLimites.VigenciaPadrao);
        return e;
    }

    private static void AplicarCampos(AppBanner e, AppBannerSalvarRequest r, uint pessoa, DateTime agora)
    {
        e.Formato = r.Formato;
        e.Titulo = r.Titulo.Trim();
        e.Subtitulo = r.Subtitulo?.Trim();
        e.RotuloAcao = r.RotuloAcao?.Trim();
        e.DescricaoCompleta = r.DescricaoCompleta;
        e.CodigoCategoria = r.CodigoCategoria;
        e.EstiloVisual = r.EstiloVisual;
        e.CodigoIcone = r.CodigoIcone?.Trim();
        e.CorDestaque = r.CorDestaque?.Trim();
        e.ModeloTemplateId = r.ModeloTemplateId?.Trim();
        e.EnquadramentoImagemJson = AppBannerCampoJson.ParaColunaJson(r.EnquadramentoImagemJson);
        e.DataInicio = r.DataInicio;
        e.DataFim = r.DataFim;
        e.TipoDestino = r.TipoDestino;
        e.DestinoPayload = AppBannerCampoJson.ParaColunaJson(r.DestinoPayload);
        e.SegmentacaoAtiva = r.SegmentacaoAtiva;
        e.PublicoAlvoPapeisJson = AppBannerCampoJson.ParaColunaJson(r.PublicoAlvoPapeisJson) ?? "[]";
        e.PublicoAlvoPerfisJson = AppBannerCampoJson.ParaColunaJson(r.PublicoAlvoPerfisJson) ?? "[]";
        e.NotificarPush = r.NotificarPush;
        e.NotificarEmail = r.NotificarEmail;
        e.NotificacaoTitulo = string.IsNullOrWhiteSpace(r.NotificacaoTitulo) ? e.Titulo : r.NotificacaoTitulo.Trim();
        e.NotificacaoMensagem = string.IsNullOrWhiteSpace(r.NotificacaoMensagem)
            ? (e.Subtitulo ?? e.Titulo)
            : r.NotificacaoMensagem.Trim();
        e.IdPessoaAtualizador = pessoa;
        e.DataHoraAtualizacao = agora;
    }

    private static AppBanner CloneParaDuplicacao(AppBanner origem, uint idOrigem)
    {
        var copia = new AppBanner
        {
            IdBannerOrigem = idOrigem,
            Formato = origem.Formato,
            Titulo = origem.Titulo,
            Subtitulo = origem.Subtitulo,
            RotuloAcao = origem.RotuloAcao,
            DescricaoCompleta = origem.DescricaoCompleta,
            CodigoCategoria = origem.CodigoCategoria,
            EstiloVisual = origem.EstiloVisual,
            CodigoIcone = origem.CodigoIcone,
            CorDestaque = origem.CorDestaque,
            ModeloTemplateId = origem.ModeloTemplateId,
            EnquadramentoImagemJson = origem.EnquadramentoImagemJson,
            TipoDestino = origem.TipoDestino,
            DestinoPayload = origem.DestinoPayload,
            SegmentacaoAtiva = origem.SegmentacaoAtiva,
            PublicoAlvoPapeisJson = origem.PublicoAlvoPapeisJson,
            PublicoAlvoPerfisJson = origem.PublicoAlvoPerfisJson,
            NotificarPush = false,
            NotificarEmail = false,
            NotificacaoTitulo = origem.Titulo,
            NotificacaoMensagem = origem.Subtitulo ?? origem.Titulo,
            ChaveImagemLateral = origem.ChaveImagemLateral,
            ChaveArteCompleta = origem.ChaveArteCompleta,
            DataInicio = DateTime.UtcNow,
            DataFim = DateTime.UtcNow.Add(AppBannerLimites.VigenciaPadrao),
        };
        return copia;
    }

    private static AppBannerListItemDto ParaListItem(AppBanner b) => new()
    {
        IdBanner = b.IdBanner!.Value,
        Situacao = b.Situacao,
        Formato = b.Formato,
        Titulo = b.Titulo,
        CodigoCategoria = b.CodigoCategoria,
        DataInicio = b.DataInicio,
        DataFim = b.DataFim,
        OrdemPrioridade = b.OrdemPrioridade,
        TemImagemLateral = !string.IsNullOrEmpty(b.ChaveImagemLateral),
        TemArteCompleta = !string.IsNullOrEmpty(b.ChaveArteCompleta),
        VersaoConteudo = b.VersaoConteudo,
        EstiloVisual = b.EstiloVisual,
        CodigoIcone = b.CodigoIcone,
        CorDestaque = b.CorDestaque
    };

    private static AppBannerDetalheDto ParaDetalhe(AppBanner b) => new()
    {
        IdBanner = b.IdBanner ?? 0,
        Situacao = b.Situacao,
        Formato = b.Formato,
        Titulo = b.Titulo,
        Subtitulo = b.Subtitulo,
        RotuloAcao = b.RotuloAcao,
        DescricaoCompleta = b.DescricaoCompleta,
        CodigoCategoria = b.CodigoCategoria,
        EstiloVisual = b.EstiloVisual,
        CodigoIcone = b.CodigoIcone,
        CorDestaque = b.CorDestaque,
        ModeloTemplateId = b.ModeloTemplateId,
        EnquadramentoImagemJson = AppBannerCampoJson.ParaLeituraApi(b.EnquadramentoImagemJson),
        DataInicio = b.DataInicio,
        DataFim = b.DataFim,
        OrdemPrioridade = b.OrdemPrioridade,
        TipoDestino = b.TipoDestino,
        DestinoPayload = AppBannerCampoJson.ParaLeituraApi(b.DestinoPayload),
        SegmentacaoAtiva = b.SegmentacaoAtiva,
        PublicoAlvoPapeisJson = AppBannerCampoJson.ParaLeituraApi(b.PublicoAlvoPapeisJson),
        PublicoAlvoPerfisJson = AppBannerCampoJson.ParaLeituraApi(b.PublicoAlvoPerfisJson),
        NotificarPush = b.NotificarPush,
        NotificarEmail = b.NotificarEmail,
        NotificacaoTitulo = b.NotificacaoTitulo,
        NotificacaoMensagem = b.NotificacaoMensagem,
        IdBannerOrigem = b.IdBannerOrigem,
        TemImagemLateral = !string.IsNullOrEmpty(b.ChaveImagemLateral),
        TemArteCompleta = !string.IsNullOrEmpty(b.ChaveArteCompleta),
        VersaoConteudo = b.VersaoConteudo
    };

    private async Task<int> ProximaOrdemFimAsync(uint idCondominio, CancellationToken ct)
    {
        var max = await db.AppBanner
            .Where(b => b.IdCondominio == idCondominio && b.Situacao != AppBannerSituacao.Arquivado)
            .Select(b => (int?)b.OrdemPrioridade).MaxAsync(ct);
        return (max ?? 0) + 1;
    }

    private async Task PromoverVigenteAoTopoAsync(uint idCondominio, uint idBanner, CancellationToken ct)
    {
        var banner = await db.AppBanner.FirstOrDefaultAsync(
            b => b.IdCondominio == idCondominio && b.IdBanner == idBanner, ct);
        if (banner is null)
            return;

        var demais = await db.AppBanner
            .Where(b => b.IdCondominio == idCondominio && b.IdBanner != idBanner
                && b.Situacao != AppBannerSituacao.Arquivado)
            .OrderBy(b => b.OrdemPrioridade).ThenBy(b => b.IdBanner)
            .ToListAsync(ct);

        banner.OrdemPrioridade = 1;
        var ordem = 2;
        foreach (var b in demais)
            b.OrdemPrioridade = ordem++;
    }

    private async Task NormalizarOrdemCondominioAsync(uint idCondominio, CancellationToken ct)
    {
        var lista = await db.AppBanner
            .Where(b => b.IdCondominio == idCondominio && b.Situacao != AppBannerSituacao.Arquivado)
            .OrderBy(b => b.OrdemPrioridade).ThenBy(b => b.IdBanner)
            .ToListAsync(ct);

        for (var i = 0; i < lista.Count; i++)
            lista[i].OrdemPrioridade = i + 1;
    }

    private static AppBannerAtivoDto ParaAtivo(AppBanner b) => new()
    {
        IdBanner = b.IdBanner!.Value,
        Formato = b.Formato,
        Titulo = b.Titulo,
        Subtitulo = b.Subtitulo,
        RotuloAcao = b.RotuloAcao,
        DescricaoCompleta = b.DescricaoCompleta,
        CodigoCategoria = b.CodigoCategoria,
        EstiloVisual = b.EstiloVisual,
        CodigoIcone = b.CodigoIcone,
        CorDestaque = b.CorDestaque,
        ModeloTemplateId = b.ModeloTemplateId,
        EnquadramentoImagemJson = AppBannerCampoJson.ParaLeituraApi(b.EnquadramentoImagemJson),
        DataInicio = b.DataInicio,
        DataFim = b.DataFim,
        OrdemPrioridade = b.OrdemPrioridade,
        VersaoConteudo = b.VersaoConteudo,
        TipoDestino = b.TipoDestino,
        DestinoPayload = AppBannerCampoJson.ParaLeituraApi(b.DestinoPayload),
        TemImagemLateral = !string.IsNullOrEmpty(b.ChaveImagemLateral),
        TemArteCompleta = !string.IsNullOrEmpty(b.ChaveArteCompleta),
        MidiaLateralObjectId = AppBannerMidiaObjectId.FromChaveArmazenamento(b.ChaveImagemLateral),
        MidiaArteObjectId = AppBannerMidiaObjectId.FromChaveArmazenamento(b.ChaveArteCompleta),
    };
}