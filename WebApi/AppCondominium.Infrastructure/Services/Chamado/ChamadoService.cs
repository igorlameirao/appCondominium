using System.Globalization;
using System.Text;
using AppCondominium.Application.Chamados;
using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using ChamadoEntity = AppCondominium.Domain.Entities.Chamado;
using S = AppCondominium.Domain.Chamados.ChamadoSituacaoCodigos;
using H = AppCondominium.Domain.Chamados.ChamadoHistoricoTipos;
using V = AppCondominium.Domain.Chamados.ChamadoVisibilidadeCodigos;
using AppCondominium.Domain.Chamados;

namespace AppCondominium.Infrastructure.Services.Chamado;

public sealed class ChamadoService(
    AppDbContext db, ChamadoAcessoService acesso, IPermissionResolver permissoes,
    ChamadoPublicacaoService publicacao, IArquivoStorage storage) : IChamadoService
{
    public Task<PagedResult<ChamadoResumoDto>> ListarAdminAsync(ChamadoFiltroAdminDto f, CancellationToken ct = default)
    {
        var q = acesso.Publicados();
        if (!string.IsNullOrWhiteSpace(f.Protocolo))
        {
            var protocolo = f.Protocolo.Trim();
            if (protocolo.StartsWith("CHAM-", StringComparison.OrdinalIgnoreCase)) protocolo = protocolo[5..];
            q = ulong.TryParse(protocolo, NumberStyles.None, CultureInfo.InvariantCulture, out var id)
                ? q.Where(c => c.IdChamado == id) : q.Where(c => false);
        }
        if (f.IdPessoaAutor is uint idAutor) q = q.Where(c => c.IdPessoaAutor == idAutor);
        if (f.IdCategoriaChamado is uint categoria) q = q.Where(c => c.IdCategoriaChamado == categoria);
        if (f.Situacao is byte situacao) q = q.Where(c => c.Situacao == situacao);
        if (f.PeriodoDe is DateTime de) q = q.Where(c => c.DataHoraAbertura >= de);
        if (f.PeriodoAte is DateTime ate)
        {
            if (ate.TimeOfDay == TimeSpan.Zero && ate.Date < DateTime.MaxValue.Date)
            {
                var limite = ate.AddDays(1);
                q = q.Where(c => c.DataHoraAbertura < limite);
            }
            else q = q.Where(c => c.DataHoraAbertura <= ate);
        }
        if (f.IdBloco is uint bloco) q = q.Where(c => c.IdBloco == bloco);
        if (f.IdUnidade is uint unidade) q = q.Where(c => c.IdUnidade == unidade);
        if (f.ReaberturaPendente is bool pendente) q = q.Where(c => (c.IdChamadoHistoricoReaberturaPendente != null) == pendente);
        return PaginarAsync(q, null, f.Page, f.PageSize, ct, incluirSolicitante: true);
    }

    public Task<PagedResult<ChamadoResumoDto>> ListarMeusMoradorAsync(uint idPessoa, int page, int pageSize, CancellationToken ct = default) =>
        PaginarAsync(acesso.Publicados().Where(c => c.IdPessoaAutor == idPessoa), idPessoa, page, pageSize, ct);

    public async Task<PagedResult<ChamadoResumoDto>> ListarPublicosMoradorAsync(uint idPessoa, uint idVinculo, int page, int pageSize, CancellationToken ct = default)
    {
        await ExigirVinculoAsync(idPessoa, idVinculo, morador: true, ct);
        return await PaginarAsync(acesso.VisiveisAoMorador(acesso.Publicados().Where(c => c.Visibilidade != V.Privado),
            idPessoa, idVinculo), idPessoa, page, pageSize, ct);
    }

    public Task<PagedResult<ChamadoResumoDto>> ListarAcompanhandoMoradorAsync(uint idPessoa, int page, int pageSize, CancellationToken ct = default)
    {
        var vinculos = acesso.VinculosMorador().Where(v => v.IdPessoa == idPessoa);
        var q = acesso.Publicados().Where(c => db.ChamadoSeguidor.Any(s => s.IdChamado == c.IdChamado
            && s.IdPessoa == idPessoa && (c.IdPessoaAutor == idPessoa
                || (from v in vinculos join u in db.Unidade on v.IdUnidade equals u.IdUnidade
                    where v.IdVinculo == s.IdVinculo && (c.Visibilidade == V.PublicoCondominio
                        || (c.Visibilidade == V.PublicoBloco && c.IdBloco != null && u.IdBloco == c.IdBloco))
                    select v.IdVinculo).Any())));
        return PaginarAsync(q, idPessoa, page, pageSize, ct);
    }

    private async Task<PagedResult<ChamadoResumoDto>> PaginarAsync(
        IQueryable<ChamadoEntity> q, uint? pessoa, int page, int pageSize, CancellationToken ct,
        bool incluirSolicitante = false)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var total = await q.CountAsync(ct);
        var skip = (long)(page - 1) * pageSize;
        if (skip >= total) return new() { TotalCount = total, Page = page, PageSize = pageSize };
        var rows = await q.AsNoTracking().OrderByDescending(c => c.DataHoraUltimaMovimentacao)
            .ThenByDescending(c => c.IdChamado).Skip((int)skip).Take(pageSize)
            .Select(c => new
            {
                Chamado = c,
                Categoria = db.CategoriaChamado.Where(cat => cat.IdCategoriaChamado == c.IdCategoriaChamado).Select(cat => cat.Nome).FirstOrDefault(),
                Seguindo = pessoa != null && db.ChamadoSeguidor.Any(s => s.IdChamado == c.IdChamado && s.IdPessoa == pessoa)
            }).ToListAsync(ct);

        Dictionary<uint, string?> nomesSolicitante = [];
        if (incluirSolicitante)
        {
            var ids = rows.Where(r => r.Chamado.IdPessoaAutor != null)
                .Select(r => r.Chamado.IdPessoaAutor!.Value).Distinct().ToArray();
            if (ids.Length > 0)
            {
                // Nome do autor permanece mesmo após o fim do vínculo no condomínio.
                nomesSolicitante = await db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                    .Where(p => p.IdPessoa != null && ids.Contains(p.IdPessoa.Value))
                    .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome, ct);
            }
        }

        return new()
        {
            TotalCount = total, Page = page, PageSize = pageSize,
            Items = rows.Select(r =>
            {
                var dto = PreencherResumo(new ChamadoResumoDto(), r.Chamado, r.Categoria, pessoa, r.Seguindo);
                if (incluirSolicitante && r.Chamado.IdPessoaAutor is uint idAutor)
                    dto.SolicitanteNome = nomesSolicitante.GetValueOrDefault(idAutor) ?? "";
                return dto;
            }).ToArray()
        };
    }

    private static T PreencherResumo<T>(T dto, ChamadoEntity c, string? categoria, uint? pessoa, bool seguindo) where T : ChamadoResumoDto
    {
        dto.IdChamado = c.IdChamado!.Value;
        dto.Protocolo = ChamadoProtocolo.Formatar(dto.IdChamado);
        dto.Assunto = c.Assunto ?? "";
        dto.SolicitanteNome = null;
        dto.CategoriaNome = categoria ?? "";
        dto.Situacao = c.Situacao;
        dto.Visibilidade = c.Visibilidade;
        dto.DataHoraAbertura = c.DataHoraAbertura;
        dto.DataHoraUltimaMovimentacao = c.DataHoraUltimaMovimentacao;
        dto.ReaberturaPendente = c.IdChamadoHistoricoReaberturaPendente != null;
        dto.EhAutor = pessoa == c.IdPessoaAutor;
        dto.Seguindo = seguindo;
        dto.LocalProblema = c.LocalProblema;
        return dto;
    }

    public async Task<ChamadoDetalheDto?> ObterAsync(ulong idChamado, uint idPessoa, bool adminVisualizar, CancellationToken ct = default)
    {
        var q = acesso.Publicados().AsNoTracking();
        if (!adminVisualizar) q = acesso.VisiveisAoMorador(q, idPessoa, null);
        var c = await q.SingleOrDefaultAsync(c => c.IdChamado == idChamado, ct);
        if (c is null) return null;
        var autor = c.IdPessoaAutor == idPessoa;
        var completo = autor || adminVisualizar;
        var seguindo = await acesso.SeguidoresComAcesso(c).AnyAsync(s => s.IdPessoa == idPessoa, ct);
        var morador = await acesso.VinculosMorador().AnyAsync(v => v.IdPessoa == idPessoa, ct);
        var podeAlterar = adminVisualizar && await permissoes.HasAsync(idPessoa, c.IdCondominio!.Value, "CHAMADO", "Alterar", ct);
        var categoria = await db.CategoriaChamado.Where(cat => cat.IdCategoriaChamado == c.IdCategoriaChamado)
            .Select(cat => cat.Nome).SingleOrDefaultAsync(ct);
        var historico = await db.ChamadoHistorico.AsNoTracking().Where(h => h.IdChamado == idChamado && h.Publicado)
            .OrderBy(h => h.DataHora).ThenBy(h => h.IdChamadoHistorico).ToListAsync(ct);
        var anexos = await (from a in db.ChamadoHistoricoArquivo.AsNoTracking()
                           join h in db.ChamadoHistorico.AsNoTracking() on a.IdChamadoHistorico equals h.IdChamadoHistorico
                           where h.IdChamado == idChamado && h.Publicado
                           orderby a.Ordem
                           select a).ToListAsync(ct);
        var anexosPorHistorico = anexos.ToLookup(a => a.IdChamadoHistorico);
        Dictionary<uint, string?> nomes = [];
        if (completo)
        {
            var pessoas = historico.Where(h => h.IdPessoaAtor.HasValue).Select(h => h.IdPessoaAtor!.Value)
                .Append(c.IdPessoaAutor!.Value).Distinct().ToArray();
            // IDs provêm somente deste chamado; nomes históricos permanecem mesmo após o fim do vínculo.
            nomes = await db.Pessoa.IgnoreQueryFilters().AsNoTracking()
                .Where(p => p.IdPessoa != null && pessoas.Contains(p.IdPessoa.Value))
                .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome, ct);
        }
        var bloco = completo && c.IdBloco is uint b
            ? await db.Bloco.Where(x => x.IdBloco == b).Select(x => x.Descricao).SingleOrDefaultAsync(ct) : null;
        var unidade = completo && c.IdUnidade is uint u
            ? UnidadeExibicao.FormatarDescricaoExibicao(bloco,
                await db.Unidade.Where(x => x.IdUnidade == u).Select(x => x.Numero).SingleOrDefaultAsync(ct), u) : null;

        return PreencherResumo(new ChamadoDetalheDto
        {
            Descricao = c.Descricao ?? "", IdCategoriaChamado = c.IdCategoriaChamado!.Value,
            IdUnidade = completo ? c.IdUnidade : null, IdBloco = completo ? c.IdBloco : null,
            UnidadeExibicao = unidade, BlocoNome = bloco, AbertoPelaAdministracao = c.AbertoPelaAdministracao,
            IdChamadoHistoricoReaberturaPendente = completo ? c.IdChamadoHistoricoReaberturaPendente : null,
            Autor = completo ? new ChamadoAutorDto
            {
                IdPessoa = c.IdPessoaAutor!.Value, IdVinculo = c.IdVinculoAutor!.Value,
                Nome = nomes.GetValueOrDefault(c.IdPessoaAutor.Value) ?? "", UnidadeExibicao = unidade
            } : null,
            Historico = historico.Select(h =>
            {
                var admin = AtorAdmin(c, h);
                // Justificativas de cancelamento/reabertura são da tratativa entre autor e administração.
                var conteudo = completo || h.TipoHistorico is not (H.Cancelamento or H.ReaberturaSolicitada or H.ReaberturaRejeitada)
                    ? h.Conteudo : null;
                return new ChamadoHistoricoItemDto
                {
                    IdChamadoHistorico = h.IdChamadoHistorico!.Value, TipoHistorico = h.TipoHistorico!, DataHora = h.DataHora,
                    Conteudo = conteudo, SituacaoAnterior = h.SituacaoAnterior, SituacaoNova = h.SituacaoNova,
                    VisibilidadeAnterior = h.VisibilidadeAnterior, VisibilidadeNova = h.VisibilidadeNova,
                    AtorEhAdministracao = admin,
                    AtorExibicao = completo && h.IdPessoaAtor is uint ator && nomes.TryGetValue(ator, out var nome)
                        ? nome : admin ? "Administração" : "Morador do condomínio",
                    Anexos = anexosPorHistorico[h.IdChamadoHistorico].Select(a => new ChamadoAnexoDto
                    {
                        IdChamadoAnexo = a.IdChamadoHistoricoArquivo!.Value, Ordem = a.Ordem
                    }).ToArray()
                };
            }).ToArray(),
            Acoes = new()
            {
                PodeCancelar = autor && morador && c.Situacao == S.Aberto,
                PodeComplementar = autor && morador && c.Situacao == S.EmAtendimento,
                PodeConfirmarRecebimento = podeAlterar && c.Situacao == S.Aberto,
                PodeAtualizarAdmin = podeAlterar && c.Situacao is S.Recebido or S.EmAtendimento,
                PodeAlterarVisibilidade = podeAlterar,
                PodeFinalizar = podeAlterar && c.Situacao == S.EmAtendimento,
                PodeCancelarAdmin = podeAlterar && Ativo(c.Situacao),
                PodeSeguir = morador && !seguindo && (autor || c.Visibilidade != V.Privado),
                PodeDeixarDeSeguir = morador && seguindo,
                PodeSolicitarReabertura = autor && morador && c.Situacao == S.Finalizado && c.IdChamadoHistoricoReaberturaPendente == null,
                PodeDecidirReabertura = podeAlterar && c.IdChamadoHistoricoReaberturaPendente != null
            }
        }, c, categoria, idPessoa, seguindo);
    }

    private static bool AtorAdmin(ChamadoEntity c, ChamadoHistorico h) => h.TipoHistorico switch
    {
        H.Abertura => c.AbertoPelaAdministracao,
        H.ComplementoAutor or H.ReaberturaSolicitada => false,
        H.Cancelamento => h.Conteudo is not null,
        _ => true
    };

    public async Task<ChamadoOpcoesVisibilidadeDto> ObterOpcoesVisibilidadeAsync(uint idPessoa, uint idVinculo, bool admin, CancellationToken ct = default)
    {
        PessoaVinculo vinculo;
        if (admin)
        {
            await ExigirPermissaoAsync(idPessoa, "Incluir", ct);
            vinculo = await ExigirSolicitanteElegivelAsync(idVinculo, ct);
        }
        else
        {
            vinculo = await ExigirVinculoAsync(idPessoa, idVinculo, true, ct);
        }

        var idBloco = await ObterBlocoUnidadeAsync(vinculo.IdUnidade, ct);
        return new()
        {
            IdBlocoPadrao = idBloco,
            PodePublicoBloco = idBloco.HasValue || (admin && await db.Bloco.AnyAsync(ct))
        };
    }

    public async Task<PagedResult<ChamadoSolicitanteOpcaoDto>> ListarSolicitantesElegiveisAsync(
        int page, int pageSize, string? filter, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var tenant = Tenant();
        var busca = filter?.Trim();
        if (string.IsNullOrWhiteSpace(busca) || busca.Length < 3)
        {
            return new PagedResult<ChamadoSolicitanteOpcaoDto>
            {
                Items = Array.Empty<ChamadoSolicitanteOpcaoDto>(),
                TotalCount = 0,
                Page = page,
                PageSize = pageSize
            };
        }

        var ativos = acesso.VinculosAtivos();
        var idsPorNome = await db.Pessoa.AsNoTracking()
            .Where(p => p.Nome != null && p.Nome.Contains(busca)
                && ativos.Any(v => v.IdPessoa == p.IdPessoa))
            .Select(p => p.IdPessoa!.Value)
            .Distinct()
            .ToListAsync(ct);
        if (idsPorNome.Count == 0)
        {
            return new PagedResult<ChamadoSolicitanteOpcaoDto>
            {
                Items = Array.Empty<ChamadoSolicitanteOpcaoDto>(),
                TotalCount = 0,
                Page = page,
                PageSize = pageSize
            };
        }

        var papeisMorador = ChamadoSolicitanteElegibilidade.PapeisMorador;
        var papeisAdmin = ChamadoSolicitanteElegibilidade.PapeisAdministracao;

        var morador = await ativos
            .Where(v => v.IdPessoa != null && v.IdVinculo != null
                && idsPorNome.Contains(v.IdPessoa!.Value)
                && v.IdUnidade != null
                && v.CodigoPapelVinculo != null
                && papeisMorador.Contains(v.CodigoPapelVinculo.Value))
            .ToListAsync(ct);

        var adminCandidatos = (await ativos
            .Where(v => v.IdPessoa != null && v.IdVinculo != null
                && idsPorNome.Contains(v.IdPessoa!.Value)
                && v.CodigoPapelVinculo != null
                && papeisAdmin.Contains(v.CodigoPapelVinculo.Value))
            .ToListAsync(ct))
            .Where(v => !ChamadoSolicitanteElegibilidade.PapelExplicitamenteInelegivel(v.CodigoPapelVinculo!.Value))
            .ToList();

        var incluirCache = new Dictionary<uint, bool>();
        foreach (var idPessoa in adminCandidatos.Select(v => v.IdPessoa!.Value).Distinct())
            incluirCache[idPessoa] = await permissoes.HasAsync(idPessoa, tenant, "CHAMADO", "Incluir", ct);

        var elegiveis = morador
            .Concat(adminCandidatos.Where(v => incluirCache.GetValueOrDefault(v.IdPessoa!.Value)))
            .GroupBy(v => v.IdVinculo!.Value)
            .Select(g => g.First())
            .ToList();

        var idsPessoa = elegiveis.Select(v => v.IdPessoa!.Value).Distinct().ToList();
        var nomes = await db.Pessoa.AsNoTracking()
            .Where(p => idsPessoa.Contains(p.IdPessoa!.Value))
            .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome ?? "", ct);

        var total = elegiveis.Count;
        var sliceVinculos = elegiveis
            .OrderBy(v => nomes.GetValueOrDefault(v.IdPessoa!.Value, ""), StringComparer.OrdinalIgnoreCase)
            .ThenBy(v => v.IdVinculo)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToList();

        var codigosPapel = sliceVinculos
            .Where(v => v.CodigoPapelVinculo != null)
            .Select(v => v.CodigoPapelVinculo!.Value)
            .Distinct()
            .ToList();
        var papeis = codigosPapel.Count == 0
            ? new Dictionary<uint, string>()
            : await db.PapelVinculo.AsNoTracking()
                .Where(p => p.CodigoPapelVinculo != null && codigosPapel.Contains(p.CodigoPapelVinculo.Value))
                .ToDictionaryAsync(p => p.CodigoPapelVinculo!.Value, p => p.Descricao ?? "", ct);

        var unidadeIds = sliceVinculos.Where(v => v.IdUnidade != null).Select(v => v.IdUnidade!.Value).Distinct().ToList();
        var unidades = new Dictionary<uint, string>();
        if (unidadeIds.Count > 0)
        {
            var rows = await (
                from u in db.Unidade.AsNoTracking()
                where u.IdUnidade != null && unidadeIds.Contains(u.IdUnidade.Value)
                join b in db.Bloco.AsNoTracking() on u.IdBloco equals b.IdBloco into bj
                from b in bj.DefaultIfEmpty()
                select new { IdUnidade = u.IdUnidade!.Value, Bloco = b != null ? b.Descricao : null, u.Numero }
            ).ToListAsync(ct);
            foreach (var r in rows)
                unidades[r.IdUnidade] = UnidadeExibicao.FormatarDescricaoExibicao(r.Bloco, r.Numero, r.IdUnidade);
        }

        var slice = sliceVinculos.Select(v =>
        {
            var idPessoa = v.IdPessoa!.Value;
            var papel = v.CodigoPapelVinculo is uint cod ? papeis.GetValueOrDefault(cod, "") : "";
            var unidade = v.IdUnidade is uint uid ? unidades.GetValueOrDefault(uid) : null;
            return new ChamadoSolicitanteOpcaoDto
            {
                IdVinculo = v.IdVinculo!.Value,
                IdPessoa = idPessoa,
                Nome = nomes.GetValueOrDefault(idPessoa, ""),
                LinhaSecundaria = MontarLinhaSecundariaSolicitante(papel, unidade)
            };
        }).ToList();
        return new PagedResult<ChamadoSolicitanteOpcaoDto>
        {
            Items = slice,
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    public Task<ChamadoAberturaResultDto> AbrirMoradorAsync(AbrirChamadoMoradorRequest req, uint idPessoa, CancellationToken ct = default) =>
        AbrirMoradorAsync(req, idPessoa, [], null, ct);

    public Task<ChamadoAberturaResultDto> AbrirAdminAsync(AbrirChamadoAdminRequest req, uint idPessoa, CancellationToken ct = default) =>
        AbrirAdminAsync(req, idPessoa, [], null, ct);

    public Task<ChamadoAberturaResultDto> AbrirMoradorAsync(AbrirChamadoMoradorRequest req, uint idPessoa,
        IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default) =>
        AbrirMoradorInternoAsync(req.IdCategoriaChamado, req.Assunto, req.Descricao, req.LocalProblema, req.Visibilidade,
            idPessoa, req.IdVinculoAutor, arquivos, chave, ct);

    public Task<ChamadoAberturaResultDto> AbrirAdminAsync(AbrirChamadoAdminRequest req, uint idPessoa,
        IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default) =>
        AbrirAdminInternoAsync(req.IdCategoriaChamado, req.Assunto, req.Descricao, req.LocalProblema, req.Visibilidade,
            idPessoa, req.IdVinculoAutor, req.IdUnidade, req.IdBloco, arquivos, chave, ct);

    private async Task<ChamadoAberturaResultDto> AbrirMoradorInternoAsync(uint categoria, string assunto, string descricao, string local,
        byte visibilidade, uint pessoa, uint vinculo,
        IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct)
    {
        assunto = Texto(assunto, "Assunto", 200);
        descricao = Texto(descricao, "Descrição");
        local = TextoOpcional(local, "Local do problema", 300);
        var pedido = new ChamadoPublicacaoService.Pedido(null, pessoa, vinculo, H.Abertura, descricao, "CHAMADO_NOVO", chave,
            VisibilidadeInicial: visibilidade);
        var pub = await publicacao.PublicarAsync(pedido, AplicarAberturaAsync, ct, arquivos, async token =>
        {
            var v = await ExigirVinculoAsync(pessoa, vinculo, true, token);
            var blocoUnidade = await ObterBlocoUnidadeAsync(v.IdUnidade, token);
            return new ChamadoEntity
            {
                IdCondominio = Tenant(), IdCategoriaChamado = categoria, Assunto = assunto, Descricao = descricao,
                LocalProblema = local ?? string.Empty, Visibilidade = visibilidade, Situacao = S.Aberto,
                IdPessoaAutor = pessoa, IdVinculoAutor = vinculo, AbertoPelaAdministracao = false,
                IdUnidade = v.IdUnidade, IdBloco = blocoUnidade,
                DataHoraAbertura = DateTime.UtcNow, DataHoraUltimaMovimentacao = DateTime.UtcNow
            };
        }, c =>
        {
            if (c.IdCategoriaChamado != categoria || c.Assunto != assunto || c.Descricao != descricao
                || c.LocalProblema != local || c.AbertoPelaAdministracao)
                throw new InvalidOperationException("A chave de publicação já foi usada em outra abertura.");
        });
        return new() { IdChamado = pub.IdChamado, Protocolo = ChamadoProtocolo.Formatar(pub.IdChamado), IdChamadoHistorico = pub.IdHistorico };
    }

    private async Task<ChamadoAberturaResultDto> AbrirAdminInternoAsync(uint categoria, string assunto, string descricao, string local,
        byte visibilidade, uint idPessoaRegistrador, uint idVinculoSolicitante, uint? unidade, uint? bloco,
        IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct)
    {
        assunto = Texto(assunto, "Assunto", 200);
        descricao = Texto(descricao, "Descrição");
        local = TextoOpcional(local, "Local do problema", 300);
        var vinculoRegistrador = await ObterVinculoRegistradorAsync(idPessoaRegistrador, ct);
        var pedido = new ChamadoPublicacaoService.Pedido(null, idPessoaRegistrador, vinculoRegistrador, H.Abertura, descricao,
            "CHAMADO_NOVO", chave, VisibilidadeInicial: visibilidade);
        var pub = await publicacao.PublicarAsync(pedido, AplicarAberturaAsync, ct, arquivos, async token =>
        {
            await ExigirPermissaoAsync(idPessoaRegistrador, "Incluir", token);
            var vSol = await ExigirSolicitanteElegivelAsync(idVinculoSolicitante, token);
            var idPessoaSolicitante = vSol.IdPessoa!.Value;
            var idUnidade = unidade ?? vSol.IdUnidade;
            var blocoUnidade = await ObterBlocoUnidadeAsync(idUnidade, token);
            if (unidade != null && bloco != null && blocoUnidade != bloco)
                throw new InvalidOperationException("A unidade não pertence ao bloco informado.");
            return new ChamadoEntity
            {
                IdCondominio = Tenant(), IdCategoriaChamado = categoria, Assunto = assunto, Descricao = descricao,
                LocalProblema = local ?? string.Empty, Visibilidade = visibilidade, Situacao = S.Aberto,
                IdPessoaAutor = idPessoaSolicitante, IdVinculoAutor = idVinculoSolicitante, AbertoPelaAdministracao = true,
                IdUnidade = idUnidade, IdBloco = bloco ?? blocoUnidade,
                DataHoraAbertura = DateTime.UtcNow, DataHoraUltimaMovimentacao = DateTime.UtcNow
            };
        }, c =>
        {
            if (c.IdCategoriaChamado != categoria || c.Assunto != assunto || c.Descricao != descricao
                || c.LocalProblema != local || !c.AbertoPelaAdministracao || c.IdVinculoAutor != idVinculoSolicitante
                || (unidade != null && c.IdUnidade != unidade) || (bloco != null && c.IdBloco != bloco))
                throw new InvalidOperationException("A chave de publicação já foi usada em outra abertura.");
        });
        return new() { IdChamado = pub.IdChamado, Protocolo = ChamadoProtocolo.Formatar(pub.IdChamado), IdChamadoHistorico = pub.IdHistorico };
    }

    private async Task AplicarAberturaAsync(ChamadoEntity c, ChamadoHistorico h, bool finalizar, CancellationToken ct)
    {
        if (c.AbertoPelaAdministracao)
        {
            await ExigirPermissaoAsync(h.IdPessoaAtor!.Value, "Incluir", ct);
            var sol = await ExigirSolicitanteElegivelAsync(c.IdVinculoAutor!.Value, ct);
            if (sol.IdPessoa != c.IdPessoaAutor)
                throw new InvalidOperationException("O solicitante do chamado não corresponde ao vínculo informado.");
        }
        else
        {
            var vinculo = await ExigirVinculoAsync(c.IdPessoaAutor!.Value, c.IdVinculoAutor!.Value, true, ct);
            if (c.IdUnidade != vinculo.IdUnidade)
                throw new InvalidOperationException("A unidade do vínculo mudou durante a publicação.");
        }

        if (!c.AbertoPelaAdministracao && c.IdPessoaAutor != h.IdPessoaAtor)
            throw new InvalidOperationException("Inconsistência entre autor e ator na abertura.");
        if (c.IdUnidade != null && c.IdBloco != await ObterBlocoUnidadeAsync(c.IdUnidade, ct))
            throw new InvalidOperationException("O bloco da unidade mudou durante a publicação.");
        await ValidarVisibilidadeAsync(c.Visibilidade, c.IdBloco, ct);
        if (!await db.CategoriaChamado.AnyAsync(cat => cat.IdCategoriaChamado == c.IdCategoriaChamado && cat.Ativo, ct))
            throw new InvalidOperationException("A categoria não está disponível.");
        h.SituacaoNova = S.Aberto;
        h.VisibilidadeNova = c.Visibilidade;
        if (finalizar) db.ChamadoSeguidor.Add(new()
        {
            IdChamado = c.IdChamado, IdCondominio = c.IdCondominio, IdPessoa = c.IdPessoaAutor,
            IdVinculo = c.IdVinculoAutor, DataHoraInclusao = DateTime.UtcNow
        });
    }

    public Task ConfirmarRecebimentoAsync(ulong idChamado, uint idPessoa, uint? idVinculo, CancellationToken ct = default) =>
        MovimentoAsync(idChamado, idPessoa, idVinculo, H.RecebimentoConfirmado, null, "CHAMADO_RECEBIMENTO_CONFIRMADO", true, ct);

    public Task<ChamadoHistoricoCriadoDto> PublicarAtualizacaoAdminAsync(ulong idChamado, string mensagem,
        uint idPessoa, uint? idVinculo, CancellationToken ct = default) =>
        PublicarAtualizacaoAdminAsync(idChamado, mensagem, idPessoa, idVinculo, [], null, ct);

    public async Task<ChamadoHistoricoCriadoDto> PublicarAtualizacaoAdminAsync(ulong idChamado, string mensagem,
        uint idPessoa, uint? idVinculo, IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default) =>
        new() { IdChamadoHistorico = (await MovimentoAsync(idChamado, idPessoa, idVinculo, H.AtualizacaoAdmin,
            Texto(mensagem, "Mensagem"), "CHAMADO_ATUALIZACAO_ADMIN", true, ct, arquivos, chave)).IdHistorico };

    public Task<ChamadoHistoricoCriadoDto> ComplementoAutorAsync(ulong idChamado, string mensagem, uint idPessoa,
        uint idVinculo, CancellationToken ct = default) => ComplementoAutorAsync(idChamado, mensagem, idPessoa, idVinculo, [], null, ct);

    public async Task<ChamadoHistoricoCriadoDto> ComplementoAutorAsync(ulong idChamado, string mensagem, uint idPessoa,
        uint idVinculo, IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default) =>
        new() { IdChamadoHistorico = (await MovimentoAsync(idChamado, idPessoa, idVinculo, H.ComplementoAutor,
            Texto(mensagem, "Mensagem"), "CHAMADO_COMPLEMENTO_AUTOR", false, ct, arquivos, chave)).IdHistorico };

    public Task AlterarVisibilidadeAsync(ulong idChamado, byte visibilidade, uint idPessoa, uint? idVinculo, CancellationToken ct = default) =>
        MovimentoAsync(idChamado, idPessoa, idVinculo, H.VisibilidadeAlterada, null, null, true, ct, visibilidade: visibilidade);

    public Task FinalizarAsync(ulong idChamado, string mensagem, uint idPessoa, uint? idVinculo, CancellationToken ct = default) =>
        FinalizarAsync(idChamado, mensagem, idPessoa, idVinculo, [], null, ct);

    public Task FinalizarAsync(ulong idChamado, string mensagem, uint idPessoa, uint? idVinculo,
        IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default) =>
        MovimentoAsync(idChamado, idPessoa, idVinculo, H.Finalizacao, Texto(mensagem, "Mensagem de solução"),
            "CHAMADO_FINALIZADO", true, ct, arquivos, chave);

    public Task CancelarMoradorAsync(ulong idChamado, uint idPessoa, uint idVinculo, CancellationToken ct = default) =>
        MovimentoAsync(idChamado, idPessoa, idVinculo, H.Cancelamento, null, "CHAMADO_CANCELADO", false, ct);

    public Task CancelarAdminAsync(ulong idChamado, string justificativa, uint idPessoa, uint? idVinculo, CancellationToken ct = default) =>
        MovimentoAsync(idChamado, idPessoa, idVinculo, H.Cancelamento, Texto(justificativa, "Justificativa"), "CHAMADO_CANCELADO", true, ct);

    public Task<ulong> SolicitarReaberturaAsync(ulong idChamado, string motivo, uint idPessoa, uint idVinculo, CancellationToken ct = default) =>
        SolicitarReaberturaAsync(idChamado, motivo, idPessoa, idVinculo, [], null, ct);

    public async Task<ulong> SolicitarReaberturaAsync(ulong idChamado, string motivo, uint idPessoa, uint idVinculo,
        IReadOnlyList<ArquivoChamadoEntrada> arquivos, string? chave, CancellationToken ct = default) =>
        (await MovimentoAsync(idChamado, idPessoa, idVinculo, H.ReaberturaSolicitada,
            Texto(motivo, "Motivo"), "CHAMADO_REABERTURA_SOLICITADA", false, ct, arquivos, chave)).IdHistorico;

    public Task AprovarReaberturaAsync(ulong idSolicitacao, uint idPessoa, CancellationToken ct = default) =>
        DecidirReaberturaAsync(idSolicitacao, idPessoa, H.ReaberturaAprovada, null, ct);

    public Task RejeitarReaberturaAsync(ulong idSolicitacao, string justificativa, uint idPessoa, CancellationToken ct = default) =>
        DecidirReaberturaAsync(idSolicitacao, idPessoa, H.ReaberturaRejeitada, Texto(justificativa, "Justificativa"), ct);

    private async Task DecidirReaberturaAsync(ulong idSolicitacao, uint idPessoa, string tipo, string? texto, CancellationToken ct)
    {
        await ExigirPermissaoAsync(idPessoa, "Alterar", ct);
        var idChamado = await db.ChamadoHistorico.Where(h => h.IdChamadoHistorico == idSolicitacao && h.Publicado
            && h.TipoHistorico == H.ReaberturaSolicitada).Select(h => h.IdChamado).SingleOrDefaultAsync(ct)
            ?? throw new KeyNotFoundException("Solicitação de reabertura não encontrada.");
        await MovimentoAsync(idChamado, idPessoa, null, tipo, texto, "CHAMADO_REABERTURA_DECISAO", true, ct, referencia: idSolicitacao);
    }

    private Task<ChamadoPublicacaoService.Publicacao> MovimentoAsync(ulong chamado, uint pessoa, uint? vinculo,
        string tipo, string? texto, string? notif, bool admin, CancellationToken ct,
        IReadOnlyList<ArquivoChamadoEntrada>? arquivos = null, string? chave = null, byte? visibilidade = null, ulong? referencia = null)
    {
        var pedido = new ChamadoPublicacaoService.Pedido(chamado, pessoa, vinculo, tipo, texto, notif, chave, referencia);
        return publicacao.PublicarAsync(pedido,
            (c, h, final, token) => AplicarMovimentoAsync(c, h, admin, final, visibilidade, token), ct, arquivos);
    }

    private async Task AplicarMovimentoAsync(ChamadoEntity c, ChamadoHistorico h, bool admin, bool finalizar,
        byte? visibilidade, CancellationToken ct)
    {
        if (!await acesso.Publicados().AnyAsync(q => q.IdChamado == c.IdChamado, ct))
            throw new KeyNotFoundException("Chamado não encontrado.");
        var pessoa = h.IdPessoaAtor!.Value;
        if (admin)
        {
            await ExigirPermissaoAsync(pessoa, "Alterar", ct);
            if (h.IdVinculoAtor is uint v) await ExigirVinculoAsync(pessoa, v, false, ct);
        }
        else
        {
            if (c.IdPessoaAutor != pessoa) throw new KeyNotFoundException("Chamado não encontrado.");
            await ExigirVinculoAsync(pessoa, h.IdVinculoAtor!.Value, true, ct);
        }

        byte? novaSituacao = h.TipoHistorico switch
        {
            H.RecebimentoConfirmado when c.Situacao == S.Aberto => S.Recebido,
            H.AtualizacaoAdmin when c.Situacao == S.Recebido => S.EmAtendimento,
            H.AtualizacaoAdmin or H.ComplementoAutor when c.Situacao == S.EmAtendimento => null,
            H.Finalizacao when c.Situacao == S.EmAtendimento => S.Finalizado,
            H.Cancelamento when (admin ? Ativo(c.Situacao) : c.Situacao == S.Aberto) => S.Cancelado,
            H.ReaberturaSolicitada when c.Situacao == S.Finalizado && c.IdChamadoHistoricoReaberturaPendente == null => null,
            H.ReaberturaAprovada when DecisaoValida(c, h) => S.EmAtendimento,
            H.ReaberturaRejeitada when DecisaoValida(c, h) => null,
            H.VisibilidadeAlterada => null,
            _ => throw new InvalidOperationException("A situação atual do chamado não permite esta ação.")
        };
        if (visibilidade is byte vis)
        {
            await ValidarVisibilidadeAsync(vis, c.IdBloco, ct);
            if (vis == c.Visibilidade) throw new InvalidOperationException("O chamado já tem essa visibilidade.");
            h.VisibilidadeAnterior = c.Visibilidade;
            h.VisibilidadeNova = vis;
            if (finalizar)
            {
                c.Visibilidade = vis;
                var manter = await acesso.SeguidoresComAcesso(c).Select(s => s.IdChamadoSeguidor).ToListAsync(ct);
                db.ChamadoSeguidor.RemoveRange(await db.ChamadoSeguidor
                    .Where(s => s.IdChamado == c.IdChamado && !manter.Contains(s.IdChamadoSeguidor)).ToListAsync(ct));
            }
        }
        if (novaSituacao is byte nova)
        {
            h.SituacaoAnterior = c.Situacao;
            h.SituacaoNova = nova;
            if (finalizar) c.Situacao = nova;
        }
        else
        {
            // A situação pode ter mudado entre as duas transações.
            h.SituacaoAnterior = h.SituacaoNova = null;
        }
        if (finalizar && h.TipoHistorico == H.ReaberturaSolicitada)
            c.IdChamadoHistoricoReaberturaPendente = h.IdChamadoHistorico;
        if (finalizar && h.TipoHistorico is H.ReaberturaAprovada or H.ReaberturaRejeitada)
            c.IdChamadoHistoricoReaberturaPendente = null;
    }

    private static bool DecisaoValida(ChamadoEntity c, ChamadoHistorico h) =>
        c.Situacao == S.Finalizado && h.IdChamadoHistoricoReferencia != null
        && c.IdChamadoHistoricoReaberturaPendente == h.IdChamadoHistoricoReferencia;

    private static bool Ativo(byte situacao) => situacao is S.Aberto or S.Recebido or S.EmAtendimento;

    public Task SeguirAsync(ulong idChamado, uint idPessoa, uint idVinculo, CancellationToken ct = default) =>
        AlterarSeguidorAsync(idChamado, idPessoa, idVinculo, true, ct);

    public Task DeixarDeSeguirAsync(ulong idChamado, uint idPessoa, uint idVinculo, CancellationToken ct = default) =>
        AlterarSeguidorAsync(idChamado, idPessoa, idVinculo, false, ct);

    private Task AlterarSeguidorAsync(ulong idChamado, uint idPessoa, uint idVinculo, bool seguir, CancellationToken ct) =>
        ChamadoPublicacaoService.EmTransacaoAsync(db, async token =>
        {
            var c = await ChamadoPublicacaoService.BloquearChamadoAsync(db, idChamado, token);
            await ExigirVinculoAsync(idPessoa, idVinculo, true, token);
            if (!await acesso.PodeVisualizarAsync(idChamado, idPessoa, false, idVinculo, token))
                throw new KeyNotFoundException("Chamado não encontrado.");
            var row = await db.ChamadoSeguidor.SingleOrDefaultAsync(s => s.IdChamado == idChamado
                && s.IdVinculo == idVinculo && s.IdPessoa == idPessoa, token);
            if (seguir && row == null) db.ChamadoSeguidor.Add(new()
            {
                IdChamado = idChamado, IdCondominio = c.IdCondominio, IdPessoa = idPessoa,
                IdVinculo = idVinculo, DataHoraInclusao = DateTime.UtcNow
            });
            else if (!seguir && row != null) db.ChamadoSeguidor.Remove(row);
            return true;
        }, ct);

    public async Task AnexarImagensAoHistoricoAsync(ulong idChamadoHistorico, uint idPessoa, bool admin,
        IReadOnlyList<ArquivoChamadoEntrada> arquivos, CancellationToken ct = default)
    {
        var h = await db.ChamadoHistorico.AsNoTracking().SingleOrDefaultAsync(h =>
            h.IdChamadoHistorico == idChamadoHistorico && h.IdPessoaAtor == idPessoa, ct)
            ?? throw new KeyNotFoundException("Publicação não encontrada.");
        if (h.Publicado) throw new InvalidOperationException("O histórico publicado não pode receber anexos.");
        if (arquivos.Count == 0) throw new InvalidOperationException("Informe ao menos uma imagem.");
        var (codigo, administrativo) = h.TipoHistorico switch
        {
            H.Abertura => ("CHAMADO_NOVO", await db.Chamado.AnyAsync(c => c.IdChamado == h.IdChamado && c.AbertoPelaAdministracao, ct)),
            H.AtualizacaoAdmin => ("CHAMADO_ATUALIZACAO_ADMIN", true),
            H.ComplementoAutor => ("CHAMADO_COMPLEMENTO_AUTOR", false),
            _ => throw new InvalidOperationException("Este tipo de publicação não aceita imagens.")
        };
        if (administrativo && !admin) throw new UnauthorizedAccessException("Sem permissão para publicar imagens.");
        var c = await db.Chamado.AsNoTracking().SingleAsync(c => c.IdChamado == h.IdChamado, ct);
        var pedido = new ChamadoPublicacaoService.Pedido(h.IdChamado, idPessoa, h.IdVinculoAtor, h.TipoHistorico!,
            h.Conteudo, codigo, h.ChavePublicacao, h.IdChamadoHistoricoReferencia);
        Task Aplicar(ChamadoEntity chamado, ChamadoHistorico hist, bool final, CancellationToken token) =>
            h.TipoHistorico == H.Abertura ? AplicarAberturaAsync(chamado, hist, final, token)
                : AplicarMovimentoAsync(chamado, hist, administrativo, final, null, token);
        await Aplicar(c, h, false, ct);
        await publicacao.RetomarAsync(new(c.IdChamado!.Value, idChamadoHistorico, false), pedido, Aplicar, arquivos, ct);
    }

    public async Task<Stream?> LerAnexoAsync(ulong idChamadoAnexo, uint idPessoa, bool adminVisualizar, CancellationToken ct = default) =>
        (await LerAnexoComTipoAsync(idChamadoAnexo, idPessoa, adminVisualizar, ct))?.Stream;

    public async Task<(string ContentType, Stream Stream)?> LerAnexoComTipoAsync(ulong idChamadoAnexo, uint idPessoa,
        bool adminVisualizar, CancellationToken ct = default)
    {
        var anexo = await (from j in db.ChamadoHistoricoArquivo.AsNoTracking()
                          join h in db.ChamadoHistorico.AsNoTracking() on j.IdChamadoHistorico equals h.IdChamadoHistorico
                          join a in db.ArquivoArmazenado.AsNoTracking()
                            on new { j.IdArquivoArmazenado, j.IdCondominio } equals new { a.IdArquivoArmazenado, a.IdCondominio }
                          where j.IdChamadoHistoricoArquivo == idChamadoAnexo && h.Publicado
                          select new { h.IdChamado, a.ChaveArmazenamento, a.ContentType }).SingleOrDefaultAsync(ct);
        if (anexo?.IdChamado is not ulong id || anexo.ChaveArmazenamento == null
            || !await acesso.PodeVisualizarAsync(id, idPessoa, adminVisualizar, null, ct)) return null;
        var objeto = await storage.AbrirAsync(anexo.ChaveArmazenamento, ct);
        return objeto is null ? null : (anexo.ContentType ?? "application/octet-stream", objeto.Conteudo);
    }

    public async Task<ChamadoNotificacaoDestinatariosDto> ObterDestinatariosNotificacaoAsync(CancellationToken ct = default)
    {
        var rows = await db.ChamadoNotificacaoDestinatario.AsNoTracking().ToListAsync(ct);
        var idPerfis = rows.Where(x => x.IdPerfil != null).Select(x => x.IdPerfil!.Value).Order().ToArray();
        var idPessoas = rows.Where(x => x.IdPessoa != null).Select(x => x.IdPessoa!.Value).Order().ToArray();
        var pessoas = await MontarCandidatosNotificacaoAsync(idPessoas, ct);
        if (pessoas.Count != idPessoas.Length)
            throw new InvalidOperationException("Inconsistência ao montar destinatários: quantidade de pessoas diverge dos ids configurados.");
        return new()
        {
            IdPerfis = idPerfis,
            IdPessoas = idPessoas,
            Pessoas = pessoas
        };
    }

    public Task SalvarDestinatariosNotificacaoAsync(ChamadoNotificacaoDestinatariosDto dto, CancellationToken ct = default) =>
        ChamadoPublicacaoService.EmTransacaoAsync(db, async token =>
        {
            var tenant = Tenant();
            await ChamadoPublicacaoService.BloquearCondominioAsync(db, tenant, token);
            var perfis = (dto.IdPerfis ?? []).Distinct().ToArray();
            var pessoas = (dto.IdPessoas ?? []).Distinct().ToArray();
            if (await db.PerfilAcesso.CountAsync(p => perfis.Contains(p.IdPerfil), token) != perfis.Length)
                throw new InvalidOperationException("Seleção contém um perfil inexistente.");
            if (await acesso.VinculosAtivos().Where(v => v.IdPessoa != null && pessoas.Contains(v.IdPessoa.Value))
                .Select(v => v.IdPessoa).Distinct().CountAsync(token) != pessoas.Length)
                throw new InvalidOperationException("Seleção contém uma pessoa sem vínculo ativo no condomínio.");
            var atuais = await db.ChamadoNotificacaoDestinatario.ToListAsync(token);
            db.ChamadoNotificacaoDestinatario.RemoveRange(atuais.Where(x =>
                x.IdPerfil is uint p ? !perfis.Contains(p) : !pessoas.Contains(x.IdPessoa!.Value)));
            db.ChamadoNotificacaoDestinatario.AddRange(perfis.Except(atuais.Where(x => x.IdPerfil != null).Select(x => x.IdPerfil!.Value))
                .Select(id => new ChamadoNotificacaoDestinatario { IdCondominio = tenant, IdPerfil = id }));
            db.ChamadoNotificacaoDestinatario.AddRange(pessoas.Except(atuais.Where(x => x.IdPessoa != null).Select(x => x.IdPessoa!.Value))
                .Select(id => new ChamadoNotificacaoDestinatario { IdCondominio = tenant, IdPessoa = id }));
            return true;
        }, ct);

    public Task<IReadOnlyList<ChamadoNotificacaoCandidatoDto>> BuscarCandidatosDestinatarioAsync(string? termo, CancellationToken ct = default) =>
        BuscarCandidatosNotificacaoPorNomeAsync(termo, 50, ct);

    private async Task<IReadOnlyList<ChamadoNotificacaoCandidatoDto>> BuscarCandidatosNotificacaoPorNomeAsync(
        string? termo, int take, CancellationToken ct)
    {
        take = Math.Clamp(take, 1, 100);
        var busca = termo?.Trim();
        var ativos = acesso.VinculosAtivos().Where(v => v.IdPessoa != null);
        var query = db.Pessoa.AsNoTracking().Where(p => p.IdPessoa != null && p.Nome != null
            && ativos.Any(v => v.IdPessoa == p.IdPessoa));
        if (!string.IsNullOrEmpty(busca))
            query = query.Where(p => p.Nome!.Contains(busca) || p.IdPessoa!.Value.ToString() == busca);
        var ids = await query.OrderBy(p => p.Nome).ThenBy(p => p.IdPessoa).Select(p => p.IdPessoa!.Value).Take(take)
            .ToListAsync(ct);
        return await MontarCandidatosNotificacaoAsync(ids, ct);
    }

    private async Task<IReadOnlyList<ChamadoNotificacaoCandidatoDto>> MontarCandidatosNotificacaoAsync(
        IReadOnlyList<uint> idsPessoa, CancellationToken ct)
    {
        if (idsPessoa.Count == 0) return Array.Empty<ChamadoNotificacaoCandidatoDto>();
        var ativos = await acesso.VinculosAtivos().Where(v => v.IdPessoa != null && idsPessoa.Contains(v.IdPessoa.Value))
            .ToListAsync(ct);
        var nomes = await db.Pessoa.AsNoTracking()
            .Where(p => p.IdPessoa != null && idsPessoa.Contains(p.IdPessoa.Value))
            .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome ?? "", ct);
        var porPessoa = idsPessoa
            .Select(id => (id: id, v: EscolherVinculoExibicao(ativos.Where(x => x.IdPessoa == id))))
            .ToList();
        var codigosPapel = porPessoa.Where(x => x.v?.CodigoPapelVinculo != null).Select(x => x.v!.CodigoPapelVinculo!.Value)
            .Distinct().ToList();
        var papeis = codigosPapel.Count == 0
            ? new Dictionary<uint, string>()
            : await db.PapelVinculo.AsNoTracking()
                .Where(p => p.CodigoPapelVinculo != null && codigosPapel.Contains(p.CodigoPapelVinculo.Value))
                .ToDictionaryAsync(p => p.CodigoPapelVinculo!.Value, p => p.Descricao ?? "", ct);
        var unidadeIds = porPessoa.Where(x => x.v?.IdUnidade != null).Select(x => x.v!.IdUnidade!.Value).Distinct().ToList();
        var unidades = new Dictionary<uint, string>();
        if (unidadeIds.Count > 0)
        {
            var rows = await (
                from u in db.Unidade.AsNoTracking()
                where u.IdUnidade != null && unidadeIds.Contains(u.IdUnidade.Value)
                join b in db.Bloco.AsNoTracking() on u.IdBloco equals b.IdBloco into bj
                from b in bj.DefaultIfEmpty()
                select new { IdUnidade = u.IdUnidade!.Value, Bloco = b != null ? b.Descricao : null, u.Numero }
            ).ToListAsync(ct);
            foreach (var r in rows)
                unidades[r.IdUnidade] = UnidadeExibicao.FormatarDescricaoExibicao(r.Bloco, r.Numero, r.IdUnidade);
        }
        return porPessoa.Select(t =>
        {
            var papel = t.v?.CodigoPapelVinculo is uint cod ? papeis.GetValueOrDefault(cod, "") : "";
            var unidade = t.v?.IdUnidade is uint uid ? unidades.GetValueOrDefault(uid) : null;
            return new ChamadoNotificacaoCandidatoDto
            {
                IdPessoa = t.id,
                Nome = nomes.GetValueOrDefault(t.id, ""),
                LinhaSecundaria = MontarLinhaSecundariaSolicitante(papel, unidade)
            };
        }).ToList();
    }

    public async Task<PagedResult<ChamadoNotificacaoCandidatoDto>> ListarSolicitantesParaFiltroAsync(
        int page, int pageSize, string? filter, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var busca = filter?.Trim();
        if (string.IsNullOrWhiteSpace(busca) || busca.Length < 3)
        {
            return new PagedResult<ChamadoNotificacaoCandidatoDto>
            {
                Items = Array.Empty<ChamadoNotificacaoCandidatoDto>(),
                TotalCount = 0,
                Page = page,
                PageSize = pageSize
            };
        }

        var elegiveis = await ListarSolicitantesElegiveisAsync(1, 100, busca, ct);
        var porPessoa = elegiveis.Items
            .GroupBy(i => i.IdPessoa)
            .Select(g => g.First())
            .OrderBy(i => i.Nome, StringComparer.OrdinalIgnoreCase)
            .ThenBy(i => i.IdPessoa)
            .ToList();
        var total = porPessoa.Count;
        var slice = porPessoa.Skip((page - 1) * pageSize).Take(pageSize).Select(i => new ChamadoNotificacaoCandidatoDto
        {
            IdPessoa = i.IdPessoa,
            Nome = i.Nome,
            LinhaSecundaria = i.LinhaSecundaria
        }).ToList();
        return new PagedResult<ChamadoNotificacaoCandidatoDto>
        {
            Items = slice,
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    private uint Tenant() => ChamadoPublicacaoService.Tenant(db);

    private async Task ExigirPermissaoAsync(uint pessoa, string acao, CancellationToken ct)
    {
        if (!await permissoes.HasAsync(pessoa, Tenant(), "CHAMADO", acao, ct))
            throw new UnauthorizedAccessException("Sem permissão para esta ação.");
    }

    private async Task<PessoaVinculo> ExigirVinculoAsync(uint pessoa, uint vinculo, bool morador, CancellationToken ct)
    {
        var q = morador ? acesso.VinculosMorador() : acesso.VinculosAtivos();
        return await q.SingleOrDefaultAsync(v => v.IdPessoa == pessoa && v.IdVinculo == vinculo, ct)
            ?? throw new UnauthorizedAccessException("Vínculo ativo não encontrado no condomínio.");
    }

    private async Task<PessoaVinculo> ExigirSolicitanteElegivelAsync(uint idVinculo, CancellationToken ct)
    {
        var v = await acesso.VinculosAtivos().SingleOrDefaultAsync(x => x.IdVinculo == idVinculo, ct)
            ?? throw new UnauthorizedAccessException("Vínculo não encontrado ou inativo no condomínio.");
        if (ChamadoSolicitanteElegibilidade.PodeSerSolicitanteMorador(v))
            return v;
        if (ChamadoSolicitanteElegibilidade.PodeSerSolicitanteAdministracao(v)
            && await permissoes.HasAsync(v.IdPessoa!.Value, Tenant(), "CHAMADO", "Incluir", ct))
            return v;
        throw new UnauthorizedAccessException("O vínculo selecionado não é elegível como solicitante.");
    }

    private async Task<uint?> ObterVinculoRegistradorAsync(uint idPessoaRegistrador, CancellationToken ct)
    {
        var vinculos = await acesso.VinculosAtivos()
            .Where(v => v.IdPessoa == idPessoaRegistrador)
            .OrderByDescending(v => v.CodigoPapelVinculo != null
                && ChamadoSolicitanteElegibilidade.PapeisAdministracao.Contains(v.CodigoPapelVinculo!.Value))
            .ThenBy(v => v.IdVinculo)
            .Select(v => v.IdVinculo)
            .FirstOrDefaultAsync(ct);
        return vinculos;
    }

    private static string? MontarLinhaSecundariaSolicitante(string papel, string? unidade)
    {
        papel = papel.Trim();
        var u = unidade?.Trim();
        if (!string.IsNullOrEmpty(papel) && !string.IsNullOrEmpty(u)) return $"{papel} · {u}";
        if (!string.IsNullOrEmpty(u)) return u;
        if (!string.IsNullOrEmpty(papel)) return papel;
        return null;
    }

    /// <summary>Preferência pelo vínculo com mais contexto (unidade, papel, perfil), como em solicitantes elegíveis.</summary>
    internal static PessoaVinculo? EscolherVinculoExibicao(IEnumerable<PessoaVinculo> vinculos)
    {
        PessoaVinculo? melhor = null;
        var pontos = -1;
        foreach (var v in vinculos)
        {
            var p = (v.IdUnidade != null ? 4 : 0) + (v.CodigoPapelVinculo != null ? 2 : 0) + (v.IdPerfil != null ? 1 : 0);
            if (p > pontos || (p == pontos && melhor != null && v.IdVinculo < melhor.IdVinculo))
            {
                melhor = v;
                pontos = p;
            }
        }
        return melhor;
    }

    private async Task<uint?> ObterBlocoUnidadeAsync(uint? idUnidade, CancellationToken ct)
    {
        if (idUnidade == null) return null;
        var unidade = await db.Unidade.AsNoTracking().SingleOrDefaultAsync(u => u.IdUnidade == idUnidade && u.IdCondominio == db.CurrentTenantId, ct)
            ?? throw new InvalidOperationException("A unidade não pertence ao condomínio.");
        return unidade.IdBloco;
    }

    private async Task ValidarVisibilidadeAsync(byte visibilidade, uint? idBloco, CancellationToken ct)
    {
        if (visibilidade is not (V.Privado or V.PublicoBloco or V.PublicoCondominio))
            throw new InvalidOperationException("Visibilidade inválida.");
        if (idBloco != null && !await db.Bloco.AnyAsync(b => b.IdBloco == idBloco && b.IdCondominio == db.CurrentTenantId, ct))
            throw new InvalidOperationException("O bloco não pertence ao condomínio.");
        if (visibilidade == V.PublicoBloco && idBloco == null)
            throw new InvalidOperationException("A visibilidade por bloco exige um bloco no chamado.");
    }

    private static string Texto(string? texto, string campo, int? limite = null)
    {
        var valor = texto?.Trim();
        if (string.IsNullOrWhiteSpace(valor)) throw new InvalidOperationException($"{campo} é obrigatório.");
        if (limite is int max && valor.Length > max) throw new InvalidOperationException($"{campo} excede {max} caracteres.");
        if (limite == null && Encoding.UTF8.GetByteCount(valor) > 65_535)
            throw new InvalidOperationException($"{campo} excede o tamanho máximo permitido.");
        return valor;
    }

    private static string? TextoOpcional(string? texto, string campo, int? limite = null)
    {
        var valor = texto?.Trim();
        if (string.IsNullOrWhiteSpace(valor)) return null;
        if (limite is int max && valor.Length > max) throw new InvalidOperationException($"{campo} excede {max} caracteres.");
        return valor;
    }
}
